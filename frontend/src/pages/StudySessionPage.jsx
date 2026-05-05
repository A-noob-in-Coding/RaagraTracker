import { useState, useEffect, useRef, useCallback } from 'react';
import FadeContent from '../components/ui/FadeContent';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Plus, Trash2, Timer, X, Loader2,
  Clock, Play, SquareX, BadgeCheck,
} from 'lucide-react';
import api from '@/lib/api';
import { useStudySession } from '@/context/StudySessionContext';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Play a short 3-beep alarm using the Web Audio API.
 * No external audio file required — works in all modern browsers.
 */
function playAlarm() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const beepCount = 3;
    const beepDuration = 0.18;   // seconds each beep lasts
    const beepGap = 0.10;        // seconds between beeps
    const freq = 880;            // A5 — bright, attention-grabbing

    for (let i = 0; i < beepCount; i++) {
      const startTime = ctx.currentTime + i * (beepDuration + beepGap);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, startTime);

      // Fade out each beep to avoid harsh clicks
      gain.gain.setValueAtTime(0.35, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + beepDuration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + beepDuration);
    }

    // Close the context shortly after the alarm finishes
    const totalDuration = beepCount * (beepDuration + beepGap) + 0.1;
    setTimeout(() => ctx.close(), totalDuration * 1000);
  } catch (e) {
    // Silently swallow — alarm is a nice-to-have, not critical
    console.warn('Alarm audio failed:', e);
  }
}

/** Convert total seconds to HH:MM:SS string */
function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Compute remaining seconds from a session object */
function getRemainingSeconds(session) {
  if (!session.startedAt) return session.durationMinutes * 60;
  const elapsedMs = Date.now() - new Date(session.startedAt).getTime();
  const totalMs = session.durationMinutes * 60 * 1000;
  return Math.max(0, Math.floor((totalMs - elapsedMs) / 1000));
}

/** Format a date string to a readable label */
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/**
 * Compute progress % for a history card.
 * - COMPLETED → always 100 (the session ran to completion)
 * - CANCELLED → use endedAt vs startedAt (how far they got)
 * - ACTIVE    → shouldn't appear in history, but handle gracefully
 */
function getProgressPct(session) {
  if (session.state === 'COMPLETED') return 100;
  if (!session.startedAt) return 0;
  const endMs = session.endedAt ? new Date(session.endedAt).getTime() : Date.now();
  const elapsedMs = endMs - new Date(session.startedAt).getTime();
  const totalMs = session.durationMinutes * 60 * 1000;
  return Math.min(100, Math.round((elapsedMs / totalMs) * 100));
}

// ── Timer Component ───────────────────────────────────────────────────────────

