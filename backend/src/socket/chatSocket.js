export function setupChatSocket(io, socket) {
  socket.on('join_room', ({ roomId }) => {
    socket.join(`chat:${roomId}`);
  });

  socket.on('leave_room', ({ roomId }) => {
    socket.leave(`chat:${roomId}`);
  });

  socket.on('send_message', ({ roomId, content }) => {
    if (!content?.trim()) return;
    const message = {
      id: `${Date.now()}-${socket.userId}`,
      senderId: socket.userId,
      sender: socket.user,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    io.to(`chat:${roomId}`).emit('receive_message', message);
  });

  socket.on('typing_start', ({ roomId }) => {
    socket.to(`chat:${roomId}`).emit('typing_indicator', {
      userId: socket.userId,
      username: socket.user.username,
      typing: true,
    });
  });

  socket.on('typing_stop', ({ roomId }) => {
    socket.to(`chat:${roomId}`).emit('typing_indicator', {
      userId: socket.userId,
      username: socket.user.username,
      typing: false,
    });
  });
}
