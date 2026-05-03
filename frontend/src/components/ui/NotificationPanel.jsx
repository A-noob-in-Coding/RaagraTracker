import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, X, Check, CheckCheck, Trash2, Clock,
  AlertCircle, CalendarDays,
} from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';

/* ── Icon & color mapping for notification types ────────────────── */
const TYPE_CONFIG = {
  DUE_IN_1_DAY: {
    icon: AlertCircle,
    bg: 'bg-orange-500/15',
    text: 'text-orange-500',
    border: 'border-orange-500/30',
    dot: 'bg-orange-500',
    label: 'Due in 1 Day',
  },
  DUE_IN_2_DAYS: {
    icon: Clock,
    bg: 'bg-amber-500/15',
    text: 'text-amber-500',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
    label: 'Due in 2 Days',
  },
  DUE_IN_3_DAYS: {
    icon: CalendarDays,
    bg: 'bg-blue-500/15',
    text: 'text-blue-500',
    border: 'border-blue-500/30',
    dot: 'bg-blue-500',
    label: 'Due in 3 Days',
  },
  DUE_THIS_WEEK: {
    icon: CalendarDays,
    bg: 'bg-indigo-500/15',
    text: 'text-indigo-500',
    border: 'border-indigo-500/30',
    dot: 'bg-indigo-500',
    label: 'This Week',
  },
};

function getRelativeTime(date) {
  const now = new Date();
  const d = new Date(date);
  const diffMs = now - d;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

/* ── Single Notification Item ───────────────────────────────────── */
function NotificationItem({ notification, onRead, onDismiss }) {
  const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.DUE_THIS_WEEK;
  const Icon = config.icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 20, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -20, scale: 0.95 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`group relative p-3.5 rounded-xl border transition-all duration-200 cursor-pointer
        ${notification.read
          ? 'bg-card/50 border-border/50 opacity-70 hover:opacity-100'
          : `${config.bg} ${config.border} shadow-sm hover:shadow-md`
        }`}
      onClick={() => !notification.read && onRead(notification._id)}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`mt-0.5 w-9 h-9 rounded-lg flex items-center justify-center shrink-0
          ${notification.read ? 'bg-muted' : config.bg}`}>
          <Icon className={`w-4.5 h-4.5 ${notification.read ? 'text-muted-foreground' : config.text}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold uppercase tracking-wider
              ${notification.read ? 'text-muted-foreground' : config.text}`}>
              {config.label}
            </span>
            {!notification.read && (
              <span className={`w-2 h-2 rounded-full ${config.dot} animate-pulse`} />
            )}
          </div>
          <p className={`text-sm mt-1 leading-relaxed ${notification.read ? 'text-muted-foreground' : 'text-foreground'}`}>
            {notification.message}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {getRelativeTime(notification.createdAt)}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          {!notification.read && (
            <button
              onClick={(e) => { e.stopPropagation(); onRead(notification._id); }}
              className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-background/80 text-muted-foreground hover:text-foreground transition-colors"
              title="Mark as read"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onDismiss(notification._id); }}
            className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-colors"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* ── Main Notification Panel ────────────────────────────────────── */
export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  const buttonRef = useRef(null);
  const {
    notifications, unreadCount, loading,
    markAsRead, markAllAsRead, dismiss, clearAll,
  } = useNotifications();

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (
        panelRef.current && !panelRef.current.contains(e.target) &&
        buttonRef.current && !buttonRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  // Categorize notifications
  const urgentNotifs = notifications.filter(n => n.type === 'DUE_IN_1_DAY');
  const soonNotifs = notifications.filter(n => ['DUE_IN_2_DAYS', 'DUE_IN_3_DAYS'].includes(n.type));
  const weekNotifs = notifications.filter(n => n.type === 'DUE_THIS_WEEK');

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        ref={buttonRef}
        id="notification-bell"
        onClick={() => setOpen(prev => !prev)}
        className={`relative h-9 w-9 flex items-center justify-center rounded-full transition-all duration-200
          ${open
            ? 'bg-primary/20 text-primary'
            : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground'
          }`}
        title="Notifications"
      >
        <Bell className={`w-5 h-5 transition-transform duration-200 ${open ? 'scale-110' : ''}`} />

        {/* Unread badge */}
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center
                rounded-full bg-red-500 text-white text-[10px] font-bold px-1 shadow-lg
                ring-2 ring-card"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Dropdown Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute right-0 top-full mt-2 w-[400px] max-h-[520px] flex flex-col
              rounded-2xl border border-border bg-card shadow-xl z-50 overflow-hidden"
            style={{
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                  <Bell className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Notifications</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="h-8 px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium
                      text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                    title="Mark all as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Read all</span>
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    onClick={clearAll}
                    className="h-8 px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium
                      text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Clear all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 overscroll-contain
              scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
              {loading && notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                  <p className="text-sm mt-3">Loading notifications…</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-3">
                    <Bell className="w-7 h-7 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm font-medium">No notifications</p>
                  <p className="text-xs mt-1 text-center max-w-[240px]">
                    You're all caught up! Alerts will appear here when deadlines approach.
                  </p>
                </div>
              ) : (
                <>
                  {/* Due in 1 day — urgent */}
                  {urgentNotifs.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 px-1 mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-500">
                          Due Tomorrow
                        </span>
                        <div className="flex-1 h-px bg-orange-500/20" />
                      </div>
                      <div className="space-y-2">
                        {urgentNotifs.map(n => (
                          <NotificationItem
                            key={n._id}
                            notification={n}
                            onRead={markAsRead}
                            onDismiss={dismiss}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Due in 2–3 days */}
                  {soonNotifs.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 px-1 mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                          Coming Soon
                        </span>
                        <div className="flex-1 h-px bg-amber-500/20" />
                      </div>
                      <div className="space-y-2">
                        {soonNotifs.map(n => (
                          <NotificationItem
                            key={n._id}
                            notification={n}
                            onRead={markAsRead}
                            onDismiss={dismiss}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Due this week */}
                  {weekNotifs.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 px-1 mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">
                          This Week
                        </span>
                        <div className="flex-1 h-px bg-indigo-500/20" />
                      </div>
                      <div className="space-y-2">
                        {weekNotifs.map(n => (
                          <NotificationItem
                            key={n._id}
                            notification={n}
                            onRead={markAsRead}
                            onDismiss={dismiss}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
