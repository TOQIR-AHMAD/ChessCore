import { io } from 'socket.io-client';
import { useNotificationStore } from '../store/notificationStore.js';
import { useConnectionStore } from '../store/connectionStore.js';
import toast from 'react-hot-toast';

let socket = null;

export function initSocket(token) {
  if (socket?.connected) return socket;

  // If we already have a socket but it's disconnected, dispose first so we
  // don't pile up listeners.
  if (socket) {
    try { socket.removeAllListeners(); socket.disconnect(); } catch {}
    socket = null;
  }

  useConnectionStore.getState().setStatus('connecting');

  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  socket.on('connect', () => {
    useConnectionStore.getState().setStatus('connected');
    console.log('Socket connected:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    // 'io server disconnect' = the server forcibly disconnected us — we have to manually reconnect.
    if (reason === 'io server disconnect') socket.connect();
    useConnectionStore.getState().setStatus('disconnected', reason);
  });

  socket.on('connect_error', (err) => {
    // After enough fails, mark 'failed' so UI can show "is the backend running?".
    const store = useConnectionStore.getState();
    const next = store.status === 'connecting' ? 'failed' : 'disconnected';
    store.setStatus(next, err?.message || 'Connection error');
    console.error('Socket connect_error:', err.message);
  });

  socket.on('reconnect_attempt', () => {
    useConnectionStore.getState().setStatus('connecting');
  });

  // ── Global notification handlers ──────────────────────────────
  socket.on('friend_request', ({ fromUserId }) => {
    useNotificationStore.getState().addNotification({
      id: Date.now().toString(),
      type: 'FRIEND_REQUEST',
      content: 'You received a friend request',
      relatedId: fromUserId,
      read: false,
      createdAt: new Date().toISOString(),
    });
    toast('New friend request');
  });

  socket.on('friend_accepted', () => {
    toast.success('Friend request accepted');
  });

  socket.on('new_message', (message) => {
    useNotificationStore.getState().addNotification({
      id: Date.now().toString(),
      type: 'MESSAGE',
      content: `New message from ${message.sender?.username}`,
      relatedId: message.senderId,
      read: false,
      createdAt: new Date().toISOString(),
    });
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    try { socket.disconnect(); } catch {}
    socket = null;
    useConnectionStore.getState().reset();
  }
}

export function onSocketEvent(event, handler) {
  if (!socket) return;
  socket.on(event, handler);
  return () => socket?.off(event, handler);
}

export function emitSocketEvent(event, data) {
  if (!socket?.connected) {
    console.warn('Socket not connected, cannot emit:', event);
    return false;
  }
  socket.emit(event, data);
  return true;
}
