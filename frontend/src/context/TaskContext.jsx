import { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const TaskContext = createContext(null);

/**
 * Global cache for tasks and courses.
 * Re-fetches whenever the authenticated user changes (login / account switch).
 * Resets to empty on logout so stale data is never shown.
 * Exposes mutators so pages can keep the cache consistent without re-fetching.
 *
 * Two course lists are exposed:
 *   • courses    — only visible courses (isVisible !== false). Used app-wide.
 *   • allCourses — every course including hidden GCR ones. Used by the GCR page.
 */
export function TaskProvider({ children }) {
  const { user } = useAuth();

  const [rawTasks, setRawTasks] = useState([]);
  // allCoursesRaw holds every course including hidden GCR ones
  const [allCoursesRaw, setAllCoursesRaw] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const latestRef = useRef(0); // only the newest request may update the cache

  const fetchAll = useCallback(async () => {
    const request = ++latestRef.current;
    setLoading(true);
    setError('');
    try {
      const [tasksRes, coursesRes] = await Promise.all([
        api.get('/tasks'),
        // Fetch ALL courses (including hidden) so the GCR page can show checkboxes
        api.get('/courses?includeHidden=true'),
      ]);
      if (request !== latestRef.current) return;
      setRawTasks(tasksRes.data.tasks   ?? []);
      setAllCoursesRaw(coursesRes.data.courses ?? []);
    } catch {
      if (request === latestRef.current) setError('Failed to load data.');
    } finally {
      if (request === latestRef.current) setLoading(false);
    }
  }, []);

  // Re-fetch whenever the logged-in user changes.
  // This handles:
  //   • Fresh login  (user: null → user object) — triggers a fetch
  //   • Logout       (user: object → null)      — resets to empty
  //   • Account switch                           — fetches new user's data
  useEffect(() => {
    if (!user) {
      // Logged out — clear stale data immediately
      latestRef.current++;
      setLoading(false);
      setRawTasks([]);
      setAllCoursesRaw([]);
      setError('');
      return;
    }
    fetchAll();
  }, [user, fetchAll]);

  // Exposed mutators — pages call these to keep cache consistent
  const addTask    = useCallback((task)    => setRawTasks(p => [task, ...p]), []);
  const updateTask = useCallback((updated) => setRawTasks(p => p.map(t => t._id === updated._id ? updated : t)), []);
  const removeTask = useCallback((id)      => setRawTasks(p => p.filter(t => t._id !== id)), []);
  const updateCourseLocal = useCallback((updated) => setAllCoursesRaw(p => p.map(c => c._id === updated._id ? updated : c)), []);

  // allCourses = every course (GCR page needs this for the checkbox list)
  const allCourses = allCoursesRaw;

  // courses = visible courses only (isVisible !== false) — used app-wide
  const courses = useMemo(() =>
    allCoursesRaw.filter(c => c.isVisible !== false),
  [allCoursesRaw]);

  // tasks = only tasks whose course is visible
  const tasks = useMemo(() => {
    const visibleCourseIds = new Set(courses.map(c => c._id));
    return rawTasks.filter(t => visibleCourseIds.has(t.courseId?._id || t.courseId));
  }, [rawTasks, courses]);

  const value = useMemo(() => ({
    tasks, setTasks: setRawTasks,
    courses, allCourses, setCourses: setAllCoursesRaw,
    loading, error,
    refresh: fetchAll,
    addTask, updateTask, removeTask, updateCourseLocal,
  }), [tasks, courses, allCourses, loading, error, fetchAll, addTask, updateTask, removeTask, updateCourseLocal]);

  return (
    <TaskContext.Provider value={value}>
      {children}
    </TaskContext.Provider>
  );
}

export function useTask() {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTask must be used inside <TaskProvider>');
  return ctx;
}
