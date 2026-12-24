import { useState, useRef, useEffect } from 'react';
import { X, Plus, SkipForward, CheckCircle2, AlertTriangle, Loader2, Calendar, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { toLocalInput } from '@/lib/utils';

/**
 * SuggestedTasksModal
 *
 * Displays AI-extracted task suggestions from GCR announcements.
 * Props:
 *   suggestions  — array of { title, description, deadline, courseId, courseName, sourceText }
 *   onClose      — callback when the modal is closed (after possible task adds)
 *   onTaskAdded  — callback called after at least one task is successfully added
 */
export default function SuggestedTasksModal({ suggestions: initialSuggestions, onClose, onTaskAdded }) {
  const [items, setItems]       = useState(() => initialSuggestions.map((s, i) => ({
    ...s,
    // a bare date means "by the end of that day" here, not midnight UTC
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(s.deadline) ? `${s.deadline}T23:59` : s.deadline,
    _key: i,
    editing: false,
  })));
  const [statuses, setStatuses] = useState({}); // _key → 'loading' | 'added' | 'error'
  const [anyAdded, setAnyAdded] = useState(false);
  const overlayRef              = useRef(null);

  // Close on backdrop click
  const handleBackdrop = (e) => { if (e.target === overlayRef.current) handleClose(); };

  const handleClose = () => {
    if (anyAdded && onTaskAdded) onTaskAdded();
    onClose();
  };

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anyAdded]);

  const setStatus = (key, status) => setStatuses(prev => ({ ...prev, [key]: status }));

  const handleAdd = async (item) => {
    setStatus(item._key, 'loading');
    try {
      await api.post('/tasks', {
        courseId:    item.courseId,
        title:       item.title,
        description: item.description || null,
        deadline:    new Date(item.deadline || Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 1 week fallback
      });
      setStatus(item._key, 'added');
      setAnyAdded(true);
      // Remove card after brief success flash
      setTimeout(() => {
        setItems(prev => prev.filter(i => i._key !== item._key));
      }, 900);
    } catch (err) {
      setStatus(item._key, 'error');
      console.error('Failed to add task:', err);
    }
  };

  const handleSkip = (key) => {
    setItems(prev => prev.filter(i => i._key !== key));
  };

  // Inline title / deadline editing helpers
  const updateItem = (key, field, value) => {
    setItems(prev => prev.map(i => i._key === key ? { ...i, [field]: value } : i));
  };

  const displayDeadline = (iso) => {
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      });
    } catch { return null; }
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleBackdrop}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/80 backdrop-blur-sm p-4 pt-12"
    >
      <div className="relative w-full max-w-2xl rounded-2xl border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Suggested Tasks</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {items.length === 0
                ? 'All done!'
                : `${items.length} task${items.length !== 1 ? 's' : ''} found in announcements`}
            </p>
          </div>
          <button
            onClick={handleClose}
            id="close-suggested-tasks-modal"
            aria-label="Close"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {items.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-emerald-500 opacity-80" />
              <p className="font-medium">All suggestions reviewed!</p>
              {anyAdded && <p className="text-sm mt-1">Tasks were added to your tracker.</p>}
            </div>
          ) : (
            items.map((item) => {
              const status = statuses[item._key];
              return (
                <div
                  key={item._key}
                  className={`rounded-xl border p-5 space-y-4 transition-all duration-300 ${
                    status === 'added'
                      ? 'border-emerald-500/40 bg-emerald-500/5 opacity-60'
                      : status === 'error'
                      ? 'border-destructive/40 bg-destructive/5'
                      : 'border-border bg-background hover:bg-muted/20'
                  }`}
                >
                  {/* Course badge */}
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.courseName}</span>
                  </div>

                  {/* Editable title */}
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateItem(item._key, 'title', e.target.value)}
                    disabled={!!status}
                    className="w-full text-base font-semibold bg-transparent border-b border-transparent focus:border-border focus:outline-none transition-colors py-0.5 disabled:opacity-60"
                    placeholder="Task title…"
                  />

                  {/* Description */}
                  {item.description && (
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  )}

                  {/* Deadline row */}
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
                    {item.deadline ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-muted-foreground">Due:</span>
                        <input
                          type="datetime-local"
                          value={toLocalInput(item.deadline)}
                          onChange={(e) => updateItem(item._key, 'deadline', e.target.value)}
                          disabled={!!status}
                          className="bg-transparent border border-border rounded px-2 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-xs text-muted-foreground">{displayDeadline(item.deadline)}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">No deadline mentioned — defaults to 1 week</span>
                    )}
                  </div>

                  {/* Source text quote */}
                  <blockquote className="border-l-2 border-primary/40 pl-3 text-xs text-muted-foreground italic leading-relaxed">
                    "{item.sourceText}"
                  </blockquote>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    {status === 'loading' && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Adding…
                      </div>
                    )}
                    {status === 'added' && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Added!
                      </div>
                    )}
                    {status === 'error' && (
                      <div className="flex items-center gap-1.5 text-xs text-destructive">
                        <AlertTriangle className="w-3.5 h-3.5" /> Failed — check title &amp; deadline
                      </div>
                    )}
                    {!status && (
                      <>
                        <Button
                          size="sm"
                          id={`add-task-btn-${item._key}`}
                          onClick={() => handleAdd(item)}
                          className="gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Task
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          id={`skip-task-btn-${item._key}`}
                          onClick={() => handleSkip(item._key)}
                          className="gap-1.5 text-muted-foreground"
                        >
                          <SkipForward className="w-3.5 h-3.5" /> Skip
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-6 py-4 border-t flex justify-end">
            <Button variant="outline" onClick={handleClose}>Close</Button>
          </div>
        )}
      </div>
    </div>
  );
}
