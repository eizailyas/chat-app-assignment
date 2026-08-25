import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select('name email')
      .sort({ name: 1 })
      .lean();

    const userIds = users.map((u) => u._id);
    const latest = await Message.aggregate([
      {
        $match: {
          $and: [
          {
            $or: [
              { sender: new mongoose.Types.ObjectId(req.user._id) },
              { receiver: new mongoose.Types.ObjectId(req.user._id) }
            ]
          },
          {
            $or: [
              { sender: { $in: userIds } },
              { receiver: { $in: userIds } }
            ]
          }
        ]
        }
      },
      { $sort: { createdAt: -1 } },
      {
        $project: {
          sender: 1,
          receiver: 1,
          text: 1,
          createdAt: 1
        }
      }
    ]);

    const latestMap = {};
    for (const msg of latest) {
      const otherId = msg.sender.toString() === req.user._id.toString()
        ? msg.receiver.toString()
        : msg.sender.toString();
      if (!latestMap[otherId]) latestMap[otherId] = msg;
    }

    const result = users.map((u) => ({
      ...u,
      lastMessageText: latestMap[u._id.toString()]?.text || '',
      lastMessageAt: latestMap[u._id.toString()]?.createdAt || null
    }));

    res.json({ users: result });
  } catch (err) {
    res.status(500).json({ message: 'Could not load users.' });
  }
});

export default router;
