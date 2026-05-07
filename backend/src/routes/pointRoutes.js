import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { House } from '../models/House.js';
import { PointEvent } from '../models/PointEvent.js';
import { PointSuggestion } from '../models/PointSuggestion.js';
import { negativeCategories, positiveCategories, validBasePointValues } from '../domain/housePointRules.js';
import { awardScaledHousePoints, publicPointSocketDto, recalculateHouseTotals, staffPointEventDto, voidPointEvent } from '../services/pointService.js';

export const pointRoutes = express.Router();

pointRoutes.get('/events', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const events = await PointEvent.find()
      .populate('house', 'name totalPoints')
      .populate('awardedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(Number(req.query.limit) || 50);
    res.json({ events: events.map((event) => staffPointEventDto({ event })) });
  } catch (error) {
    next(error);
  }
});

pointRoutes.get('/audit', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const events = await PointEvent.find()
      .populate('house', 'name totalPoints')
      .populate('awardedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(Number(req.query.limit) || 100);
    res.json({ events: events.map((event) => staffPointEventDto({ event })) });
  } catch (error) {
    next(error);
  }
});

pointRoutes.get('/export/:type', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const type = req.params.type;
    let rows;
    let filename;

    if (type === 'events') {
      const events = await PointEvent.find().populate('house', 'name').populate('awardedBy', 'name email').sort({ createdAt: -1 });
      rows = events.map((event) => ({
        createdAt: event.createdAt?.toISOString(),
        house: event.house?.name,
        studentName: event.studentName,
        basePoints: event.basePoints,
        awardedPoints: event.awardedPoints ?? event.amount,
        eventType: event.eventType,
        category: event.category,
        note: event.note || event.reason,
        status: event.status,
        awardedBy: event.awardedBy?.email,
        voidedAt: event.voidedAt?.toISOString(),
        voidReason: event.voidReason
      }));
      filename = 'point-events.csv';
    } else if (type === 'suggestions') {
      const suggestions = await PointSuggestion.find().populate('house', 'name').sort({ createdAt: -1 });
      rows = suggestions.map((suggestion) => ({
        createdAt: suggestion.createdAt?.toISOString(),
        nomineeStudentName: suggestion.nomineeStudentName,
        house: suggestion.house?.name,
        basePoints: suggestion.basePoints,
        category: suggestion.category,
        explanation: suggestion.explanation,
        nominationType: suggestion.nominationType,
        submitterName: suggestion.submitterName,
        status: suggestion.status,
        reviewedAt: suggestion.reviewedAt?.toISOString(),
        rejectionReason: suggestion.rejectionReason
      }));
      filename = 'suggestions.csv';
    } else if (type === 'houses') {
      const houses = await House.find().sort({ name: 1 });
      rows = houses.map((house) => ({
        name: house.name,
        slug: house.slug,
        totalPoints: house.totalPoints,
        membersCount: house.membersCount,
        updatedAt: house.updatedAt?.toISOString()
      }));
      filename = 'house-totals.csv';
    } else {
      return res.status(404).json({ message: 'Export not found.' });
    }

    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.header('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(toCsv(rows));
  } catch (error) {
    next(error);
  }
});

pointRoutes.post('/recalculate-house-totals', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const houses = await recalculateHouseTotals();
    res.json({ houses });
  } catch (error) {
    next(error);
  }
});

pointRoutes.post(
  '/events',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      houseId: z.string().min(1),
      studentName: z.string().trim().min(1, 'Student name is required.').max(80),
      basePoints: z.number().int().refine((value) => validBasePointValues.includes(value), 'Invalid base point value.'),
      isNegative: z.boolean().default(false),
      category: z.union([z.enum(positiveCategories), z.enum(negativeCategories)]),
      note: z.string().max(1000).optional().default('')
    })
  ),
  async (req, res, next) => {
    try {
      const result = await awardScaledHousePoints({
        houseId: req.body.houseId,
        studentName: req.body.studentName,
        basePoints: req.body.basePoints,
        isNegative: req.body.isNegative,
        category: req.body.category,
        note: req.body.note,
        awardedById: req.user._id
      });
      req.app.get('io').emit('points:changed', publicPointSocketDto(result));
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
);

pointRoutes.post(
  '/events/:id/void',
  requireAuth,
  requireRole('teacher', 'admin'),
  validate(z.object({ voidReason: z.string().trim().max(1000).optional().default('') })),
  async (req, res, next) => {
    try {
      const result = await voidPointEvent({
        eventId: req.params.id,
        voidedById: req.user._id,
        voidReason: req.body.voidReason
      });
      req.app.get('io').emit('points:changed', publicPointSocketDto(result));
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((header) => csvCell(row[header])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function csvCell(value) {
  const text = neutralizeCsvFormula(value === undefined || value === null ? '' : String(value));
  return `"${text.replaceAll('"', '""')}"`;
}

function neutralizeCsvFormula(text) {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}
