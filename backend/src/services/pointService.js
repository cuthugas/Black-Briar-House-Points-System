import { House } from '../models/House.js';
import { Notification } from '../models/Notification.js';
import { PointEvent } from '../models/PointEvent.js';
import { User } from '../models/User.js';
import { allowedHouseSlugs, getScaledHousePoints, validateLedgerCategory } from '../domain/housePointRules.js';
import { assertObjectId } from '../utils/objectId.js';

const milestones = [100, 250, 500, 1000, 1500, 2000];

function assertAllowedHouse(house) {
  if (!house || !allowedHouseSlugs.includes(house.slug)) {
    const error = new Error('Please choose Oak, Sycamore, Hickory, or Laurel.');
    error.statusCode = house ? 400 : 404;
    throw error;
  }
}

export async function awardPoints({ houseId, studentId, awardedById, amount, reason, category, metadata }) {
  assertObjectId(houseId, 'houseId');
  assertObjectId(awardedById, 'awardedById');
  if (studentId) assertObjectId(studentId, 'studentId');

  const startingHouse = await House.findById(houseId);
  assertAllowedHouse(startingHouse);

  const event = await PointEvent.create({
    house: houseId,
    student: studentId || undefined,
    awardedBy: awardedById,
    amount,
    reason,
    category,
    polarity: amount >= 0 ? 'positive' : 'negative',
    metadata
  });

  const house = await House.findByIdAndUpdate(houseId, { $inc: { totalPoints: amount } }, { new: true });

  let student = null;
  if (studentId) {
    student = await User.findByIdAndUpdate(studentId, { $inc: { individualPoints: amount } }, { new: true });
    if (!student) {
      const error = new Error('Student not found.');
      error.statusCode = 404;
      throw error;
    }
  }

  const newlyReached = milestones.filter((point) => house.totalPoints >= point && !startingHouse.milestoneNotifiedAt.includes(point));
  if (newlyReached.length) {
    await House.updateOne({ _id: houseId }, { $addToSet: { milestoneNotifiedAt: { $each: newlyReached } } });
  }

  const notifications = newlyReached.length
    ? await Notification.create(
        newlyReached.map((point) => ({
          house: house._id,
          type: 'house_milestone',
          title: `${house.name} reached ${point} points`,
          message: `${house.name} crossed the ${point}-point threshold.`
        }))
      )
    : [];

  return {
    event: publicPointEventDto({
      event,
      house,
      student,
      updatedHouseTotal: house.totalPoints,
      updatedStudentPoints: student?.individualPoints
    }),
    house: {
      id: house._id,
      name: house.name,
      totalPoints: house.totalPoints
    },
    notifications
  };
}

export function publicPointEventDto({ event, house, student, updatedHouseTotal, updatedStudentPoints }) {
  return {
    eventId: event._id,
    studentName: student?.name || null,
    houseName: house.name,
    amount: event.amount,
    reason: event.reason,
    category: event.category,
    createdAt: event.createdAt,
    updatedHouseTotal,
    updatedStudentPoints
  };
}

export async function awardScaledHousePoints({
  houseId,
  studentName,
  basePoints,
  isNegative = false,
  category,
  note = '',
  awardedById,
  metadata
}) {
  assertObjectId(houseId, 'houseId');
  assertObjectId(awardedById, 'awardedById');
  validateLedgerCategory(category, isNegative);

  const startingHouse = await House.findById(houseId);
  assertAllowedHouse(startingHouse);

  const awardedPoints = getScaledHousePoints(startingHouse.slug, basePoints, isNegative);
  const event = await PointEvent.create({
    house: houseId,
    studentName,
    awardedBy: awardedById,
    amount: awardedPoints,
    basePoints,
    awardedPoints,
    reason: note || category,
    category,
    note,
    eventType: isNegative ? 'negative' : 'positive',
    isNegative,
    polarity: isNegative ? 'negative' : 'positive',
    metadata
  });

  const house = await House.findByIdAndUpdate(houseId, { $inc: { totalPoints: awardedPoints } }, { new: true });

  return {
    event: staffPointEventDto({ event, house }),
    house: {
      id: house._id,
      name: house.name,
      totalPoints: house.totalPoints
    }
  };
}

export async function voidPointEvent({ eventId, voidedById, voidReason = '' }) {
  assertObjectId(eventId, 'eventId');
  assertObjectId(voidedById, 'voidedById');

  const event = await PointEvent.findById(eventId).populate('house', 'name totalPoints');
  if (!event) {
    const error = new Error('Point event not found.');
    error.statusCode = 404;
    throw error;
  }

  if (event.status === 'voided') {
    const error = new Error('Point event has already been voided.');
    error.statusCode = 409;
    throw error;
  }

  const updatedEvent = await PointEvent.findOneAndUpdate(
    { _id: eventId, status: { $ne: 'voided' } },
    {
      $set: {
        status: 'voided',
        voidedBy: voidedById,
        voidedAt: new Date(),
        voidReason
      }
    },
    { new: true }
  ).populate('house', 'name totalPoints');

  if (!updatedEvent) {
    const error = new Error('Point event has already been voided.');
    error.statusCode = 409;
    throw error;
  }

  const reverseAmount = -(updatedEvent.awardedPoints ?? updatedEvent.amount);
  const house = await House.findByIdAndUpdate(updatedEvent.house._id || updatedEvent.house, { $inc: { totalPoints: reverseAmount } }, { new: true });

  return {
    event: staffPointEventDto({ event: updatedEvent, house }),
    house: {
      id: house._id,
      name: house.name,
      totalPoints: house.totalPoints
    }
  };
}

export function publicPointSocketDto(result) {
  const event = result.event || {};
  const awardedPoints = event.status === 'voided' ? -(event.awardedPoints ?? event.amount ?? 0) : event.awardedPoints ?? event.amount ?? 0;

  return {
    houseName: result.house?.name || event.houseName,
    awardedPoints,
    updatedHouseTotal: result.house?.totalPoints ?? event.updatedHouseTotal
  };
}

export async function recalculateHouseTotals() {
  const totals = await PointEvent.aggregate([
    { $match: { status: { $ne: 'voided' } } },
    {
      $group: {
        _id: '$house',
        totalPoints: { $sum: { $ifNull: ['$awardedPoints', '$amount'] } }
      }
    }
  ]);
  const totalByHouse = new Map(totals.map((item) => [String(item._id), item.totalPoints]));
  const houses = await House.find();
  const updates = await Promise.all(
    houses.map(async (house) => {
      const totalPoints = totalByHouse.get(String(house._id)) || 0;
      house.totalPoints = totalPoints;
      await house.save();
      return { id: house._id, name: house.name, totalPoints };
    })
  );

  return updates;
}

export function staffPointEventDto({ event, house, awardedBy }) {
  return {
    eventId: event._id,
    houseName: house?.name || event.house?.name || null,
    studentName: event.studentName || event.student?.name || null,
    basePoints: event.basePoints,
    awardedPoints: event.awardedPoints ?? event.amount,
    isNegative: event.isNegative ?? event.polarity === 'negative',
    eventType: event.eventType,
    category: event.category,
    note: event.note || event.reason,
    awardedByName: awardedBy?.name || event.awardedBy?.name,
    voidedAt: event.voidedAt,
    voidReason: event.voidReason,
    createdAt: event.createdAt,
    status: event.status,
    updatedHouseTotal: house?.totalPoints
  };
}

export function publicHouseLeaderboardDto(house, rank) {
  return {
    rank,
    name: house.name,
    crestIcon: house.crestIcon,
    colorScheme: house.colorScheme,
    totalPoints: house.totalPoints
  };
}
