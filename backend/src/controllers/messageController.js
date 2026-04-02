import prisma from '../utils/prisma.js';

export const getConversation = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: req.userId, receiverId: userId },
          { senderId: userId, receiverId: req.userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        sender: { select: { id: true, username: true, avatar: true } },
      },
    });

    // Mark as read
    await prisma.message.updateMany({
      where: { senderId: userId, receiverId: req.userId, read: false },
      data: { read: true },
    });

    res.json(messages.reverse());
  } catch (err) { next(err); }
};

export const sendMessage = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { content } = req.body;

    if (!content?.trim()) return res.status(400).json({ error: 'Message content required' });

    const message = await prisma.message.create({
      data: { senderId: req.userId, receiverId: userId, content: content.trim() },
      include: { sender: { select: { id: true, username: true, avatar: true } } },
    });

    req.io.to(`user:${userId}`).emit('new_message', message);

    res.status(201).json(message);
  } catch (err) { next(err); }
};

export const markAsRead = async (req, res, next) => {
  try {
    const { userId } = req.params;
    await prisma.message.updateMany({
      where: { senderId: userId, receiverId: req.userId, read: false },
      data: { read: true },
    });
    res.json({ message: 'Marked as read' });
  } catch (err) { next(err); }
};

export const getConversationList = async (req, res, next) => {
  try {
    // Get latest message per conversation
    const messages = await prisma.message.findMany({
      where: { OR: [{ senderId: req.userId }, { receiverId: req.userId }] },
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: { id: true, username: true, avatar: true } },
        receiver: { select: { id: true, username: true, avatar: true } },
      },
    });

    const conversations = {};
    for (const msg of messages) {
      const otherId = msg.senderId === req.userId ? msg.receiverId : msg.senderId;
      if (!conversations[otherId]) {
        const other = msg.senderId === req.userId ? msg.receiver : msg.sender;
        conversations[otherId] = {
          user: other,
          lastMessage: msg,
          unreadCount: 0,
        };
      }
      if (!msg.read && msg.receiverId === req.userId) {
        conversations[otherId].unreadCount++;
      }
    }

    res.json(Object.values(conversations));
  } catch (err) { next(err); }
};