function SessionTimer({ session, onComplete, onCancel }) {
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(session));
  const [cancelling, setCancelling] = useState(false);
  const [completing, setCompleting] = useState(false);
  const intervalRef = useRef(null);
  const hasFireRef = useRef(false);

  const total = session.durationMinutes * 60;
  const pct = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;

  // Circumference for SVG circle progress
  const RADIUS = 54;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const dashOffset = CIRCUMFERENCE * pct;

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const r = getRemainingSeconds(session);
      setRemaining(r);
      if (r <= 0 && !hasFireRef.current) {
        hasFireRef.current = true;
        clearInterval(intervalRef.current);
        playAlarm();  // 🔔 beep alarm when session ends
        onComplete(); // auto-complete when time runs out
      }
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [session, onComplete]);

  const handleCancel = async () => {
    setCancelling(true);
    await onCancel();
    setCancelling(false);
  };

  const handleComplete = async () => {
    setCompleting(true);
    await onComplete();
    setCompleting(false);
  };

  const isUrgent = remaining < 60 && remaining > 0;
  const isDone = remaining === 0;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Circular progress ring */}
      <div className="relative w-36 h-36">
        <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128">
          {/* Track */}
          <circle cx="64" cy="64" r={RADIUS} fill="none"
            stroke="var(--border)" strokeWidth="10" />
          {/* Progress */}
          <circle cx="64" cy="64" r={RADIUS} fill="none"
            stroke={isDone ? 'var(--primary)' : isUrgent ? 'oklch(0.65 0.2 27)' : 'var(--primary)'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={isDone ? CIRCUMFERENCE : CIRCUMFERENCE - dashOffset}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-2xl font-bold font-mono tabular-nums ${isDone ? 'text-primary' : isUrgent ? 'text-destructive' : 'text-foreground'
            }`}>
            {isDone ? '00:00' : formatTime(remaining)}
          </span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">
            {isDone ? 'Done!' : 'remaining'}
          </span>
        </div>
      </div>

      <p className="text-center text-sm font-semibold text-foreground leading-snug px-2">
        {session.title}
      </p>
      <p className="text-xs text-muted-foreground">
        {session.durationMinutes} min session · started {fmtDate(session.startedAt)}
      </p>

      <div className="flex gap-2 mt-1">
        <Button size="sm" variant="outline"
          className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
          onClick={handleCancel} disabled={cancelling || completing}>
          {cancelling
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <SquareX className="w-3.5 h-3.5" />}
          Cancel
        </Button>
        <Button size="sm"
          className="gap-1.5"
          onClick={handleComplete} disabled={cancelling || completing}>
          {completing
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <BadgeCheck className="w-3.5 h-3.5" />}
          Mark Complete
        </Button>
      </div>
    </div>
  );
}

// ── Session History Card ──────────────────────────────────────────────────────

function SessionCard({ session, onDelete }) {
  const [deleting, setDeleting] = useState(false);

  const pct = getProgressPct(session);

  const stateInfo = {
    COMPLETED: { label: 'Completed', cls: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
    CANCELLED: { label: 'Cancelled', cls: 'text-destructive', dot: 'bg-destructive' },
    ACTIVE: { label: 'Active', cls: 'text-primary', dot: 'bg-primary' },
  }[session.state] ?? { label: session.state, cls: 'text-muted-foreground', dot: 'bg-muted-foreground' };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(session._id);
    setDeleting(false);
  };

  return (
    <Card className="flex flex-col">
      {/* ── Header row: title + delete button ── */}
      <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{session.title}</p>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${stateInfo.dot}`} />
            <span className={`text-xs ${stateInfo.cls}`}>{stateInfo.label}</span>
            <span className="text-muted-foreground text-xs">·</span>
            <Clock className="w-3 h-3 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground">{session.durationMinutes} min</span>
          </div>
        </div>
        <Button variant="ghost" size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
          onClick={handleDelete} disabled={deleting}>
          {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
        </Button>
      </div>

      {/* ── Body: notes + progress bar ── */}
      <div className="flex-1 px-4 pb-3 space-y-2">
        {session.notes && (
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{session.notes}</p>
        )}
        {session.state !== 'ACTIVE' && (
          <div>
            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
              <span>Progress</span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${session.state === 'COMPLETED' ? 'bg-emerald-500' : 'bg-destructive/60'
                  }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Footer: timestamps ── */}
      <div className="border-t border-border/50 px-4 py-2.5 space-y-0.5">
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Clock className="w-3 h-3 shrink-0" />
          <span>Started: {fmtDate(session.startedAt || session.createdAt)}</span>
        </div>
        {session.endedAt && (
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <BadgeCheck className="w-3 h-3 shrink-0" />
            <span>Ended:&nbsp;&nbsp; {fmtDate(session.endedAt)}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

const EMPTY_FORM = { title: '', durationMinutes: '', notes: '' };

export default function StudySessionPage() {
  const { sessions, loading, error: ctxError, addSession, updateSession, removeSession } = useStudySession();
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const displayError = error || ctxError;

  // Active (running) session — at most one shown at the top
  const activeSession = sessions.find(s => s.state === 'ACTIVE') ?? null;
  const history = sessions.filter(s => s.state !== 'ACTIVE');

  const totalCompleted = sessions.filter(s => s.state === 'COMPLETED').length;
  const totalMinutes = sessions
    .filter(s => s.state === 'COMPLETED')
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleCreate = async () => {
    const mins = parseInt(form.durationMinutes, 10);
    if (!form.title.trim() || !mins || mins < 1) return;
    setSaving(true);
    try {
      const { data } = await api.post('/study-sessions', {
        title: form.title.trim(),
        durationMinutes: mins,
        notes: form.notes.trim() || undefined,
      });
      addSession(data.session);
      setForm(EMPTY_FORM);
      setAddOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create session.');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = useCallback(async () => {
    if (!activeSession) return;
    try {
      const { data } = await api.patch(`/study-sessions/${activeSession._id}`, { state: 'COMPLETED' });
      updateSession(data.session);
    } catch {
      setError('Failed to complete session.');
    }
  }, [activeSession, updateSession]);

  const handleCancel = useCallback(async () => {
    if (!activeSession) return;
    try {
      const { data } = await api.patch(`/study-sessions/${activeSession._id}`, { state: 'CANCELLED' });
      updateSession(data.session);
    } catch {
      setError('Failed to cancel session.');
    }
  }, [activeSession, updateSession]);

  const handleDelete = useCallback(async (id) => {
    try {
      await api.delete(`/study-sessions/${id}`);
      removeSession(id);
    } catch {
      setError('Failed to delete session.');
    }
  }, [removeSession]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <FadeContent duration={0.6} yOffset={10}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Study Sessions</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {totalCompleted > 0
                ? <>{totalCompleted} session{totalCompleted > 1 ? 's' : ''} completed</>
                : 'Log focused study time and track your progress.'}
            </p>
          </div>

          <Button
            className="gap-2 shrink-0"
            onClick={() => setAddOpen(true)}
            disabled={!!activeSession}
            title={activeSession ? 'Finish the current session before starting a new one' : undefined}
          >
            <Plus className="w-4 h-4" /> New Session
          </Button>
        </div>
      </FadeContent>

      {/* Error banner */}
      {displayError && (
        <div className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive flex items-center justify-between">
          {displayError}
          <button onClick={() => setError('')} className="ml-4 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active Session Panel */}
      <FadeContent duration={0.5} delay={0.05} yOffset={8}>
        {activeSession ? (
          <div className="rounded-2xl border border-primary/30 bg-card shadow-md p-6">
            <div className="flex items-center gap-2 mb-5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
              </span>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Session in progress</p>
            </div>
            <SessionTimer
              session={activeSession}
              onComplete={handleComplete}
              onCancel={handleCancel}
            />
          </div>
        ) : (
          /* No active session — prompt card */
          sessions.length === 0 && !loading && (
            <div className="rounded-2xl border-2 border-dashed border-border bg-card/50 p-10 flex flex-col items-center gap-4 text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Timer className="w-8 h-8 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">No sessions yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Start your first study session and watch the timer count down.
                </p>
              </div>
              <Button className="gap-2 mt-1" onClick={() => setAddOpen(true)}>
                <Play className="w-4 h-4" /> Start a Session
              </Button>
            </div>
          )
        )}
      </FadeContent>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
          <Loader2 className="w-7 h-7 animate-spin opacity-50" />
          <span className="text-sm">Loading sessions…</span>
        </div>
      )}

      {/* Session History */}
      {!loading && history.length > 0 && (
        <FadeContent duration={0.6} delay={0.1} yOffset={12}>
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">History</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {history.map(s => (
                <SessionCard key={s._id} session={s} onDelete={handleDelete} />
              ))}
            </div>
          </div>
        </FadeContent>
      )}

      {/* Create Session Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Timer className="w-5 h-5 text-primary" />
              New Study Session
            </DialogTitle>
            <DialogDescription>
              Set a title and duration. The timer starts immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Session Title <span className="text-destructive">*</span></Label>
              <Input
                id="session-title"
                placeholder="e.g. Chapter 3 — Calculus"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>Duration (minutes) <span className="text-destructive">*</span></Label>
              <Input
                id="session-duration"
                type="number"
                min={1}
                max={480}
                placeholder="e.g. 45"
                value={form.durationMinutes}
                onChange={e => setForm({ ...form, durationMinutes: e.target.value })}
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
              />
            </div>

            {/* Quick duration presets */}
            <div className="flex flex-wrap gap-2">
              {[15, 25, 30, 45, 60, 90].map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, durationMinutes: String(m) }))}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${form.durationMinutes === String(m)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                >
                  {m} min
                </button>
              ))}
            </div>

            <div className="grid gap-1.5">
              <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <textarea
                rows={2}
                placeholder="What will you study?"
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setForm(EMPTY_FORM); setAddOpen(false); }}>
              Cancel
            </Button>
            <Button
              id="session-start-btn"
              onClick={handleCreate}
              disabled={!form.title.trim() || !parseInt(form.durationMinutes, 10) || saving}
              className="gap-2"
            >
              {saving
                ? <><Loader2 className="w-4 h-4 animate-spin" />Starting…</>
                : <><Play className="w-4 h-4" />Start Session</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
