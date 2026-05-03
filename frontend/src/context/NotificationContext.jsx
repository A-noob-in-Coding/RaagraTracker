import { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const NotificationContext = createContext(null);

const POLL_INTERVAL = 60_000; // poll every 60 seconds

/**
 * Request browser notification permission (Web Notifications API).
 * Returns true if granted.
 */
function requestBrowserPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
  return Notification.permission === 'granted';
}

/**
 * Send a browser desktop notification.
 */
function sendBrowserNotification(title, body, tag) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      tag, // prevents duplicate native popups for same notification
      icon: '/vite.svg',
      badge: '/vite.svg',
      silent: false,
    });
  } catch {
    // SW-only environments may throw
  }
}

/**
 * NotificationProvider
 * - Polls /api/notifications on a regular interval
 * - Tracks unread count for the bell badge
 * - Fires browser desktop notifications for urgent items
 * - Exposes actions: markAsRead, markAllAsRead, dismiss, clearAll
 * - Resets on logout and re-fetches on login
 */
export function NotificationProvider({ children }) {
  const { user } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  // Track which notifications we've already sent browser alerts for
  const sentBrowserAlertsRef = useRef(new Set());

  // Request permission on mount
  useEffect(() => {
    requestBrowserPermission();
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data } = await api.get('/notifications');
      const notifs = data.notifications ?? [];
      setNotifications(notifs);
      setUnreadCount(data.unreadCount ?? 0);

      // Fire browser notifications for tasks due within 1 day
      const urgentTypes = ['DUE_IN_1_DAY'];
      for (const n of notifs) {
        if (
          !n.read &&
          urgentTypes.includes(n.type) &&
          !sentBrowserAlertsRef.current.has(n._id)
        ) {
          sendBrowserNotification(n.title, n.message, n._id);
          sentBrowserAlertsRef.current.add(n._id);
        }
      }
    } catch {
      // Silently fail — notifications are non-critical
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Initial fetch + polling
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      sentBrowserAlertsRef.current.clear();
      return;
    }

    fetchNotifications();

    timerRef.current = setInterval(fetchNotifications, POLL_INTERVAL);
    return () => clearInterval(timerRef.current);
  }, [user, fetchNotifications]);

  const markAsRead = useCallback(async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n._id === id ? { ...n, read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* ignore */ }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch { /* ignore */ }
  }, []);

  const dismiss = useCallback(async (id) => {
    try {
      const notif = notifications.find(n => n._id === id);
      await api.delete(`/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n._id !== id));
      if (notif && !notif.read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch { /* ignore */ }
  }, [notifications]);

  const clearAll = useCallback(async () => {
    try {
      await api.delete('/notifications');
      setNotifications([]);
      setUnreadCount(0);
    } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => ({
    notifications,
    unreadCount,
    loading,
    refresh: fetchNotifications,
    markAsRead,
    markAllAsRead,
    dismiss,
    clearAll,
  }), [notifications, unreadCount, loading, fetchNotifications, markAsRead, markAllAsRead, dismiss, clearAll]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return ctx;
}

