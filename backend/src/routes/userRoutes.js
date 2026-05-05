import express from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { privateUserListDto, publicStudentDto } from '../utils/userDtos.js';

export const userRoutes = express.Router();

userRoutes.get('/', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const query = req.query.role ? { role: req.query.role } : {};
    const users = await User.find(query)
      .select('-passwordHash')
      .populate('house')
      .sort({ individualPoints: -1, name: 1 });
    res.json({ users: users.map(privateUserListDto) });
  } catch (error) {
    next(error);
  }
});

userRoutes.get('/leaderboard', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const students = await User.find({ role: 'student' })
      .select('name house individualPoints readingPages earnedTiers')
      .populate('house')
      .sort({ individualPoints: -1, readingPages: -1 })
      .limit(25);
    res.json({ students: students.map(publicStudentDto) });
  } catch (error) {
    next(error);
  }
});
