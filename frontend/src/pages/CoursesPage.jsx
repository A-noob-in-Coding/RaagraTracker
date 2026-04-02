import { useState } from 'react';
import FadeContent from '../components/ui/FadeContent';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { BookOpen, Plus, Trash2, ExternalLink, Users, Hash, AlertCircle } from 'lucide-react';

// GCR CourseState enum values
const COURSE_STATES = {
  ACTIVE: 'ACTIVE',
  ARCHIVED: 'ARCHIVED',
  PROVISIONED: 'PROVISIONED',
  DECLINED: 'DECLINED',
};

const STATE_BADGE_VARIANT = {
  ACTIVE: 'default',
  ARCHIVED: 'secondary',
  PROVISIONED: 'outline',
  DECLINED: 'destructive',
};

// Sample data modelled exactly on GCR Course resource:
// https://developers.google.com/classroom/reference/rest/v1/courses
const INITIAL_COURSES = [
  {
    id: 'course-001',
    name: 'Data Structures & Algorithms',
    section: 'CS-301 / Section A',
    descriptionHeading: 'Core CS Course',
    description: 'Covers fundamental data structures (arrays, linked lists, trees, graphs) and algorithmic paradigms.',
    room: 'Lab 4-B',
    ownerId: 'dr.ali@university.edu',
    enrollmentCode: 'xk9a2b',
    courseState: COURSE_STATES.ACTIVE,
    alternateLink: 'https://classroom.google.com/c/001',
    subject: 'Computer Science',
    creationTime: '2026-01-15T09:00:00Z',
    updateTime: '2026-03-01T10:00:00Z',
  },
  {
    id: 'course-002',
    name: 'Database Systems',
    section: 'CS-402 / Section B',
    descriptionHeading: 'Advanced DB Course',
    description: 'Relational models, SQL, normalization, indexing, transactions, and NoSQL databases.',
    room: 'Room 301',
    ownerId: 'prof.nadia@university.edu',
    enrollmentCode: 'db4820',
    courseState: COURSE_STATES.ACTIVE,
    alternateLink: 'https://classroom.google.com/c/002',
    subject: 'Computer Science',
    creationTime: '2026-01-15T09:00:00Z',
    updateTime: '2026-03-05T11:00:00Z',
  },
  {
    id: 'course-003',
    name: 'Software Engineering',
    section: 'SE-401 / Section A',
    descriptionHeading: 'SE Principles',
    description: 'Agile, SDLC models, UML, design patterns, testing strategies, and project management.',
    room: 'Room 205',
    ownerId: 'prof.rizwan@university.edu',
    enrollmentCode: 'se9912',
    courseState: COURSE_STATES.ACTIVE,
    alternateLink: 'https://classroom.google.com/c/003',
    subject: 'Engineering',
    creationTime: '2026-01-16T09:00:00Z',
    updateTime: '2026-03-10T14:00:00Z',
  },
  {
    id: 'course-004',
    name: 'Calculus II',
    section: 'MATH-202 / Section C',
    descriptionHeading: 'Advanced Calculus',
    description: 'Integration techniques, sequences, series, and multivariable calculus fundamentals.',
    room: 'Block A / Room 101',
    ownerId: 'dr.smith@university.edu',
    enrollmentCode: 'math77',
    courseState: COURSE_STATES.ARCHIVED,
    alternateLink: 'https://classroom.google.com/c/004',
    subject: 'Mathematics',
    creationTime: '2025-09-01T09:00:00Z',
    updateTime: '2025-12-20T09:00:00Z',
  },
];


const EMPTY_FORM = {
  name: '',
  section: '',
  descriptionHeading: '',
  description: '',
  room: '',
  subject: '',
  enrollmentCode: '',
};

