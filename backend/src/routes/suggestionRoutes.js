import express from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { allowedHouseSlugs, positiveCategories, validBasePointValues } from '../domain/housePointRules.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { House } from '../models/House.js';
import { PointSuggestion } from '../models/PointSuggestion.js';
import { awardScaledHousePoints, publicPointSocketDto, voidPointEvent } from '../services/pointService.js';
import { assertObjectId } from '../utils/objectId.js';

export const suggestionRoutes = express.Router();

const publicSuggestionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many point suggestions. Please wait before submitting another.' }
});

const suggestionSchema = z.object({
  nomineeStudentName: z.string().trim().min(1, 'Student name is required.').max(80),
  houseId: z.string().min(1, 'Please select a house.'),
  basePoints: z.number().int().refine((value) => validBasePointValues.includes(value), 'Invalid base point value.'),
  category: z.enum(positiveCategories),
  explanation: z.string().trim().min(5).max(1000),
  nominationType: z.enum(['self', 'peer']),
  submitterName: z.string().max(120).optional().default('')
});

async function resolveHouse(value) {
  const query = mongoose.Types.ObjectId.isValid(value) ? { _id: value } : { name: value };
  const house = await House.findOne(query);
  if (!house || !allowedHouseSlugs.includes(house.slug)) return null;
  return house;
}

function suggestionDto(suggestion) {
  return {
    suggestionId: suggestion._id,
    nomineeStudentName: suggestion.nomineeStudentName,
    houseName: suggestion.house?.name,
    houseId: suggestion.house?._id || suggestion.house,
    basePoints: suggestion.basePoints,
    category: suggestion.category,
    explanation: suggestion.explanation,
    nominationType: suggestion.nominationType,
    submitterName: suggestion.submitterName,
    status: suggestion.status,
    rejectionReason: suggestion.rejectionReason,
    createdAt: suggestion.createdAt,
    reviewedAt: suggestion.reviewedAt
  };
}

suggestionRoutes.post('/', publicSuggestionLimiter, validate(suggestionSchema), async (req, res, next) => {
  try {
    const house = await resolveHouse(req.body.houseId);
    if (!house) return res.status(404).json({ message: 'House not found.' });

    const suggestion = await PointSuggestion.create({
      nomineeStudentName: req.body.nomineeStudentName,
      house: house._id,
      basePoints: req.body.basePoints,
      category: req.body.category,
      explanation: req.body.explanation,
      nominationType: req.body.nominationType,
      submitterName: req.body.submitterName
    });

    res.status(201).json({
      suggestion: {
        suggestionId: suggestion._id,
        status: suggestion.status,
        nomineeStudentName: suggestion.nomineeStudentName,
        houseName: house.name,
        basePoints: suggestion.basePoints
      }
    });
  } catch (error) {
    next(error);
  }
});

suggestionRoutes.get('/', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const status = req.query.status || 'pending';
    const suggestions = await PointSuggestion.find({ status }).populate('house', 'name slug').sort({ createdAt: 1 });
    res.json({ suggestions: suggestions.map(suggestionDto) });
  } catch (error) {
    next(error);
  }
});

suggestionRoutes.post(
  '/:id/approve',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      nomineeStudentName: z.string().min(2).optional(),
      houseId: z.string().min(1).optional(),
      basePoints: z.number().int().refine((value) => validBasePointValues.includes(value), 'Invalid base point value.').optional(),
      category: z.enum(positiveCategories).optional(),
      note: z.string().max(1000).optional()
    })
  ),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'suggestionId');
      if (req.body.houseId) assertObjectId(req.body.houseId, 'houseId');

      const suggestion = await PointSuggestion.findById(req.params.id);
      if (!suggestion) return res.status(404).json({ message: 'Suggestion not found.' });
      if (suggestion.status !== 'pending') return res.status(409).json({ message: 'Suggestion has already been reviewed.' });

      const houseId = req.body.houseId || suggestion.house;
      const result = await awardScaledHousePoints({
        houseId,
        studentName: req.body.nomineeStudentName || suggestion.nomineeStudentName,
        basePoints: req.body.basePoints || suggestion.basePoints,
        isNegative: false,
        category: req.body.category || suggestion.category,
        note: req.body.note || suggestion.explanation,
        awardedById: req.user._id,
        metadata: { suggestionId: suggestion._id }
      });

      const reviewedAt = new Date();
      const update = await PointSuggestion.updateOne(
        { _id: suggestion._id, status: 'pending' },
        {
          $set: {
            status: 'approved',
            reviewedBy: req.user._id,
            reviewedAt,
            pointEvent: result.event.eventId
          }
        }
      );

      if (!update.modifiedCount) {
        await voidPointEvent({
          eventId: result.event.eventId,
          voidedById: req.user._id,
          voidReason: 'Suggestion approval was superseded before it could be saved.'
        });
        return res.status(409).json({ message: 'Suggestion has already been reviewed.' });
      }

      const approvedSuggestion = await PointSuggestion.findById(suggestion._id).populate('house', 'name slug');
      const response = { suggestion: suggestionDto(approvedSuggestion), ...result };

      req.app.get('io').emit('points:changed', publicPointSocketDto(response));
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);

suggestionRoutes.post(
  '/:id/reject',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(z.object({ rejectionReason: z.string().trim().max(1000).optional().default('') })),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'suggestionId');
      const suggestion = await PointSuggestion.findById(req.params.id).populate('house', 'name slug');
      if (!suggestion) return res.status(404).json({ message: 'Suggestion not found.' });
      if (suggestion.status !== 'pending') return res.status(409).json({ message: 'Suggestion has already been reviewed.' });

      suggestion.status = 'rejected';
      suggestion.reviewedBy = req.user._id;
      suggestion.reviewedAt = new Date();
      suggestion.rejectionReason = req.body.rejectionReason;
      await suggestion.save();

      res.json({ suggestion: suggestionDto(suggestion) });
    } catch (error) {
      next(error);
    }
  }
);
