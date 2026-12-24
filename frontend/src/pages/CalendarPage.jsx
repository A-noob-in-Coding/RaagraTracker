import React, { useState, useMemo, useCallback } from 'react';
import FadeContent from '../components/ui/FadeContent';
import {
  ChevronLeft, ChevronRight, BookOpen, HelpCircle, FileText,
  Calendar as CalIcon, Loader2, X, ExternalLink, Clock,
  Tag, CheckCircle2, AlertCircle, Info,
} from 'lucide-react';
import { useTask } from '@/context/TaskContext';

// ── Work-type → visual style ──────────────────────────────────────────────────
const TASK_TYPE_STYLE = {
  ASSIGNMENT: {
    bg: 'bg-blue-100 dark:bg-blue-900/40',
    border: 'border-blue-400/60',
    text: 'text-blue-700 dark:text-blue-300',
    badgeBg: 'bg-blue-500/15',
    badgeText: 'text-blue-600 dark:text-blue-400',
    icon: FileText,
    label: 'Assignment',
  },
  SHORT_ANSWER_QUESTION: {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    border: 'border-amber-400/60',
    text: 'text-amber-700 dark:text-amber-300',
    badgeBg: 'bg-amber-500/15',
    badgeText: 'text-amber-600 dark:text-amber-400',
    icon: HelpCircle,
    label: 'Short Answer',
  },
  MULTIPLE_CHOICE_QUESTION: {
    bg: 'bg-purple-100 dark:bg-purple-900/40',
    border: 'border-purple-400/60',
    text: 'text-purple-700 dark:text-purple-300',
    badgeBg: 'bg-purple-500/15',
    badgeText: 'text-purple-600 dark:text-purple-400',
    icon: HelpCircle,
    label: 'Multiple Choice',
  },
  default: {
    bg: 'bg-secondary/40',
    border: 'border-border',
    text: 'text-secondary-foreground',
    badgeBg: 'bg-secondary/40',
    badgeText: 'text-secondary-foreground',
    icon: BookOpen,
    label: 'Task',
  },
};

