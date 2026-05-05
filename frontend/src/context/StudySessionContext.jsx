import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const StudySessionContext = createContext(null);

export function StudySessionProvider({ children }) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/study-sessions');
      setSessions(data.sessions ?? []);
    } catch {
      setError('Failed to load study sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      setError('');
      return;
    }
    fetchSessions();
  }, [user, fetchSessions]);

  const addSession    = useCallback((s) => setSessions(p => [s, ...p]), []);
  const updateSession = useCallback((updated) => setSessions(p => p.map(s => s._id === updated._id ? updated : s)), []);
  const removeSession = useCallback((id) => setSessions(p => p.filter(s => s._id !== id)), []);

  const value = useMemo(() => ({
    sessions, loading, error,
    refresh: fetchSessions,
    addSession, updateSession, removeSession,
  }), [sessions, loading, error, fetchSessions, addSession, updateSession, removeSession]);

  return (
    <StudySessionContext.Provider value={value}>
      {children}
    </StudySessionContext.Provider>
  );
}

export function useStudySession() {
  const ctx = useContext(StudySessionContext);
  if (!ctx) throw new Error('useStudySession must be used inside <StudySessionProvider>');
  return ctx;
}
