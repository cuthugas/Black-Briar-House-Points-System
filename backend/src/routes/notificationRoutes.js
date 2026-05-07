import express from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';
import { assertObjectId } from '../utils/objectId.js';

export const notificationRoutes = express.Router();

notificationRoutes.get('/', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const notifications = await Notification.find(allowedNotificationQuery(req.user))
      .populate('house', 'name slug')
      .populate('user', 'name role')
      .sort({ createdAt: -1 })
      .limit(25);
    res.json({ notifications: notifications.map(notificationDto) });
  } catch (error) {
    next(error);
  }
});

notificationRoutes.patch('/:id/read', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'notificationId');
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...allowedNotificationQuery(req.user) },
      { readAt: new Date() },
      { new: true }
    )
      .populate('house', 'name slug')
      .populate('user', 'name role');

    if (!notification) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification: notificationDto(notification) });
  } catch (error) {
    next(error);
  }
});

function allowedNotificationQuery(user) {
  const clauses = [{ user: user._id }, { user: { $exists: false }, house: { $exists: false } }];
  if (user.house?._id) clauses.push({ house: user.house._id });
  if (user.role === 'admin') clauses.push({ type: 'house_milestone' });
  return { $or: clauses };
}

function notificationDto(notification) {
  return {
    notificationId: notification._id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    houseName: notification.house?.name || null,
    userName: notification.user?.name || null,
    readAt: notification.readAt,
    createdAt: notification.createdAt
  };
}
