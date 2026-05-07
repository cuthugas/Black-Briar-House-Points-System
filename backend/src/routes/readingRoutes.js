import express from 'express';
import { z } from 'zod';
import { readingTiers } from '../domain/readingRules.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { logReading } from '../services/readingService.js';
import { isObjectId } from '../utils/objectId.js';

export const readingRoutes = express.Router();

readingRoutes.get('/tiers', (req, res) => {
  res.json({
    tiers: readingTiers,
    redemptionRules: [
      'Tier 1-3 items: max 2 per week, 1 per day',
      'Tier 4-5 items: max 1 per week',
      'Tier 6 items: max 1 per 2 weeks',
      'Tier 7 items: once per quarter as listed',
      'Tier 8 items: assessment checkpoints only'
    ]
  });
});

readingRoutes.post(
  '/log',
  requireAuth,
  validate(
    z.object({
      studentId: z.string().optional(),
      pages: z.number().int().min(0).max(2000).default(0),
      audiobookMinutes: z.number().int().min(0).max(2000).default(0),
      notes: z.string().max(500).optional().default('')
    })
  ),
  async (req, res, next) => {
    try {
      const studentId = req.user.role === 'student' ? req.user._id : req.body.studentId;
      if (!studentId) return res.status(400).json({ message: 'A studentId is required.' });
      if (!isObjectId(studentId)) return res.status(400).json({ message: 'Invalid studentId.' });
      const result = await logReading({ ...req.body, studentId });
      req.app.get('io').emit('reading:changed', result);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
);

readingRoutes.post(
  '/exchange',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      studentId: z.string().min(1),
      pages: z.number().int().min(25).max(200),
      weekKey: z.string().regex(/^\d{4}-W\d{2}$/).optional()
    })
  ),
  async (req, res, next) => {
    res.status(501).json({ message: 'Reading exchange endpoints are not active in the current house ledger.' });
  }
);

readingRoutes.post(
  '/exchange/finalize',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      houseId: z.string().min(1),
      weekKey: z.string().regex(/^\d{4}-W\d{2}$/).optional()
    })
  ),
  async (req, res, next) => {
    res.status(501).json({ message: 'Reading exchange endpoints are not active in the current house ledger.' });
  }
);
