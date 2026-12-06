import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { NotificationRecord } from '../types';
import { LoadingSpinner, StatusBadge } from '../components/ui/Common';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canBroadcast =
    user?.roleName === 'ADMIN' ||
    user?.roleName === 'REGISTRAR' ||
    user?.roleName === 'FINANCE';

  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    type: 'ANNOUNCEMENT',
    targetRole: 'ALL'
  });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        items: NotificationRecord[];
        unreadCount: number;
      }>('/notifications');
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    showToast('All notifications marked as read', 'success');
    loadNotifications();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ recipientCount: number }>(
        '/notifications/broadcast',
        broadcastForm
      );
      showToast(
        `Announcement sent to ${res.recipientCount} recipient(s)`,
        'success'
      );
      setBroadcastForm({
        title: '',
        message: '',
        type: 'ANNOUNCEMENT',
        targetRole: 'ALL'
      });
      loadNotifications();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Broadcast failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Notifications & University Announcements
          </h2>
          <p className="text-sm text-slate-500">
            {unreadCount} unread notification(s)
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {canBroadcast && (
          <form onSubmit={handleBroadcast} className="card space-y-3 p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <Send className="h-4 w-4 text-indigo-600" /> Broadcast Announcement
            </h3>
            <div>
              <label className="label">Target Audience</label>
              <select
                className="input"
                value={broadcastForm.targetRole}
                onChange={(e) =>
                  setBroadcastForm({ ...broadcastForm, targetRole: e.target.value })
                }
              >
                <option value="ALL">All Active Users</option>
                <option value="STUDENT">All Students</option>
                <option value="LECTURER">All Lecturers</option>
                <option value="REGISTRAR">Registrars</option>
                <option value="FINANCE">Finance Officers</option>
              </select>
            </div>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={broadcastForm.type}
                onChange={(e) =>
                  setBroadcastForm({ ...broadcastForm, type: e.target.value })
                }
              >
                <option value="ANNOUNCEMENT">University Announcement</option>
                <option value="DEADLINE">Registration Deadline Reminder</option>
                <option value="FINANCE">Fee Payment Notice</option>
              </select>
            </div>
            <div>
              <label className="label">Title</label>
              <input
                required
                className="input"
                value={broadcastForm.title}
                onChange={(e) =>
                  setBroadcastForm({ ...broadcastForm, title: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Message</label>
              <textarea
                required
                rows={4}
                className="input"
                value={broadcastForm.message}
                onChange={(e) =>
                  setBroadcastForm({ ...broadcastForm, message: e.target.value })
                }
              />
            </div>
            <button className="btn-primary w-full">Send Broadcast</button>
          </form>
        )}

        <div
          className={`card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800 ${
            canBroadcast ? 'lg:col-span-2' : 'lg:col-span-3'
          }`}
        >
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <Bell className="mx-auto mb-2 h-6 w-6 opacity-40" />
              Your notification inbox is empty.
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n._id}
                className={`flex items-start justify-between gap-4 p-4 ${
                  !n.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={n.type} />
                    <span className="font-semibold text-sm">{n.title}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {n.message}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    onClick={async () => {
                      await api.patch(`/notifications/${n._id}/read`);
                      loadNotifications();
                    }}
                    className="btn-secondary shrink-0 px-2.5 py-1 text-xs"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
