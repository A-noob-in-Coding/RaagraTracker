import { useState, useMemo } from 'react';
import FadeContent from '../components/ui/FadeContent';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Card, CardContent, CardFooter, CardHeader, CardTitle,
} from '@/components/ui/card';
import {
  Plus, Trash2, CalendarClock, BookOpen, Laptop,
  CheckCircle2, AlertCircle, Filter, RefreshCw, X,
} from 'lucide-react';

// ── Static course list (in real app, shared from context / API) ───────────────
const COURSES = [
  { id: 'course-001', name: 'Data Structures & Algorithms' },
  { id: 'course-002', name: 'Database Systems' },
  { id: 'course-003', name: 'Software Engineering' },
  { id: 'course-004', name: 'Calculus II' },
];

// ── Task type colours ──────────────────────────────────────────────────────────
const TASK_TYPE_STYLE = {
  quiz:       { badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400 border-amber-400', dot: 'bg-amber-500' },
  assignment: { badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400 border-blue-400',     dot: 'bg-blue-500'  },
  midterm:    { badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-400 border-rose-400',     dot: 'bg-rose-500'  },
  study:      { badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-emerald-400', dot: 'bg-emerald-500' },
  other:      { badge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-400 border-purple-400', dot: 'bg-purple-500' },
};

// ── Sample tasks ───────────────────────────────────────────────────────────────
const INITIAL_TASKS = [
  {
    id: 't-001', title: 'CS4032 Assignment 1', type: 'assignment',
    courseId: 'course-001', courseName: 'Data Structures & Algorithms',
    description: 'Implement a Red-Black tree with insert and delete operations in C++.',
    deadline: '2026-03-15T23:59', mode: 'Online', completed: false,
  },
  {
    id: 't-002', title: 'Physics Quiz', type: 'quiz',
    courseId: null, courseName: 'Other',
    description: 'Chapter 5-6: Thermodynamics and Laws of Motion.',
    deadline: '2026-03-18T10:00', mode: 'On Campus', completed: false,
  },
  {
    id: 't-003', title: 'DB Project Phase 1', type: 'assignment',
    courseId: 'course-002', courseName: 'Database Systems',
    description: 'Design ER diagram and normalize to 3NF for the university records system.',
    deadline: '2026-03-22T23:59', mode: 'Online', completed: false,
  },
  {
    id: 't-004', title: 'Study Session — Algorithms', type: 'study',
    courseId: null, courseName: 'Other',
    description: 'Revise sorting algorithms and practice LeetCode hard problems.',
    deadline: '2026-03-20T18:00', mode: 'Self Study', completed: true,
  },
  {
    id: 't-005', title: 'Math Midterm', type: 'midterm',
    courseId: 'course-004', courseName: 'Calculus II',
    description: 'Chapters 1–4: Limits, differentiation, integration techniques.',
    deadline: '2026-03-10T14:00', mode: 'On Campus', completed: true,
  },
];

const TYPE_OPTIONS = ['assignment', 'quiz', 'midterm', 'study', 'other'];

const EMPTY_FORM = {
  title: '', type: 'assignment', courseId: '__other__',
  description: '', deadline: '', mode: '',
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDeadline(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function deadlineStatus(iso, completed) {
  if (completed) return 'done';
  if (!iso) return 'none';
  const diff = new Date(iso) - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 1000 * 60 * 60 * 24) return 'today';
  return 'upcoming';
}

const DEADLINE_META = {
  done:     { label: 'Completed', cls: 'text-emerald-600 dark:text-emerald-400' },
  overdue:  { label: 'Overdue',   cls: 'text-destructive' },
  today:    { label: 'Due Today', cls: 'text-amber-600 dark:text-amber-400' },
  upcoming: { label: '',          cls: 'text-muted-foreground' },
  none:     { label: '',          cls: 'text-muted-foreground' },
};

// ─────────────────────────────────────────────────────────────────────────────
export default function TasksPage() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL | PENDING | DONE
  // staged: Map<id, newCompletedValue> — tracks unsaved checkbox changes
  const [staged, setStaged] = useState(new Map());

  // ── Derived ─────────────────────────────────────────────────────────────
  const pending = useMemo(() => tasks.filter(t => !t.completed).length, [tasks]);
  const overdue = useMemo(() => tasks.filter(t => !t.completed && new Date(t.deadline) < Date.now()).length, [tasks]);

  const filtered = useMemo(() => {
    return tasks
      .filter(t => {
        const matchSearch =
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.courseName.toLowerCase().includes(search.toLowerCase()) ||
          (t.description && t.description.toLowerCase().includes(search.toLowerCase()));
        const matchType = filterType === 'ALL' || t.type === filterType;
        const matchStatus =
          filterStatus === 'ALL' ||
          (filterStatus === 'PENDING' && !t.completed) ||
          (filterStatus === 'DONE' && t.completed);
        return matchSearch && matchType && matchStatus;
      })
      .sort((a, b) => {
        // Incomplete first, then by deadline
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });
  }, [tasks, search, filterType, filterStatus]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleAdd = () => {
    if (!form.title.trim()) return;
    const isOther = form.courseId === '__other__';
    const course = COURSES.find(c => c.id === form.courseId);
    const newTask = {
      id: `t-${Date.now()}`,
      title: form.title.trim(),
      type: form.type,
      courseId: isOther ? null : form.courseId,
      courseName: isOther ? 'Other' : (course?.name ?? 'Other'),
      description: form.description.trim(),
      deadline: form.deadline,
      mode: form.mode.trim(),
      completed: false,
    };
    setTasks(prev => [newTask, ...prev]);
    setForm(EMPTY_FORM);
    setAddOpen(false);
  };

  // Stage a completion toggle without committing yet
  const handleStageToggle = (id) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    setStaged(prev => {
      const next = new Map(prev);
      if (next.has(id)) {
        // Already staged — toggling back cancels the stage
        next.delete(id);
      } else {
        next.set(id, !task.completed);
      }
      return next;
    });
  };

  // Returns how the checkbox should visually appear
  const getDisplayCompleted = (task) => {
    return staged.has(task.id) ? staged.get(task.id) : task.completed;
  };

  // Commit all staged changes
  const handleCommitUpdate = () => {
    setTasks(prev => prev.map(t =>
      staged.has(t.id) ? { ...t, completed: staged.get(t.id) } : t
    ));
    setStaged(new Map());
  };

  // Discard all staged changes
  const handleDiscardStaged = () => setStaged(new Map());

  const handleDelete = (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    setStaged(prev => { const n = new Map(prev); n.delete(id); return n; });
    setDeleteTarget(null);
  };
  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 pb-28">

      {/* ── Header ────────────────────────────────────────────────────── */}
      <FadeContent duration={0.6} yOffset={10}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {pending} pending
              {overdue > 0 && (
                <span className="text-destructive ml-2 font-medium">· {overdue} overdue</span>
              )}
            </p>
          </div>

          {/* ── Add Task Dialog ─────────────────────────────────────── */}
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 shrink-0">
                <Plus className="w-4 h-4" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Add New Task</DialogTitle>
                <DialogDescription>
                  Link it to a course or mark it as independent (Other).
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-2">
                {/* Title */}
                <div className="grid gap-1.5">
                  <Label htmlFor="task-title">Title <span className="text-destructive">*</span></Label>
                  <Input id="task-title" placeholder="e.g. Assignment 2 — Graphs"
                    value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                </div>

                {/* Type + Course */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label>Type</Label>
                    <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {TYPE_OPTIONS.map(t => (
                          <SelectItem key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Course</Label>
                    <Select value={form.courseId} onValueChange={v => setForm({ ...form, courseId: v })}>
                      <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                      <SelectContent>
                        {COURSES.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                        <SelectItem value="__other__">Other (Independent)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Deadline + Mode */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="task-deadline">Deadline</Label>
                    <Input id="task-deadline" type="datetime-local"
                      value={form.deadline} onChange={e => setForm({ ...form, deadline: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="task-mode">Mode</Label>
                    <Input id="task-mode" placeholder="e.g. Online, On Campus"
                      value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} />
                  </div>
                </div>

                {/* Description */}
                <div className="grid gap-1.5">
                  <Label htmlFor="task-desc">Description</Label>
                  <textarea
                    id="task-desc" rows={3}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    placeholder="Task details, requirements, notes…"
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => { setForm(EMPTY_FORM); setAddOpen(false); }}>Cancel</Button>
                <Button onClick={handleAdd} disabled={!form.title.trim()}>Add Task</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </FadeContent>

      {/* ── Search + Filters ──────────────────────────────────────────── */}
      <FadeContent duration={0.6} delay={0.1} yOffset={10}>
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <Input
            placeholder="Search tasks…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="max-w-xs"
          />

          {/* Status filter */}
          <div className="flex gap-2">
            {['ALL', 'PENDING', 'DONE'].map(s => (
              <Button key={s} size="sm" variant={filterStatus === s ? 'default' : 'outline'}
                onClick={() => setFilterStatus(s)} className="text-xs">
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </Button>
            ))}
          </div>

          {/* Type filter */}
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant={filterType === 'ALL' ? 'secondary' : 'ghost'}
              onClick={() => setFilterType('ALL')} className="text-xs gap-1">
              <Filter className="w-3 h-3" /> All Types
            </Button>
            {TYPE_OPTIONS.map(t => (
              <Button key={t} size="sm"
                variant={filterType === t ? 'secondary' : 'ghost'}
                onClick={() => setFilterType(t)}
                className="text-xs capitalize">
                {t}
              </Button>
            ))}
          </div>
        </div>
      </FadeContent>

      {/* ── Task List ─────────────────────────────────────────────────── */}
      <FadeContent duration={0.7} delay={0.15} yOffset={15}>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
            <CheckCircle2 className="w-10 h-10 opacity-30" />
            <p className="text-sm">No tasks found. Add one or adjust your filters.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(task => {
              const style = TASK_TYPE_STYLE[task.type] || TASK_TYPE_STYLE.other;
              const status = deadlineStatus(task.deadline, task.completed);
              const meta = DEADLINE_META[status];

              return (
              <Card key={task.id} className={`flex flex-col transition-all ${task.completed ? 'opacity-60' : ''}`}>
                  {/* ── Card Header ────────────────────────────────── */}
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <Checkbox
                          checked={getDisplayCompleted(task)}
                          onCheckedChange={() => handleStageToggle(task.id)}
                          className="mt-0.5 shrink-0"
                          id={`chk-${task.id}`}
                        />
                        <div className="min-w-0">
                          <label
                            htmlFor={`chk-${task.id}`}
                            className={`text-base font-semibold leading-snug cursor-pointer ${
                              getDisplayCompleted(task) ? 'line-through text-muted-foreground' : ''
                            }${staged.has(task.id) ? ' italic opacity-80' : ''}`}
                          >
                            {task.title}
                          </label>
                          <div className="flex items-center gap-1.5 mt-1">
                            <BookOpen className="w-3 h-3 text-muted-foreground shrink-0" />
                            <span className="text-xs text-muted-foreground truncate">{task.courseName}</span>
                          </div>
                        </div>
                      </div>
                      <Badge variant="outline" className={`shrink-0 text-[10px] uppercase font-semibold border ${style.badge}`}>
                        {task.type}
                      </Badge>
                    </div>
                  </CardHeader>

                  {/* ── Card Body ──────────────────────────────────── */}
                  <CardContent className="flex-1 space-y-3">
                    {task.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                      {task.deadline && (
                        <span className={`flex items-center gap-1.5 ${meta.cls}`}>
                          <CalendarClock className="w-3 h-3 shrink-0" />
                          {formatDeadline(task.deadline)}
                          {meta.label && <span className="font-semibold">· {meta.label}</span>}
                        </span>
                      )}
                      {task.mode && (
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <Laptop className="w-3 h-3 shrink-0" />
                          {task.mode}
                        </span>
                      )}
                    </div>
                  </CardContent>

                  {/* ── Card Footer ────────────────────────────────── */}
                  <CardFooter className="p-4 border-t border-border/50 bg-muted/10 justify-end">
                    <Dialog open={deleteTarget === task.id} onOpenChange={open => !open && setDeleteTarget(null)}>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost" size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(task.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[360px]">
                        <DialogHeader>
                          <div className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="w-5 h-5" />
                            <DialogTitle>Delete Task</DialogTitle>
                          </div>
                          <DialogDescription>
                            Permanently delete <strong>{task.title}</strong>? This action cannot be undone.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                          <Button variant="destructive" onClick={() => handleDelete(task.id)}>Delete</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </FadeContent>

      {/* ── Staged Update Banner ─────────────────────────────────────── */}
      {staged.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card shadow-xl">
          <RefreshCw className="w-4 h-4 text-primary shrink-0" />
          <span className="text-sm font-medium">
            {staged.size} task{staged.size > 1 ? 's' : ''} staged for update
          </span>
          <Button size="sm" className="h-8 px-4" onClick={handleCommitUpdate}>
            Update
          </Button>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={handleDiscardStaged}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
