import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, Loader2, LogOut, Sparkles } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import FadeContent from '../components/ui/FadeContent';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/context/AuthContext';
import { useTask } from '@/context/TaskContext';
import { useNotifications } from '@/context/NotificationContext';
import { Checkbox } from '@/components/ui/checkbox';
import api from '@/lib/api';
import SuggestedTasksModal from '@/components/SuggestedTasksModal';

// ── Google logo SVG ──────────────────────────────────────────────────────────
function GoogleIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={`${className} shrink-0`} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}

export default function SyncGCRPage() {
  const { connectGcr, disconnectGcr, getGcrStatus } = useAuth();
  const { refresh, allCourses, updateCourseLocal } = useTask();
  const { refresh: refreshNotifications } = useNotifications();

  // Only show GCR-synced courses (those with a gcrId) on this page
  const gcrCourses = allCourses.filter(c => c.gcrId);

  const handleToggleCourse = async (courseId, nextVisible) => {
    const course = allCourses.find(c => c._id === courseId);
    if (!course) return;

    // Optimistic update
    updateCourseLocal({ ...course, isVisible: nextVisible });
    try {
      await api.put(`/courses/${courseId}`, { isVisible: nextVisible });
      refreshNotifications();
    } catch (err) {
      // Revert on error
      updateCourseLocal({ ...course, isVisible: !nextVisible });
      setError('Failed to update course visibility.');
    }
  };

  const [connected, setConnected]         = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [connecting, setConnecting]       = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [syncing, setSyncing]             = useState(false);
  const [extracting, setExtracting]       = useState(false);
  const [suggestions, setSuggestions]     = useState(null); // null = closed, array = open
  const [result, setResult]               = useState(null);
  const [error, setError]                 = useState('');

  // ── Load connection status on mount ──────────────────────────────────────
  const refreshStatus = useCallback(async () => {
    try {
      const { connected: c } = await getGcrStatus();
      setConnected(c);
    } catch (_) {
      setConnected(false);
    } finally {
      setStatusLoading(false);
    }
  }, [getGcrStatus]);

  useEffect(() => { refreshStatus(); }, [refreshStatus]);

  // ── Connect Google Classroom via OAuth popup ──────────────────────────────
  const handleConnect = useGoogleLogin({
    flow: 'implicit',
    scope: [
      'https://www.googleapis.com/auth/classroom.courses.readonly',
      'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
      'https://www.googleapis.com/auth/classroom.announcements.readonly',
    ].join(' '),
    // Force the consent screen to show so users can grant any newly added scopes
    prompt: 'consent',

    onSuccess: async (tokenResponse) => {
      setError('');
      setConnecting(true);
      try {
        await connectGcr(tokenResponse.access_token);
        setConnected(true);
      } catch (err) {
        setError(err.response?.data?.message || 'Connection failed. Make sure you granted Classroom access.');
      } finally {
        setConnecting(false);
      }
    },

    onError: (errResp) => {
      if (errResp.error !== 'access_denied') {
        setError(errResp.error_description || 'Google authorization failed.');
      }
    },
  });

  // ── Disconnect ────────────────────────────────────────────────────────────
  const handleDisconnect = async () => {
    setConfirmDisconnect(false);
    setError('');
    try {
      await disconnectGcr();
      setConnected(false);
      setResult(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to disconnect.');
    }
  };

  // ── Sync ──────────────────────────────────────────────────────────────────
  const handleSync = async () => {
    setError('');
    setResult(null);
    setSyncing(true);
    try {
      const { data } = await api.post('/gcr/sync', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      setResult(data.stats);
      await refresh();
    } catch (err) {
      const msg = err.response?.data?.message || 'Sync failed.';
      const code = err.response?.data?.code;
      if (code === 'GCR_TOKEN_EXPIRED') {
        setConnected(false);
        setError('Your Google session has expired. Please reconnect your account.');
      } else {
        setError(msg);
      }
    } finally {
      setSyncing(false);
    }
  };

  // ── Extract tasks from announcements via Gemini ───────────────────────────
  const handleExtract = async () => {
    setError('');
    setExtracting(true);
    try {
      const { data } = await api.post('/gcr/extract-tasks');
      setSuggestions(data.suggestions ?? []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to extract tasks from announcements.';
      const code = err.response?.data?.code;
      if (code === 'GCR_TOKEN_EXPIRED') {
        setConnected(false);
        setError('Your Google session has expired. Please reconnect your account.');
      } else if (code === 'GCR_INSUFFICIENT_SCOPES') {
        setError(
          'Your connected Google account is missing the Classroom announcements permission. ' +
          'Click Disconnect below, then reconnect and make sure to approve all requested permissions.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setExtracting(false);
    }
  };

  return (
    <>
      <div className="max-w-2xl mx-auto mt-12 space-y-6">
        <FadeContent blur duration={0.6} yOffset={20}>
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Sync with Google Classroom</h1>
            <p className="text-muted-foreground text-lg">
              Import your assignments and deadlines automatically.
            </p>
          </div>
        </FadeContent>

        <FadeContent blur={false} duration={0.6} delay={0.2} yOffset={30}>
          <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-8 space-y-6">

            {/* Status icon */}
            <div className="flex justify-center">
              {statusLoading ? (
                <div className="w-16 h-16 rounded-full bg-secondary/20 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors duration-300 ${
                  connected ? 'bg-emerald-500/20' : 'bg-secondary/30'
                }`}>
                  {connected
                    ? <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                    : <RefreshCw className="w-8 h-8 text-primary/60" />}
                </div>
              )}
            </div>

            {/* Status text */}
            <div className="text-center">
              <h3 className="text-xl font-semibold mb-1">
                {statusLoading
                  ? 'Checking connection…'
                  : connected
                  ? 'Google Classroom Connected'
                  : 'Not Connected'}
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                {connected
                  ? 'Your Google account is linked. Click Sync to import your latest assignments.'
                  : 'Connect your Google account to import assignments and deadlines from Classroom.'}
              </p>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-3 justify-center flex-wrap">
                {!connected && !statusLoading && (
                  <button
                    id="connect-gcr-btn"
                    type="button"
                    onClick={() => handleConnect()}
                    disabled={connecting}
                    className="
                      flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-lg border
                      border-border bg-background hover:bg-secondary/10
                      text-sm font-medium text-foreground
                      transition-all duration-200 shadow-sm hover:shadow
                      disabled:opacity-50 disabled:cursor-not-allowed
                    "
                  >
                    {connecting
                      ? <><Loader2 className="w-4 h-4 animate-spin" />Connecting…</>
                      : <><GoogleIcon className="w-4 h-4" />Connect Google Classroom</>}
                  </button>
                )}

                {connected && (
                  <>
                    <Button
                      id="sync-now-btn"
                      onClick={handleSync}
                      disabled={syncing || extracting}
                      className="gap-2 bg-emerald-600 text-white hover:bg-emerald-500"
                    >
                      {syncing
                        ? <><Loader2 className="w-4 h-4 animate-spin" />Syncing…</>
                        : <><RefreshCw className="w-4 h-4" />Sync Now</>}
                    </Button>

                    <Button
                      id="extract-tasks-btn"
                      onClick={handleExtract}
                      disabled={extracting || syncing}
                      className="gap-2 bg-indigo-600 text-white hover:bg-indigo-500"
                    >
                      {extracting
                        ? <><Loader2 className="w-4 h-4 animate-spin" />Scanning…</>
                        : <><Sparkles className="w-4 h-4" />Extract Tasks from Announcements</>}
                    </Button>

                    <Button
                      id="disconnect-gcr-btn"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 gap-2"
                      onClick={() => setConfirmDisconnect(true)}
                    >
                      <LogOut className="w-4 h-4" />
                      Disconnect
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Result */}
            {result && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-4 text-center space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                <p className="font-semibold text-emerald-700 dark:text-emerald-400">Sync Complete!</p>
                <p className="text-sm text-muted-foreground">
                  {result.coursesUpserted} course{result.coursesUpserted !== 1 ? 's' : ''} ·{' '}
                  {result.tasksUpserted} task{result.tasksUpserted !== 1 ? 's' : ''} imported
                </p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            {/* Info box */}
            {!connected && !statusLoading && (
              <div className="rounded-lg bg-muted/40 p-4 text-xs text-muted-foreground space-y-1.5">
                <p className="font-semibold text-foreground text-sm mb-2">What happens when you connect?</p>
                <p>• A Google OAuth popup will open asking for Classroom read access.</p>
                <p>• No passwords are ever stored — only a temporary session token.</p>
                <p>• You can disconnect at any time using the button above.</p>
                <p>• Sync imports published assignments that have a due date.</p>
              </div>
            )}
          </div>
        </FadeContent>

        {/* Courses Visibility Filter Section — GCR courses only */}
        {gcrCourses.length > 0 && (
          <FadeContent blur={false} duration={0.6} delay={0.3} yOffset={30}>
            <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 space-y-4">
              <div>
                <h3 className="text-lg font-semibold">Tracked Courses</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Select which Google Classroom courses you want to track. Tasks from unselected courses will be hidden across the app.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 mt-4">
                {gcrCourses.map((course) => (
                  <div key={course._id} className="flex items-start space-x-3 p-3 rounded-lg border bg-muted/20 hover:bg-muted/40 transition-colors">
                    <Checkbox
                      id={`course-${course._id}`}
                      checked={course.isVisible !== false}
                      onCheckedChange={(checked) => handleToggleCourse(course._id, checked)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={`course-${course._id}`}
                        className="text-sm font-medium leading-none cursor-pointer truncate block"
                      >
                        {course.name}
                      </label>
                      {(course.section || course.subject) && (
                        <p className="text-xs text-muted-foreground mt-1.5 truncate">
                          {course.section || course.subject}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </FadeContent>
        )}
      </div>

      <Dialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Disconnect Google Classroom?</DialogTitle>
            <DialogDescription>
              Imported courses and tasks stay. You need to reconnect to sync or scan again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDisconnect(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDisconnect}>Disconnect</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Suggested Tasks Modal — shown as overlay when suggestions are available */}
      {suggestions !== null && (
        <SuggestedTasksModal
          suggestions={suggestions}
          onClose={() => setSuggestions(null)}
          onTaskAdded={() => refresh()}
        />
      )}
    </>
  );
}
