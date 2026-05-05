import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { House } from '../models/House.js';
import { PointEvent } from '../models/PointEvent.js';
import { houseScalingTable } from '../domain/housePointRules.js';
import { publicHouseLeaderboardDto } from '../services/pointService.js';
import { requireObjectIdParam } from '../utils/objectId.js';

export const houseRoutes = express.Router();

houseRoutes.get('/', async (req, res, next) => {
  try {
    const houses = await House.find().sort({ totalPoints: -1, name: 1 });
    const displayHouses = houses.filter((house) => houseScalingTable[house.slug]);
    res.json({ houses: displayHouses.map((house, index) => publicHouseLeaderboardDto(house, index + 1)) });
  } catch (error) {
    next(error);
  }
});

houseRoutes.get('/staff/list', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const houses = await House.find({ slug: { $in: Object.keys(houseScalingTable) } }).sort({ totalPoints: -1, name: 1 });
    res.json({
      houses: houses.map((house) => ({
        id: house._id,
        name: house.name,
        slug: house.slug,
        crestIcon: house.crestIcon,
        colorScheme: house.colorScheme,
        totalPoints: house.totalPoints
      }))
    });
  } catch (error) {
    next(error);
  }
});

houseRoutes.get('/:id/trends', requireAuth, requireRole('teacher', 'admin'), requireObjectIdParam('id'), async (req, res, next) => {
  try {
    const house = await House.findById(req.params.id);
    if (!house) return res.status(404).json({ message: 'House not found.' });

    const events = await PointEvent.find({ house: req.params.id }).sort({ createdAt: 1 }).limit(100);
    const periodDelta = events.reduce((total, event) => total + event.amount, 0);
    let runningTotal = house.totalPoints - periodDelta;
    const trend = events.map((event) => {
      runningTotal += event.amount;
      return {
        label: event.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        date: event.createdAt,
        total: runningTotal,
        amount: event.amount,
        category: event.category
      };
    });
    res.json({ trend });
  } catch (error) {
    next(error);
  }
});

houseRoutes.post(
  '/',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      name: z.string().min(2),
      slug: z.string().min(2),
      motto: z.string().optional(),
      crestIcon: z.string().optional(),
      membersCount: z.number().int().min(0).default(0),
      colorScheme: z.object({
        primary: z.string(),
        secondary: z.string(),
        accent: z.string()
      })
    })
  ),
  async (req, res, next) => {
    try {
      const house = await House.create(req.body);
      res.status(201).json({ house });
    } catch (error) {
      next(error);
    }
  }
);
