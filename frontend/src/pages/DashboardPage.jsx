import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, CheckCircle2, AlertCircle, Clock, Loader2,
  CalendarClock, TrendingUp, Bell, X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTask } from '@/context/TaskContext';
import { useNotifications } from '@/context/NotificationContext';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

function StatCard({ icon: Icon, label, value, sub, color, delay }) {
  return (
    <motion.div custom={delay} initial="hidden" animate="visible" variants={fadeUp}
      className="rounded-xl border border-border bg-card shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground font-medium">{label}</p>
        <p className="text-2xl font-bold tracking-tight mt-0.5">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5 truncate">{sub}</p>}
      </div>
    </motion.div>
  );
}

function formatRelativeDate(iso) {
  const diff = new Date(iso) - new Date();
  const d = Math.floor(Math.abs(diff) / 86400000);
  if (diff < 0) return `${d}d overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `Due in ${d}d`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { tasks, courses, loading } = useTask();
  const { notifications, markAsRead, dismiss } = useNotifications();

  const now = new Date();

  // Urgent notifications for the alert banner (due within 1 day, unread only)
  const urgentAlerts = useMemo(() =>
    notifications.filter(n => !n.read && n.type === 'DUE_IN_1_DAY'),
    [notifications]
  );

  const stats = useMemo(() => {
    const pending = tasks.filter(t => t.state !== 'DONE');
    const done = tasks.filter(t => t.state === 'DONE');
    const overdue = pending.filter(t => t.deadline && new Date(t.deadline) < now);
    const rate = tasks.length === 0 ? 0 : Math.round((done.length / tasks.length) * 100);
    return { pending: pending.length, done: done.length, overdue: overdue.length, rate };
  }, [tasks]);

  // 5 nearest upcoming non-done tasks
  const upcoming = useMemo(() =>
    tasks
      .filter(t => t.state !== 'DONE' && t.deadline)
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5),
    [tasks]);

  const greeting = useMemo(() => {
    const h = now.getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  return (
    <div className="space-y-7">
      {/* Header */}
      <motion.div custom={0} initial="hidden" animate="visible" variants={fadeUp}
        className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">
          {greeting}{user?.name ? `, ${user.name}` : ''}
        </h1>
        <p className="text-muted-foreground text-sm">
          Here's a snapshot of your study progress.
        </p>
      </motion.div>

      {/* Urgent Alerts Banner */}
      <AnimatePresence>
        {urgentAlerts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-2"
          >
            {urgentAlerts.slice(0, 3).map((alert, i) => (
                <motion.div
                  key={alert._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border shadow-sm transition-all
                    bg-orange-500/10 border-orange-500/25 text-orange-600 dark:text-orange-400"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-orange-500/15">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{alert.message}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => markAsRead(alert._id)}
                      className="h-7 px-2 text-xs font-medium rounded-md hover:bg-background/60 transition-colors"
                    >
                      Got it
                    </button>
                    <button
                      onClick={() => dismiss(alert._id)}
                      className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-background/60 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            {urgentAlerts.length > 3 && (
              <p className="text-xs text-muted-foreground pl-1">
                +{urgentAlerts.length - 3} more urgent alerts — check the bell icon
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat Cards */}
      {loading ? (
        <div className="flex items-center gap-3 text-muted-foreground py-10">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading dashboard…</span>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              delay={1} icon={BookOpen} label="Courses"
              value={courses.length}
              sub={`${courses.filter(c => c.courseState === 'ACTIVE').length} active`}
              color="bg-blue-500/15 text-blue-500"
            />
            <StatCard
              delay={2} icon={Clock} label="Pending Tasks"
              value={stats.pending}
              sub={stats.overdue > 0 ? `${stats.overdue} overdue` : 'All on track'}
              color={stats.overdue > 0 ? 'bg-destructive/15 text-destructive' : 'bg-amber-500/15 text-amber-500'}
            />
            <StatCard
              delay={3} icon={CheckCircle2} label="Completed"
              value={stats.done}
              sub={`${stats.rate}% completion rate`}
              color="bg-emerald-500/15 text-emerald-500"
            />
            <StatCard
              delay={4} icon={AlertCircle} label="Overdue"
              value={stats.overdue}
              sub={stats.overdue === 0 ? 'Nothing overdue' : 'Needs attention'}
              color={stats.overdue > 0 ? 'bg-destructive/15 text-destructive' : 'bg-emerald-500/15 text-emerald-500'}
            />
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Completion progress */}
            <motion.div custom={5} initial="hidden" animate="visible" variants={fadeUp}
              className="lg:col-span-2 rounded-xl border border-border bg-card shadow-sm p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold leading-none tracking-tight">Overall Progress</h3>
                  <p className="text-sm text-muted-foreground mt-1">Tasks completed vs total</p>
                </div>
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{stats.done} done</span>
                  <span>{tasks.length} total</span>
                </div>
                <div className="h-3 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                    style={{ width: `${stats.rate}%` }}
                  />
                </div>
                <p className="text-right text-sm font-semibold text-primary">{stats.rate}%</p>
              </div>
              {/* Per-course task breakdown */}
              {courses.length > 0 && (
                <div className="space-y-2 pt-1">
                  {courses.slice(0, 4).map(course => {
                    const courseTasks = tasks.filter(t => (t.courseId?._id ?? t.courseId) === course._id);
                    const doneCnt = courseTasks.filter(t => t.state === 'DONE').length;
                    const pct = courseTasks.length === 0 ? 0 : Math.round((doneCnt / courseTasks.length) * 100);
                    return (
                      <div key={course._id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground truncate max-w-[200px]">{course.name}</span>
                          <span className="font-medium">{doneCnt}/{courseTasks.length}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full bg-primary/60 transition-all duration-500"
                            style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>

            {/* Upcoming deadlines */}
            <motion.div custom={6} initial="hidden" animate="visible" variants={fadeUp}
              className="rounded-xl border border-border bg-card shadow-sm p-6 flex flex-col space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <CalendarClock className="w-4 h-4 text-primary" />
                <h3 className="font-semibold leading-none tracking-tight">Upcoming</h3>
              </div>
              {upcoming.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground text-center py-6">
                  No upcoming tasks
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto">
                  {upcoming.map(task => {
                    const rel = formatRelativeDate(task.deadline);
                    const isOverdue = new Date(task.deadline) < now;
                    return (
                      <div key={task._id}
                        className="flex items-start gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                        <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${isOverdue ? 'bg-destructive' : 'bg-primary'}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{task.title}</p>
                          <p className={`text-xs mt-0.5 ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {rel} · {task.courseId?.name ?? '—'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </div>
        </>
      )}
    </div>
  );
}
