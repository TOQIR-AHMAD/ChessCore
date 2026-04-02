import prisma from '../utils/prisma.js';

export const getFriends = async (req, res, next) => {
  try {
    const friendships = await prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: req.userId }, { addresseeId: req.userId }],
      },
      include: {
        requester: { select: { id: true, username: true, avatar: true, rating: true, country: true } },
        addressee: { select: { id: true, username: true, avatar: true, rating: true, country: true } },
      },
    });

    const friends = friendships.map(f => ({
      friendshipId: f.id,
      friend: f.requesterId === req.userId ? f.addressee : f.requester,
    }));

    res.json(friends);
  } catch (err) { next(err); }
};

export const sendRequest = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (userId === req.userId) return res.status(400).json({ error: 'Cannot friend yourself' });

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: req.userId, addresseeId: userId },
          { requesterId: userId, addresseeId: req.userId },
        ],
      },
    });
    if (existing) return res.status(409).json({ error: 'Friend request already exists' });

    const friendship = await prisma.friendship.create({
      data: { requesterId: req.userId, addresseeId: userId },
    });

    await prisma.notification.create({
      data: {
        userId,
        type: 'FRIEND_REQUEST',
        content: 'You have a new friend request',
        relatedId: req.userId,
      },
    });

    req.io.to(`user:${userId}`).emit('friend_request', { fromUserId: req.userId });

    res.status(201).json(friendship);
  } catch (err) { next(err); }
};

export const acceptRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const friendship = await prisma.friendship.findUnique({ where: { id } });
    if (!friendship || friendship.addresseeId !== req.userId) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    const updated = await prisma.friendship.update({
      where: { id },
      data: { status: 'ACCEPTED' },
    });

    await prisma.notification.create({
      data: {
        userId: friendship.requesterId,
        type: 'FRIEND_ACCEPTED',
        content: 'Your friend request was accepted',
        relatedId: req.userId,
      },
    });

    req.io.to(`user:${friendship.requesterId}`).emit('friend_accepted', { byUserId: req.userId });

    res.json(updated);
  } catch (err) { next(err); }
};

export const rejectRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const friendship = await prisma.friendship.findUnique({ where: { id } });
    if (!friendship) return res.status(404).json({ error: 'Request not found' });

    if (friendship.requesterId !== req.userId && friendship.addresseeId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await prisma.friendship.delete({ where: { id } });
    res.json({ message: 'Request removed' });
  } catch (err) { next(err); }
};

export const removeFriend = async (req, res, next) => {
  try {
    const { userId } = req.params;
    await prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: req.userId, addresseeId: userId },
          { requesterId: userId, addresseeId: req.userId },
        ],
        status: 'ACCEPTED',
      },
    });
    res.json({ message: 'Friend removed' });
  } catch (err) { next(err); }
};

export const getPendingRequests = async (req, res, next) => {
  try {
    const requests = await prisma.friendship.findMany({
      where: { addresseeId: req.userId, status: 'PENDING' },
      include: {
        requester: { select: { id: true, username: true, avatar: true, rating: true } },
      },
    });
    res.json(requests);
  } catch (err) { next(err); }
};
