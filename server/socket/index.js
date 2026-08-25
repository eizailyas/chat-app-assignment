import jwt from 'jsonwebtoken';
import cookie from 'cookie';
import User from '../models/User.js';
import Message from '../models/Message.js';

const onlineSockets = new Map(); // userId -> Set(socketId)
const activeChats = new Map();   // socketId -> otherUserId
const unreadCounts = new Map();  // `${receiverId}:${senderId}` -> count

function getOnlineUserIds() {
  return [...onlineSockets.keys()];
}

function onlineCount() {
  return onlineSockets.size;
}

function addSocket(userId, socketId) {
  const set = onlineSockets.get(userId) || new Set();
  set.add(socketId);
  onlineSockets.set(userId, set);
}

function removeSocket(userId, socketId) {
  const set = onlineSockets.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) onlineSockets.delete(userId);
}

function socketsFor(userId) {
  return [...(onlineSockets.get(userId) || [])];
}

async function emitUnreadFor(socket, userId) {
  const rows = await Message.aggregate([
    {
      $match: {
        receiver: userId,
        read: false
      }
    },
    { $group: { _id: '$sender', count: { $sum: 1 } } }
  ]);
  socket.emit('chat:unread', rows.map((r) => ({
    userId: r._id.toString(),
    count: r.count
  })));
}

export function setupSocket(io) {
  io.use((socket, next) => {
    try {
      const rawCookie = socket.handshake.headers.cookie || '';
      const cookies = cookie.parse(rawCookie);
      if (!cookies.token) return next(new Error('Unauthorized'));
      const payload = jwt.verify(cookies.token, process.env.JWT_SECRET);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const user = await User.findById(socket.userId).select('name email');
    if (!user) return socket.disconnect(true);

    addSocket(socket.userId.toString(), socket.id);

    io.emit('online:count', onlineCount());
    io.emit('online:users', getOnlineUserIds());

    socket.on('chat:history', async (otherUserId) => {
      try {
        if (!otherUserId) return;
        const messages = await Message.find({
          $or: [
            { sender: socket.userId, receiver: otherUserId },
            { sender: otherUserId, receiver: socket.userId }
          ]
        }).sort({ createdAt: 1 }).lean();

        socket.emit('chat:history', messages);
      } catch {
        socket.emit('chat:history', []);
      }
    });

    socket.on('chat:unread', async () => {
      try {
        await emitUnreadFor(socket, socket.userId);
      } catch {
        socket.emit('chat:unread', []);
      }
    });

    socket.on('chat:read', async (otherUserId) => {
      if (!otherUserId) return;
      activeChats.set(socket.id, otherUserId.toString());

      await Message.updateMany(
        { sender: otherUserId, receiver: socket.userId, read: false },
        { $set: { read: true } }
      );

      for (const sid of socketsFor(socket.userId.toString())) {
        io.to(sid).emit('chat:unread:update', {
          userId: otherUserId.toString(),
          count: 0
        });
      }
    });

    socket.on('chat:send', async ({ to, text }) => {
      try {
        const cleanText = String(text || '').trim();
        if (!to || !cleanText || cleanText.length > 2000) return;

        const receiver = await User.findById(to).select('_id');
        if (!receiver) return;

        const message = await Message.create({
          sender: socket.userId,
          receiver: to,
          text: cleanText,
          read: socketsFor(to.toString()).some(
            (sid) => activeChats.get(sid) === socket.userId.toString()
          )
        });

        const saved = message.toObject();
        const payload = {
          ...saved,
          from: socket.userId.toString(),
          to: to.toString()
        };

        for (const sid of socketsFor(socket.userId.toString())) {
          io.to(sid).emit('chat:message', payload);
        }
        for (const sid of socketsFor(to.toString())) {
          io.to(sid).emit('chat:message', payload);
        }

        const receiverHasChatOpen = message.read;
        if (!receiverHasChatOpen) {
          const key = `${to.toString()}:${socket.userId.toString()}`;
          const count = (unreadCounts.get(key) || 0) + 1;
          unreadCounts.set(key, count);

          for (const sid of socketsFor(to.toString())) {
            io.to(sid).emit('chat:unread:update', {
              userId: socket.userId.toString(),
              count
            });
          }
        }
      } catch {
        // Keep socket alive if a single message fails.
      }
    });

    socket.on('chat:typing', ({ to, isTyping }) => {
      if (!to) return;
      for (const sid of socketsFor(to.toString())) {
        io.to(sid).emit('chat:typing', {
          from: socket.userId.toString(),
          isTyping: Boolean(isTyping)
        });
      }
    });

    socket.on('disconnect', () => {
      activeChats.delete(socket.id);
      removeSocket(socket.userId.toString(), socket.id);
      io.emit('online:count', onlineCount());
      io.emit('online:users', getOnlineUserIds());
    });

    await emitUnreadFor(socket, socket.userId);
  });
}