function getStyle(workType) {
  return TASK_TYPE_STYLE[workType] || TASK_TYPE_STYLE.default;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isSameDay(a, b) {
  return (
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear()
  );
}

function formatFullDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long',
    day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function getDeadlineStatus(iso, state) {
  if (state === 'DONE') return { label: 'Completed', cls: 'text-emerald-600 dark:text-emerald-400', icon: CheckCircle2 };
  if (!iso) return { label: 'No deadline', cls: 'text-muted-foreground', icon: Clock };
  const diff = new Date(iso) - Date.now();
  if (diff < 0) return { label: 'Overdue', cls: 'text-destructive', icon: AlertCircle };
  if (diff < 86400000) return { label: 'Due today', cls: 'text-amber-600 dark:text-amber-400', icon: Clock };
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  return { label: `${d}d ${h}h left`, cls: 'text-muted-foreground', icon: Clock };
}

// ── Task Detail Modal ─────────────────────────────────────────────────────────
function TaskDetailModal({ task, onClose }) {
  if (!task) return null;

  const style = getStyle(task.workType);
  const Icon = style.icon;
  const { label: deadlineLabel, cls: deadlineCls, icon: DeadlineIcon } = getDeadlineStatus(task.deadline, task.state);
  const courseName = task.courseId?.name ?? null;

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Task details"
    >
      {/* Blur overlay */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Modal card */}
      <div
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Coloured header strip */}
        <div className={`px-5 pt-5 pb-4 ${style.bg} border-b ${style.border}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`p-1.5 rounded-lg ${style.badgeBg}`}>
                <Icon className={`w-4 h-4 ${style.badgeText}`} />
              </div>
              <div className="min-w-0">
                <h2 className={`font-semibold text-base leading-snug truncate ${style.text}`}>
                  {task.title}
                </h2>
                <span className={`text-[11px] font-medium uppercase tracking-widest opacity-70 ${style.text}`}>
                  {style.label}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="shrink-0 rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">

          {/* Status badge */}
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${task.state === 'DONE'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
              }`}>
              {task.state === 'DONE' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
              {task.state ?? 'PENDING'}
            </span>
          </div>

          {/* Deadline row */}
          {task.deadline && (
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-1.5 rounded-md bg-muted">
                <DeadlineIcon className={`w-3.5 h-3.5 ${deadlineCls}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium mb-0.5">Deadline</p>
                <p className="text-sm font-semibold">{formatFullDate(task.deadline)}</p>
                <p className={`text-xs font-medium mt-0.5 ${deadlineCls}`}>{deadlineLabel}</p>
              </div>
            </div>
          )}

          {/* Course row */}
          {courseName && (
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-1.5 rounded-md bg-muted">
                <BookOpen className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-0.5">Course</p>
                <p className="text-sm font-semibold">{courseName}</p>
              </div>
            </div>
          )}

          {/* Description */}
          {task.description && (
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-1.5 rounded-md bg-muted">
                <Info className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium mb-0.5">Description</p>
                <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap break-words">
                  {task.description}
                </p>
              </div>
            </div>
          )}

          {/* GCR Source indicator */}
          {task.gcrId && (
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-1.5 rounded-md bg-muted">
                <Tag className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-0.5">Source</p>
                <p className="text-xs font-medium text-foreground/70">Synced from Google Classroom</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 pb-5 pt-1 flex justify-between items-center gap-3">
          {task.alternateLink ? (
            <a
              href={task.alternateLink}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg ${style.badgeBg} ${style.badgeText} hover:opacity-80 transition-opacity`}
            >
              <ExternalLink className="w-3 h-3" />
              Open in Classroom
            </a>
          ) : <span />}
          <button
            onClick={onClose}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Calendar Page ────────────────────────────────────────────────────────
export default function CalendarPage() {
  const { tasks, loading, error } = useTask();

  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedTask, setSelectedTask] = useState(null);

  // ── Calendar navigation ────────────────────────────────────────────────────
  const prevMonth = useCallback(() =>
    setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1)), []);
  const nextMonth = useCallback(() =>
    setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1)), []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);
  const firstDay = useMemo(() => new Date(year, month, 1).getDay(), [year, month]);
  const daysInPrev = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);

  // ── Build calendar grid ────────────────────────────────────────────────────
  const days = useMemo(() => {
    const grid = [];
    for (let i = firstDay - 1; i >= 0; i--)
      grid.push({ date: new Date(year, month - 1, daysInPrev - i), isCurrentMonth: false });
    for (let i = 1; i <= daysInMonth; i++)
      grid.push({ date: new Date(year, month, i), isCurrentMonth: true });
    const remaining = (7 - (grid.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++)
      grid.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    while (grid.length < 35)
      grid.push({ date: new Date(year, month + 1, grid.length - daysInMonth - firstDay + 1), isCurrentMonth: false });
    return grid;
  }, [year, month, daysInMonth, firstDay, daysInPrev]);

  const today = useMemo(() => new Date(), []);

  // ── Task helpers ───────────────────────────────────────────────────────────
  const getTasksForDate = useCallback(
    (date) => tasks.filter(t => t.deadline && isSameDay(new Date(t.deadline), date)),
    [tasks],
  );

  const upcomingTasks = useMemo(() =>
    tasks
      .filter(t => t.state !== 'DONE' && t.deadline && new Date(t.deadline) >= today)
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 6),
    [tasks, today],
  );

  const getCountdown = useCallback((isoDate) => {
    const diff = new Date(isoDate).getTime() - today.getTime();
    if (diff <= 0) return 'Due now';
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff / 3600000) % 24);
    const m = Math.floor((diff / 60000) % 60);
    if (d > 0) return `${d}d ${h}h`;
    return `${h}h ${m}m`;
  }, [today]);

  return (
    <>
      <div className="h-full flex flex-col pt-2 lg:flex-row gap-6 max-w-full overflow-hidden">

        {/* LEFT: Calendar Grid */}
        <div className="flex-1 flex flex-col min-w-0">
          <FadeContent blur duration={0.6} yOffset={10}>
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-xl font-semibold tracking-tight">
                {MONTH_NAMES[month]} {year}
              </h1>
              <div className="flex gap-1 border border-border rounded-md overflow-hidden bg-card">
                <button onClick={prevMonth}
                  className="p-1 px-3 hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="w-px bg-border" />
                <button onClick={nextMonth}
                  className="p-1 px-3 hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </FadeContent>

          <FadeContent blur={false} duration={0.8} delay={0.1}
            className="flex-1 border border-border rounded-md overflow-hidden bg-card flex flex-col shadow-sm">
            {/* Day headers */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/30">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="py-2 text-center text-xs text-muted-foreground font-medium border-r border-border last:border-0">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar cells */}
            {loading ? (
              <div className="flex-1 flex items-center justify-center text-muted-foreground gap-3">
                <Loader2 className="w-6 h-6 animate-spin opacity-50" />
                <span className="text-sm">Loading tasks…</span>
              </div>
            ) : (
              <div className="flex-1 grid grid-cols-7 bg-background">
                {days.map((dayObj, index) => {
                  const dayTasks = getTasksForDate(dayObj.date);
                  const isToday = isSameDay(dayObj.date, today);

                  return (
                    <div key={index}
                      className={`
                        border-b border-r border-border min-h-[100px] flex flex-col p-1
                        ${index % 7 === 6 ? 'border-r-0' : ''}
                        ${dayObj.isCurrentMonth ? '' : 'bg-muted/10'}
                        ${isToday ? 'bg-primary/10 border-primary/20' : ''}
                      `}>
                      <div className={`text-center text-xs py-1
                        ${dayObj.isCurrentMonth ? 'text-foreground/80' : 'text-muted-foreground/40'}
                        ${isToday ? 'font-bold text-primary' : ''}`}>
                        {dayObj.date.getDate()}
                      </div>
                      <div className="flex-1 overflow-y-auto space-y-1 mt-1 no-scrollbar px-0.5">
                        {dayTasks.map(task => {
                          const style = getStyle(task.workType);
                          const Icon = style.icon;
                          return (
                            <div key={task._id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedTask(task)}
                              onKeyDown={e => e.key === 'Enter' && setSelectedTask(task)}
                              className={`text-[10px] sm:text-xs rounded flex text-left items-center gap-1 sm:gap-1.5 px-1 sm:px-1.5 py-0.5 border shadow-sm cursor-pointer hover:opacity-80 hover:scale-[1.02] active:scale-[0.98] transition-all truncate ${style.bg} ${style.border} ${style.text}`}
                              title={task.title}>
                              <Icon className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate font-medium">{task.title}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </FadeContent>
        </div>

        {/* RIGHT: Upcoming Tasks Sidebar */}
        <FadeContent blur={false} duration={0.8} delay={0.2} className="w-full lg:w-80 flex flex-col gap-4">
          <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden flex flex-col h-full max-h-[600px]">
            <div className="p-4 border-b border-border bg-muted/20">
              <h2 className="text-sm font-semibold tracking-tight inline-flex items-center gap-2">
                <CalIcon className="w-4 h-4 text-primary" />
                Upcoming Deadlines
              </h2>
            </div>
            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                  <Loader2 className="w-5 h-5 animate-spin opacity-50" />
                  <span className="text-sm">Loading…</span>
                </div>
              ) : error ? (
                <p className="text-sm text-destructive text-center py-8">{error}</p>
              ) : upcomingTasks.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-8">No upcoming tasks</div>
              ) : (
                upcomingTasks.map(task => {
                  const style = getStyle(task.workType);
                  const deadline = new Date(task.deadline);
                  return (
                    <div key={task._id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedTask(task)}
                      onKeyDown={e => e.key === 'Enter' && setSelectedTask(task)}
                      className="flex gap-4 group items-center border-b border-border/50 pb-4 last:border-0 last:pb-0 cursor-pointer hover:bg-muted/30 -mx-2 px-2 py-1 rounded-lg transition-colors">
                      {/* Date block */}
                      <div className={`flex flex-col items-center justify-center p-2 rounded-md border min-w-[56px] shadow-sm ${style.bg} ${style.border}`}>
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${style.text}`}>
                          {MONTH_NAMES[deadline.getMonth()].slice(0, 3)}
                        </span>
                        <span className={`text-lg font-bold ${style.text}`}>
                          {deadline.getDate()}
                        </span>
                      </div>
                      {/* Task details */}
                      <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                        <h3 className={`text-sm font-semibold truncate ${style.text}`}>{task.title}</h3>
                        <span className="text-[12px] text-muted-foreground truncate">
                          {task.courseId?.name ?? '—'} · {getCountdown(task.deadline)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Banner */}
          <div className="h-48 rounded-xl border border-border bg-gradient-to-br from-blue-900 to-indigo-900 overflow-hidden relative shadow-sm flex items-center justify-center">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-400 via-transparent to-transparent" />
            <div className="text-center p-6 relative z-10">
              <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wide">Track Your<br />Study Sessions</h3>
              <a href="/study-sessions" className="mt-2 inline-block text-xs font-semibold bg-white text-blue-900 px-4 py-1.5 rounded-full hover:bg-blue-50 transition-colors">
                View Sessions &raquo;
              </a>
            </div>
          </div>
        </FadeContent>
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </>
  );
}
