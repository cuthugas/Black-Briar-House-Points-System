import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { calculatePooledReadingExchangePoints, getCurrentWeekKey, getReadingExchangeBasePoints, readingTiers } from '../domain/readingRules.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ReadingExchange } from '../models/ReadingExchange.js';
import { User } from '../models/User.js';
import { logReading } from '../services/readingService.js';
import { awardPoints } from '../services/pointService.js';
import { assertObjectId, isObjectId } from '../utils/objectId.js';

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
    try {
      assertObjectId(req.body.studentId, 'studentId');
      const weekKey = req.body.weekKey || getCurrentWeekKey();
      const session = await mongoose.startSession();
      let response;

      try {
        await session.withTransaction(async () => {
          const student = await User.findById(req.body.studentId).populate('house').session(session);
          if (!student?.house) {
            const error = new Error('Student or house not found.');
            error.statusCode = 404;
            throw error;
          }
          if (student.readingPages < req.body.pages) {
            const error = new Error('Student does not have enough pages.');
            error.statusCode = 400;
            throw error;
          }

          const baseHousePoints = getReadingExchangeBasePoints(req.body.pages);
          const [exchange] = await ReadingExchange.create(
            [
              {
                student: student._id,
                house: student.house._id,
                submittedBy: req.user._id,
                weekKey,
                pages: req.body.pages,
                baseHousePoints
              }
            ],
            { session }
          );

          student.readingPages -= req.body.pages;
          await student.save({ session });

          response = {
            exchange: {
              id: exchange._id,
              studentName: student.name,
              houseName: student.house.name,
              weekKey,
              pages: exchange.pages,
              baseHousePoints: exchange.baseHousePoints,
              status: exchange.status
            }
          };
        });
      } finally {
        await session.endSession();
      }

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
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
    try {
      assertObjectId(req.body.houseId, 'houseId');
      const weekKey = req.body.weekKey || getCurrentWeekKey();
      const session = await mongoose.startSession();
      let response;

      try {
        await session.withTransaction(async () => {
          const exchanges = await ReadingExchange.find({ house: req.body.houseId, weekKey, status: 'submitted' }).populate('house').session(session);
          if (!exchanges.length) {
            const error = new Error('No submitted reading exchanges found for this house and week.');
            error.statusCode = 404;
            throw error;
          }

          const house = exchanges[0].house;
          const baseHousePoints = exchanges.reduce((total, exchange) => total + exchange.baseHousePoints, 0);
          const scaledHousePoints = calculatePooledReadingExchangePoints(baseHousePoints, house.membersCount);

          const result = await awardPoints({
            houseId: house._id,
            awardedById: req.user._id,
            amount: scaledHousePoints,
            reason: `Weekly reading exchange: ${weekKey}`,
            category: 'reading',
            metadata: {
              weekKey,
              exchangeIds: exchanges.map((exchange) => exchange._id),
              baseHousePoints,
              membersCount: house.membersCount
            },
            session
          });

          await ReadingExchange.updateMany(
            { _id: { $in: exchanges.map((exchange) => exchange._id) } },
            { status: 'finalized', finalizedBy: req.user._id, finalizedAt: new Date(), pointEvent: result.event.eventId },
            { session }
          );

          response = {
            ...result,
            weekKey,
            baseHousePoints,
            scaledHousePoints,
            finalizedSubmissions: exchanges.length
          };
        });
      } finally {
        await session.endSession();
      }

      // TODO: move point notifications into authenticated socket rooms before private classroom views expand.
      req.app.get('io').emit('points:changed', response.event);
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);
