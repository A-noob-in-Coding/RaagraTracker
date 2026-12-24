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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Plus, Trash2, CalendarClock, BookOpen, CheckCircle2,
  AlertCircle, Filter, RefreshCw, X, Loader2, Pencil,
} from 'lucide-react';
import api from '@/lib/api';
import { toLocalInput } from '@/lib/utils';
import { useTask } from '@/context/TaskContext';

// ── Styles ────────────────────────────────────────────────────────────────────
const WORK_TYPE_STYLE = {
  ASSIGNMENT: { badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400 border-blue-400', dot: 'bg-blue-500' },
  SHORT_ANSWER_QUESTION: { badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400 border-amber-400', dot: 'bg-amber-500' },
  MULTIPLE_CHOICE_QUESTION: { badge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-400 border-purple-400', dot: 'bg-purple-500' },
  null: { badge: 'bg-secondary/40 text-secondary-foreground border-border', dot: 'bg-secondary' },
};

const WORK_TYPE_OPTIONS = ['ASSIGNMENT', 'SHORT_ANSWER_QUESTION', 'MULTIPLE_CHOICE_QUESTION'];
const WORK_TYPE_LABELS = { ASSIGNMENT: 'Assignment', SHORT_ANSWER_QUESTION: 'Short Answer', MULTIPLE_CHOICE_QUESTION: 'Multiple Choice' };

function formatDeadline(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function deadlineStatus(iso, done) {
  if (done) return 'done';
  if (!iso) return 'none';
  const diff = new Date(iso) - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 86400000) return 'today';
  return 'upcoming';
}

const DEADLINE_META = {
  done: { label: 'Completed', cls: 'text-emerald-600 dark:text-emerald-400' },
  overdue: { label: 'Overdue', cls: 'text-destructive' },
  today: { label: 'Due Today', cls: 'text-amber-600 dark:text-amber-400' },
  upcoming: { label: '', cls: 'text-muted-foreground' },
  none: { label: '', cls: 'text-muted-foreground' },
};

const EMPTY_FORM = { title: '', workType: 'ASSIGNMENT', courseId: '', description: '', deadline: '' };

// ─────────────────────────────────────────────────────────────────────────────
export default function TasksPage() {
  const { tasks, courses, loading, error: ctxError, addTask, updateTask, removeTask } = useTask();
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [staged, setStaged] = useState(new Map()); // id → newState string
  const [committing, setCommitting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // ── Edit state ──────────────────────────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null); // task object being edited
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editSaving, setEditSaving] = useState(false);

  // Show context fetch error if no local override
  const displayError = error || ctxError;


  // ── Derived ────────────────────────────────────────────────────────────────
  const pending = useMemo(() => tasks.filter(t => t.state !== 'DONE').length, [tasks]);
  const overdue = useMemo(() => tasks.filter(t => t.state !== 'DONE' && t.deadline && new Date(t.deadline) < Date.now()).length, [tasks]);

  const filtered = useMemo(() => {
    return tasks
      .filter(t => {
        const q = search.toLowerCase();
        const courseName = t.courseId?.name ?? '';
        const matchSearch =
          t.title.toLowerCase().includes(q) ||
          courseName.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q));
        const matchType = filterType === 'ALL' || t.workType === filterType;
        const done = t.state === 'DONE';
        const matchStatus =
          filterStatus === 'ALL' ||
          (filterStatus === 'PENDING' && !done) ||
          (filterStatus === 'DONE' && done);
        return matchSearch && matchType && matchStatus;
      })
      .sort((a, b) => {
        const aDone = a.state === 'DONE', bDone = b.state === 'DONE';
        if (aDone !== bDone) return aDone ? 1 : -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });
  }, [tasks, search, filterType, filterStatus]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!form.title.trim() || !form.courseId || !form.deadline) return;
    setSaving(true);
    try {
      const { data } = await api.post('/tasks', {
        courseId: form.courseId,
        title: form.title.trim(),
        workType: form.workType || undefined,
        description: form.description.trim() || undefined,
        deadline: new Date(form.deadline).toISOString(),
        state: 'PENDING',
      });
      addTask(data.task);       // update global cache
      setForm(EMPTY_FORM);
      setAddOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task.');
    } finally { setSaving(false); }
  };

  // Stage a state toggle without calling API yet
  const handleStageToggle = (id) => {
    const task = tasks.find(t => t._id === id);
    if (!task) return;
    setStaged(prev => {
      const next = new Map(prev);
      if (next.has(id)) { next.delete(id); }
      else { next.set(id, task.state === 'DONE' ? 'PENDING' : 'DONE'); }
      return next;
    });
  };

  const getDisplayDone = (task) => {
    const s = staged.has(task._id) ? staged.get(task._id) : task.state;
    return s === 'DONE';
  };

  // Commit all staged state changes in one batch (parallel PATCH calls)
  const handleCommitUpdate = async () => {
    if (staged.size === 0) return;
    setCommitting(true);
    try {
      await Promise.all(
        Array.from(staged.entries()).map(([id, state]) =>
          api.patch(`/tasks/${id}/state`, { state })
        )
      );
      // Update each task in the global cache
      staged.forEach((state, id) => {
        const existing = tasks.find(t => t._id === id);
        if (existing) updateTask({ ...existing, state });
      });
      setStaged(new Map());
    } catch {
      setError('Failed to save updates.');
    } finally { setCommitting(false); }
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await api.delete(`/tasks/${id}`);
      removeTask(id);            // update global cache
      setStaged(prev => { const n = new Map(prev); n.delete(id); return n; });
      setDeleteTarget(null);
    } catch {
      setError('Failed to delete task.');
    } finally { setDeleting(false); }
  };

  const openEdit = (task) => {
    setEditTarget(task);
    setEditForm({
      title: task.title || '',
      workType: task.workType || 'ASSIGNMENT',
      courseId: task.courseId?._id || task.courseId || '',
      description: task.description || '',
      deadline: task.deadline ? toLocalInput(task.deadline) : '',
    });
  };

  const handleEdit = async () => {
    if (!editForm.title.trim() || !editForm.courseId || !editForm.deadline || !editTarget) return;
    setEditSaving(true);
    try {
      const { data } = await api.put(`/tasks/${editTarget._id}`, {
        title: editForm.title.trim(),
        workType: editForm.workType || undefined,
        courseId: editForm.courseId,
        description: editForm.description.trim(),
        deadline: new Date(editForm.deadline).toISOString(),
      });
      updateTask(data.task);     // update global cache
      setEditTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update task.');
    } finally { setEditSaving(false); }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 pb-28">
      {/* Header */}
      <FadeContent duration={0.6} yOffset={10}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {pending} pending
              {overdue > 0 && <span className="text-destructive ml-2 font-medium">· {overdue} overdue</span>}
            </p>
          </div>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger render={<Button className="gap-2 shrink-0" />}>
              <Plus className="w-4 h-4" />Add Task
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Add New Task</DialogTitle>
                <DialogDescription>Link it to a course and set a deadline.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label>Title <span className="text-destructive">*</span></Label>
                  <Input placeholder="e.g. Assignment 2 — Graphs"
                    value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label>Type</Label>
                    <Select value={form.workType} onValueChange={v => setForm({ ...form, workType: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {WORK_TYPE_OPTIONS.map(t => (
                          <SelectItem key={t} value={t} label={WORK_TYPE_LABELS[t]}>{WORK_TYPE_LABELS[t]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Course <span className="text-destructive">*</span></Label>
                    <Select value={form.courseId} onValueChange={v => setForm({ ...form, courseId: v })}>
                      <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                      <SelectContent>
                        {courses.map(c => (
                          <SelectItem key={c._id} value={c._id} label={c.name}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>Deadline <span className="text-destructive">*</span></Label>
                  <Input type="datetime-local" value={form.deadline}
                    onChange={e => setForm({ ...form, deadline: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Description</Label>
                  <textarea rows={3}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    placeholder="Task details…" value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setForm(EMPTY_FORM); setAddOpen(false); }}>Cancel</Button>
                <Button onClick={handleAdd} disabled={!form.title.trim() || !form.courseId || !form.deadline || saving}>
                  {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : 'Add Task'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </FadeContent>

      {/* Error */}
      {displayError && (
        <div className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive flex items-center justify-between">
          {displayError}
          <button onClick={() => setError('')} className="ml-4 shrink-0"><X className="w-4 h-4" /></button>
        </div>
      )}


      {/* Filters */}
      <FadeContent duration={0.6} delay={0.1} yOffset={10}>
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <Input placeholder="Search tasks…" value={search}
            onChange={e => setSearch(e.target.value)} className="max-w-xs" />
          <div className="flex gap-2">
            {['ALL', 'PENDING', 'DONE'].map(s => (
              <Button key={s} size="sm" variant={filterStatus === s ? 'default' : 'outline'}
                onClick={() => setFilterStatus(s)} className="text-xs">
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </Button>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant={filterType === 'ALL' ? 'secondary' : 'ghost'}
              onClick={() => setFilterType('ALL')} className="text-xs gap-1">
              <Filter className="w-3 h-3" /> All Types
            </Button>
            {WORK_TYPE_OPTIONS.map(t => (
              <Button key={t} size="sm" variant={filterType === t ? 'secondary' : 'ghost'}
                onClick={() => setFilterType(t)} className="text-xs">
                {WORK_TYPE_LABELS[t]}
              </Button>
            ))}
          </div>
        </div>
      </FadeContent>

      {/* Task List */}
      <FadeContent duration={0.7} delay={0.15} yOffset={15}>
        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground gap-3">
            <Loader2 className="w-8 h-8 animate-spin opacity-50" />
            <span className="text-sm">Loading tasks…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
            <CheckCircle2 className="w-10 h-10 opacity-30" />
            <p className="text-sm">No tasks found. Add one or adjust your filters.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(task => {
              const style = WORK_TYPE_STYLE[task.workType] ?? WORK_TYPE_STYLE.null;
              const isDone = getDisplayDone(task);
              const status = deadlineStatus(task.deadline, isDone);
              const meta = DEADLINE_META[status];
              const courseName = task.courseId?.name ?? '—';

              return (
                <Card key={task._id} className={`flex flex-col transition-all ${isDone ? 'opacity-60' : ''}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start gap-3">
                      {/* Title + course: flex-1 min-w-0 are both required for truncate to work in flex */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-base font-semibold leading-snug truncate ${isDone ? 'line-through text-muted-foreground' : ''}${staged.has(task._id) ? ' italic opacity-80' : ''}`}>
                          {task.title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <BookOpen className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span className="text-xs text-muted-foreground truncate">{courseName}</span>
                        </div>
                      </div>
                      {/* Badge: flex-none keeps it at its natural size, always right-aligned */}
                      {task.workType && (
                        <Badge variant="outline" className={`flex-none text-[10px] uppercase font-semibold border mt-px ${style.badge}`}>
                          {WORK_TYPE_LABELS[task.workType]}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 space-y-3">
                    {task.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{task.description}</p>
                    )}
                    {task.deadline && (
                      <span className={`flex items-center gap-1.5 text-xs ${meta.cls}`}>
                        <CalendarClock className="w-3 h-3 shrink-0" />
                        {formatDeadline(task.deadline)}
                        {meta.label && <span className="font-semibold">· {meta.label}</span>}
                      </span>
                    )}
                  </CardContent>

                  <CardFooter className="p-4 border-t border-border/50 bg-muted/10 flex items-center justify-between gap-2">
                    {/* Completion toggle — text button, bottom-left */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStageToggle(task._id)}
                      className={`h-8 px-0 text-xs font-medium gap-1.5 hover:bg-transparent ${isDone
                          ? 'text-muted-foreground hover:text-foreground'
                          : 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                        }${staged.has(task._id) ? ' italic' : ''}`}
                    >
                      {isDone ? (
                        <><CheckCircle2 className="w-3.5 h-3.5" />Undo</>
                      ) : (
                        <><CheckCircle2 className="w-3.5 h-3.5" />Mark as Done</>
                      )}
                    </Button>

                    {/* Edit + Delete — bottom-right */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                        onClick={() => openEdit(task)}>
                        <Pencil className="w-4 h-4" />
                      </Button>

                      <Dialog open={deleteTarget === task._id} onOpenChange={open => !open && setDeleteTarget(null)}>
                        <DialogTrigger render={<Button variant="ghost" size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setDeleteTarget(task._id)} />}>
                          <Trash2 className="w-4 h-4" />
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[360px]">
                          <DialogHeader>
                            <div className="flex items-center gap-2 text-destructive">
                              <AlertCircle className="w-5 h-5" />
                              <DialogTitle>Delete Task</DialogTitle>
                            </div>
                            <DialogDescription>
                              Permanently delete <strong>{task.title}</strong>?
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter className="gap-2">
                            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                            <Button variant="destructive" onClick={() => handleDelete(task._id)} disabled={deleting}>
                              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </FadeContent>

      {/* Edit Task Dialog — rendered outside card loop to avoid stacking context issues */}
      <Dialog open={!!editTarget} onOpenChange={open => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>Update details for this task.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Title <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Assignment 2 — Graphs"
                value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label>Type</Label>
                <Select value={editForm.workType} onValueChange={v => setEditForm({ ...editForm, workType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {WORK_TYPE_OPTIONS.map(t => (
                      <SelectItem key={t} value={t} label={WORK_TYPE_LABELS[t]}>{WORK_TYPE_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Course <span className="text-destructive">*</span></Label>
                <Select value={editForm.courseId} onValueChange={v => setEditForm({ ...editForm, courseId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                  <SelectContent>
                    {courses.map(c => (
                      <SelectItem key={c._id} value={c._id} label={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Deadline <span className="text-destructive">*</span></Label>
              <Input type="datetime-local" value={editForm.deadline}
                onChange={e => setEditForm({ ...editForm, deadline: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Description</Label>
              <textarea rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                placeholder="Task details…" value={editForm.description}
                onChange={e => setEditForm({ ...editForm, description: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEdit}
              disabled={!editForm.title.trim() || !editForm.courseId || !editForm.deadline || editSaving}>
              {editSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Staged Update Banner */}
      {staged.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card shadow-xl">
          <RefreshCw className="w-4 h-4 text-primary shrink-0" />
          <span className="text-sm font-medium">
            {staged.size} task{staged.size > 1 ? 's' : ''} staged
          </span>
          <Button size="sm" className="h-8 px-4" onClick={handleCommitUpdate} disabled={committing}>
            {committing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
          </Button>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setStaged(new Map())}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

