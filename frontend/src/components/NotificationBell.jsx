import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotificationStore } from '../store/notificationStore.js';

const NOTIFICATION_ICONS = {
  FRIEND_REQUEST: '👥',
  FRIEND_ACCEPTED: '✅',
  GAME_INVITE: '♟️',
  GAME_STARTED: '🎮',
  TOURNAMENT_STARTING: '🏆',
  MESSAGE: '💬',
  ACHIEVEMENT: '🥇',
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markAllRead } = useNotificationStore();

  const handleOpen = () => {
    setOpen(!open);
    if (!open && unreadCount > 0) markAllRead();
  };

  return (
    <div className="relative">
      <button onClick={handleOpen} className="relative btn-ghost p-2 rounded-lg">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-gold text-charcoal text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 card shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-charcoal-700 flex items-center justify-between">
              <h3 className="font-semibold text-sm">Notifications</h3>
              <button onClick={markAllRead} className="text-xs text-gold hover:text-gold-400 transition-colors">
                Mark all read
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-charcoal-700">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted text-sm">
                  No notifications yet
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`px-4 py-3 hover:bg-charcoal-700 transition-colors ${!notif.read ? 'bg-gold/5' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-lg mt-0.5">{NOTIFICATION_ICONS[notif.type] || '🔔'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{notif.content}</p>
                        <p className="text-xs text-muted mt-0.5">
                          {new Date(notif.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      {!notif.read && (
                        <div className="w-2 h-2 bg-gold rounded-full mt-1 shrink-0" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
