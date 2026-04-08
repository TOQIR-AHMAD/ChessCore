import { io } from 'socket.io-client';
import { useNotificationStore } from '../store/notificationStore.js';
import toast from 'react-hot-toast';

let socket = null;

function attachGlobalHandlers(target) {
  if (!target || target.__globalHandlersAttached) return;

  target.on('connect', () => {
    console.log('Socket connected:', target.id);
  });

  target.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });

  target.on('connect_error', (err) => {
    console.error('Socket connection error:', err.message);
  });

  target.on('friend_request', ({ fromUserId }) => {
    useNotificationStore.getState().addNotification({
      id: Date.now().toString(),
      type: 'FRIEND_REQUEST',
      content: 'You received a friend request',
      relatedId: fromUserId,
      read: false,
      createdAt: new Date().toISOString(),
    });
    toast('New friend request!');
  });

  target.on('friend_accepted', () => {
    toast.success('Friend request accepted!');
  });

  target.on('new_message', (message) => {
    useNotificationStore.getState().addNotification({
      id: Date.now().toString(),
      type: 'MESSAGE',
      content: `New message from ${message.sender?.username}`,
      relatedId: message.senderId,
      read: false,
      createdAt: new Date().toISOString(),
    });
  });

  target.__globalHandlersAttached = true;
}

export function initSocket(token) {
  if (!token) return null;

  if (!socket) {
    const socketUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
    socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      autoConnect: false,
    });
    attachGlobalHandlers(socket);
  }

  socket.auth = { token };

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function ensureSocketConnected(token) {
  const target = initSocket(token);
  if (!target) return null;
  if (!target.connected && !target.active) {
    target.connect();
  }
  return target;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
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
    return;
  }
  socket.emit(event, data);
}
