import { io } from 'socket.io-client';
import { useNotificationStore } from '../store/notificationStore.js';
import toast from 'react-hot-toast';

let socket = null;
const eventHandlers = new Map();

export function initSocket(token) {
  if (socket?.connected) return socket;

  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });

  socket.on('connect_error', (err) => {
    console.error('Socket connection error:', err.message);
  });

  // Global notification handlers
  socket.on('friend_request', ({ fromUserId }) => {
    useNotificationStore.getState().addNotification({
      id: Date.now().toString(),
      type: 'FRIEND_REQUEST',
      content: 'You received a friend request',
      relatedId: fromUserId,
      read: false,
      createdAt: new Date().toISOString(),
    });
    toast('New friend request!', { icon: '👥' });
  });

  socket.on('friend_accepted', ({ byUserId }) => {
    toast.success('Friend request accepted!');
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
