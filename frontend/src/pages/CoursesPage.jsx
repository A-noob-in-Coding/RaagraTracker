import { useState, useEffect, useCallback } from 'react';
import FadeContent from '../components/ui/FadeContent';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from '@/components/ui/card';
import { BookOpen, Plus, Trash2, ExternalLink, AlertCircle, Loader2, Pencil, X } from 'lucide-react';
import api from '@/lib/api';
import { useTask } from '@/context/TaskContext';

const STATE_BADGE_VARIANT = {
  ACTIVE: 'default', ARCHIVED: 'secondary', PROVISIONED: 'outline', DECLINED: 'destructive',
};

const EMPTY_FORM = {
  name: '', section: '', description: '', courseState: 'ACTIVE',
};

const COURSE_STATES = ['ACTIVE', 'ARCHIVED', 'PROVISIONED'];

// ── Defined at MODULE SCOPE so React never recreates it on re-render 
// (defining a component inside another component gives it a new identity every
//  render, causing React to unmount+remount it and lose the focused input)
function CourseFormFields({ values, onChange }) {
  return (
    <div className="grid gap-4 py-2">
      <div className="grid gap-1.5">
        <Label htmlFor="cf-name">Course Name <span className="text-destructive">*</span></Label>
        <Input id="cf-name" placeholder="e.g. Data Structures & Algorithms" value={values.name}
          onChange={e => onChange({ ...values, name: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label>Section / Code</Label>
          <Input placeholder="CS-301 / Section A" value={values.section}
            onChange={e => onChange({ ...values, section: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label>Status</Label>
          <Select value={values.courseState} onValueChange={v => onChange({ ...values, courseState: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {COURSE_STATES.map(s => (
                <SelectItem key={s} value={s} label={s.charAt(0) + s.slice(1).toLowerCase()}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label>Description</Label>
        <textarea rows={3}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
          placeholder="Brief description…" value={values.description}
          onChange={e => onChange({ ...values, description: e.target.value })} />
      </div>
    </div>
  );
}

export default function CoursesPage() {
  const { refresh } = useTask(); // keeps the app-wide course and task cache current
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterState, setFilterState] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // ── Edit state ──────────────────────────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null); // course object being edited
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editSaving, setEditSaving] = useState(false);

  // ── Fetch courses ────────────────────────────────────────────────────────
  const fetchCourses = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/courses');
      setCourses(data.courses);
    } catch {
      setError('Failed to load courses.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);

  // ── Derived lists ────────────────────────────────────────────────────────
  const filtered = courses.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch = c.name.toLowerCase().includes(q) ||
      (c.section && c.section.toLowerCase().includes(q)) ||
      (c.description && c.description.toLowerCase().includes(q));
    const matchState = filterState === 'ALL' || c.courseState === filterState;
    return matchSearch && matchState;
  });

  const activeCnt = courses.filter(c => c.courseState === 'ACTIVE').length;
  const archivedCnt = courses.filter(c => c.courseState === 'ARCHIVED').length;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const { data } = await api.post('/courses', {
        name: form.name.trim(),
        section: form.section.trim() || undefined,
        description: form.description.trim() || undefined,
        courseState: form.courseState,
      });
      setCourses(prev => [data.course, ...prev]);
      setForm(EMPTY_FORM);
      setAddOpen(false);
      refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create course.');
    } finally { setSaving(false); }
  };

  const openEdit = (course) => {
    setEditTarget(course);
    setEditForm({
      name: course.name || '',
      section: course.section || '',
      description: course.description || '',
      courseState: course.courseState || 'ACTIVE',
    });
  };

  const handleEdit = async () => {
    if (!editForm.name.trim() || !editTarget) return;
    setEditSaving(true);
    try {
      const { data } = await api.put(`/courses/${editTarget._id}`, {
        name: editForm.name.trim(),
        section: editForm.section.trim(),
        description: editForm.description.trim(),
        courseState: editForm.courseState,
      });
      setCourses(prev => prev.map(c => c._id === editTarget._id ? data.course : c));
      setEditTarget(null);
      refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update course.');
    } finally { setEditSaving(false); }
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await api.delete(`/courses/${id}`);
      setCourses(prev => prev.filter(c => c._id !== id));
      setDeleteTarget(null);
      refresh();
    } catch {
      setError('Failed to delete course.');
    } finally { setDeleting(false); }
  };

  // CourseFormFields is defined at module scope above — see the comment there.

  return (
    <div className="space-y-6">
      {/* Header */}
      <FadeContent duration={0.6} yOffset={10}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Courses</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {activeCnt} active · {archivedCnt} archived
            </p>
          </div>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger render={<Button className="gap-2 shrink-0" />}>
              <Plus className="w-4 h-4" />Add Course
            </DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
              <DialogHeader>
                <DialogTitle>Add New Course</DialogTitle>
                <DialogDescription>Manually add a course. Fields match the Google Classroom course structure.</DialogDescription>
              </DialogHeader>
              <CourseFormFields values={form} onChange={setForm} />
              <DialogFooter>
                <Button variant="outline" onClick={() => { setForm(EMPTY_FORM); setAddOpen(false); }}>Cancel</Button>
                <Button onClick={handleAdd} disabled={!form.name.trim() || saving}>
                  {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : 'Add Course'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </FadeContent>

      {/* Error */}
      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive flex items-center justify-between">
          {error}
          <button onClick={() => setError('')} className="ml-4 shrink-0"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Search + Filter */}
      <FadeContent duration={0.6} delay={0.1} yOffset={10}>
        <div className="flex flex-col sm:flex-row gap-3">
          <Input placeholder="Search by name or section…" value={search}
            onChange={e => setSearch(e.target.value)} className="max-w-sm" />
          <div className="flex gap-2">
            {['ALL', 'ACTIVE', 'ARCHIVED'].map(s => (
              <Button key={s} size="sm" variant={filterState === s ? 'default' : 'outline'}
                onClick={() => setFilterState(s)} className="capitalize text-xs">
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </Button>
            ))}
          </div>
        </div>
      </FadeContent>

      {/* Course Cards */}
      <FadeContent duration={0.7} delay={0.15} yOffset={15}>
        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground gap-3">
            <Loader2 className="w-8 h-8 animate-spin opacity-50" />
            <span className="text-sm">Loading courses…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground gap-3">
            <BookOpen className="w-10 h-10 opacity-30" />
            <p className="text-sm">No courses found. Try adjusting your filters or add a new course.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(course => (
              <Card key={course._id} className="flex flex-col transition-shadow hover:shadow-md">
                <CardHeader className="pb-2">
                  <div className="flex items-start gap-2">
                    {/* Title + section: flex-1 min-w-0 are both required for truncate to work in flex */}
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base leading-snug truncate">{course.name}</CardTitle>
                      {course.section && <CardDescription className="mt-0.5 text-xs truncate">{course.section}</CardDescription>}
                    </div>
                    {/* Badge: flex-none keeps it at its natural size and pushes it to the right */}
                    <Badge variant={STATE_BADGE_VARIANT[course.courseState] || 'outline'} className="flex-none text-[10px] uppercase mt-px">
                      {course.courseState}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-2 text-sm">
                  {course.description && (
                    <p className="text-muted-foreground text-xs leading-relaxed line-clamp-3">{course.description}</p>
                  )}
                </CardContent>
                <CardFooter className="p-4 border-t border-border/50 gap-2 flex-wrap mt-auto bg-muted/10">
                  {course.alternateLink && (
                    <a href={course.alternateLink} target="_blank" rel="noopener noreferrer"
                        className={buttonVariants({ variant: 'outline', size: 'sm', className: 'h-8 px-3 gap-1.5' })}>
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="text-xs font-medium">Open in GCR</span>
                    </a>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    {/* Edit */}
                    <Button variant="ghost" size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                      onClick={() => openEdit(course)}>
                      <Pencil className="w-4 h-4" />
                    </Button>

                    {/* Delete */}
                    <Dialog open={deleteTarget === course._id} onOpenChange={open => !open && setDeleteTarget(null)}>
                      <DialogTrigger render={<Button variant="ghost" size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(course._id)} />}>
                        <Trash2 className="w-4 h-4" />
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[380px]">
                        <DialogHeader>
                          <div className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="w-5 h-5" />
                            <DialogTitle>Remove Course</DialogTitle>
                          </div>
                          <DialogDescription className="pt-1">
                            Remove <strong>{course.name}</strong>? This will also delete all its tasks.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                          <Button variant="destructive" onClick={() => handleDelete(course._id)} disabled={deleting}>
                            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Remove'}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </FadeContent>

      {/* Edit Course Dialog (rendered outside card loop to avoid nesting issues) */}
      <Dialog open={!!editTarget} onOpenChange={open => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>Update the details for this course.</DialogDescription>
          </DialogHeader>
          <CourseFormFields values={editForm} onChange={setEditForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={!editForm.name.trim() || editSaving}>
              {editSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
