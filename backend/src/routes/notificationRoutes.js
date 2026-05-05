import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';

export const notificationRoutes = express.Router();

notificationRoutes.get('/', requireAuth, async (req, res, next) => {
  try {
    const notifications = await Notification.find({
      $or: [{ user: req.user._id }, { house: req.user.house?._id }, { user: { $exists: false } }]
    })
      .populate('house user')
      .sort({ createdAt: -1 })
      .limit(25);
    res.json({ notifications });
  } catch (error) {
    next(error);
  }
});

notificationRoutes.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const notification = await Notification.findByIdAndUpdate(req.params.id, { readAt: new Date() }, { new: true });
    res.json({ notification });
  } catch (error) {
    next(error);
  }
});