export default function CoursesPage() {
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [search, setSearch] = useState('');
  const [filterState, setFilterState] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // ── Derived lists ─────────────────────────────────────────────────────
  const filtered = courses.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.section && c.section.toLowerCase().includes(search.toLowerCase())) ||
      (c.subject && c.subject.toLowerCase().includes(search.toLowerCase()));
    const matchState = filterState === 'ALL' || c.courseState === filterState;
    return matchSearch && matchState;
  });

  const activeCnt = courses.filter((c) => c.courseState === COURSE_STATES.ACTIVE).length;
  const archivedCnt = courses.filter((c) => c.courseState === COURSE_STATES.ARCHIVED).length;

  // ── Handlers ──────────────────────────────────────────────────────────
  const handleAdd = () => {
    if (!form.name.trim()) return;
    const newCourse = {
      id: `course-${Date.now()}`,
      name: form.name.trim(),
      section: form.section.trim(),
      descriptionHeading: form.descriptionHeading.trim(),
      description: form.description.trim(),
      room: form.room.trim(),
      subject: form.subject.trim(),
      enrollmentCode: form.enrollmentCode.trim(),
      ownerId: 'me',
      courseState: COURSE_STATES.ACTIVE,
      alternateLink: '',
      creationTime: new Date().toISOString(),
      updateTime: new Date().toISOString(),
    };
    setCourses((prev) => [newCourse, ...prev]);
    setForm(EMPTY_FORM);
    setAddOpen(false);
  };

  const handleDelete = (id) => {
    setCourses((prev) => prev.filter((c) => c.id !== id));
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────────────────── */}
      <FadeContent duration={0.6} yOffset={10}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Courses</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {activeCnt} active · {archivedCnt} archived
            </p>
          </div>

          {/* Add Course Dialog */}
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 shrink-0">
                <Plus className="w-4 h-4" />
                Add Course
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
              <DialogHeader>
                <DialogTitle>Add New Course</DialogTitle>
                <DialogDescription>
                  Manually add a course. Fields match the Google Classroom course structure for seamless GCR sync.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="name">Course Name <span className="text-destructive">*</span></Label>
                  <Input id="name" placeholder="e.g. Data Structures & Algorithms" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="section">Section / Code</Label>
                    <Input id="section" placeholder="CS-301 / Section A" value={form.section}
                      onChange={(e) => setForm({ ...form, section: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="subject">Subject</Label>
                    <Input id="subject" placeholder="Computer Science" value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="room">Room</Label>
                    <Input id="room" placeholder="Lab 4-B" value={form.room}
                      onChange={(e) => setForm({ ...form, room: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="enrollmentCode">Enrollment Code</Label>
                    <Input id="enrollmentCode" placeholder="abc123" value={form.enrollmentCode}
                      onChange={(e) => setForm({ ...form, enrollmentCode: e.target.value })} />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="descriptionHeading">Description Heading</Label>
                  <Input id="descriptionHeading" placeholder="e.g. Core CS Course" value={form.descriptionHeading}
                    onChange={(e) => setForm({ ...form, descriptionHeading: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="description">Description</Label>
                  <textarea
                    id="description"
                    rows={3}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    placeholder="Brief description of the course content…"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => { setForm(EMPTY_FORM); setAddOpen(false); }}>Cancel</Button>
                <Button onClick={handleAdd} disabled={!form.name.trim()}>Add Course</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </FadeContent>

      {/* ── Search + Filter ───────────────────────────────────────────── */}
      <FadeContent duration={0.6} delay={0.1} yOffset={10}>
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            placeholder="Search by name, section, or subject…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />
          <div className="flex gap-2">
            {['ALL', 'ACTIVE', 'ARCHIVED'].map((s) => (
              <Button
                key={s}
                size="sm"
                variant={filterState === s ? 'default' : 'outline'}
                onClick={() => setFilterState(s)}
                className="capitalize text-xs"
              >
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </Button>
            ))}
          </div>
        </div>
      </FadeContent>

      {/* ── Course Cards ──────────────────────────────────────────────── */}
      <FadeContent duration={0.7} delay={0.15} yOffset={15}>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground gap-3">
            <BookOpen className="w-10 h-10 opacity-30" />
            <p className="text-sm">No courses found. Try adjusting your filters or add a new course.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((course, idx) => (
              <Card
                key={course.id}
                className="flex flex-col transition-shadow hover:shadow-md"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base leading-snug truncate">{course.name}</CardTitle>
                      {course.section && (
                        <CardDescription className="mt-0.5 text-xs truncate">{course.section}</CardDescription>
                      )}
                    </div>
                    <Badge variant={STATE_BADGE_VARIANT[course.courseState] || 'outline'} className="shrink-0 text-[10px] uppercase">
                      {course.courseState}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-3 text-sm">
                  {course.descriptionHeading && (
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      {course.descriptionHeading}
                    </p>
                  )}
                  {course.description && (
                    <p className="text-muted-foreground text-xs leading-relaxed line-clamp-3">
                      {course.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground pt-1">
                    {course.room && (
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" /> {course.room}
                      </span>
                    )}
                    {course.subject && (
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> {course.subject}
                      </span>
                    )}
                    {course.enrollmentCode && (
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" /> {course.enrollmentCode}
                      </span>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="p-4 border-t border-border/50 gap-2 flex-wrap mt-auto bg-muted/10">
                  {course.alternateLink && (
                    <Button variant="outline" size="sm" className="h-8 px-3" asChild>
                      <a href={course.alternateLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 flex-nowrap">
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="whitespace-nowrap text-xs font-medium">Open in GCR</span>
                      </a>
                    </Button>
                  )}
                  <div className="ml-auto">
                    {/* Delete Confirm Dialog */}
                    <Dialog open={deleteTarget === course.id} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(course.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[380px]">
                        <DialogHeader>
                          <div className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="w-5 h-5" />
                            <DialogTitle>Remove Course</DialogTitle>
                          </div>
                          <DialogDescription className="pt-1">
                            Are you sure you want to remove <strong>{course.name}</strong>? This only removes it from your planner — it won't affect your Google Classroom enrollment.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                          <Button variant="destructive" onClick={() => handleDelete(course.id)}>Remove</Button>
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
    </div>
  );
}
