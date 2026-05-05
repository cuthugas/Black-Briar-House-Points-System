import express from 'express';
import { z } from 'zod';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { User } from '../models/User.js';

export const authRoutes = express.Router();

authRoutes.post(
  '/login',
  validate(
    z.object({
      email: z.string().email(),
      password: z.string().min(6)
    })
  ),
  async (req, res, next) => {
    try {
      const email = req.body.email.trim().toLowerCase();
      const user = await User.findOne({ email }).populate('house');
      if (!user || !(await user.comparePassword(req.body.password))) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }
      if (!['teacher', 'admin'].includes(user.role)) {
        return res.status(403).json({ message: 'Staff access only.' });
      }
      res.json({ token: signToken(user), user: sanitizeUser(user) });
    } catch (error) {
      next(error);
    }
  }
);

authRoutes.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    house: user.house,
    individualPoints: user.individualPoints,
    readingPages: user.readingPages,
    earnedTiers: user.earnedTiers,
    rewards: user.rewards
  };
}
