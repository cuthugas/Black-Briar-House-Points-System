import { connectDb, disconnectDb } from '../config/db.js';
import { House } from '../models/House.js';
import { Notification } from '../models/Notification.js';
import { PointEvent } from '../models/PointEvent.js';
import { ReadingExchange } from '../models/ReadingExchange.js';
import { PointSuggestion } from '../models/PointSuggestion.js';
import { User } from '../models/User.js';
import { houses, users } from './sampleData.js';
import { ensureStaffUsers } from './staffUsers.js';

await connectDb();

await Promise.all([
  House.deleteMany({}),
  User.deleteMany({}),
  PointEvent.deleteMany({}),
  ReadingExchange.deleteMany({}),
  PointSuggestion.deleteMany({}),
  Notification.deleteMany({})
]);

const houseDocs = await House.insertMany(houses);
const houseBySlug = new Map(houseDocs.map((house) => [house.slug, house]));

const createdUsers = [];
for (const userData of users.filter((user) => !['teacher', 'admin'].includes(user.role))) {
  const user = new User({
    ...userData,
    house: userData.houseSlug ? houseBySlug.get(userData.houseSlug)?._id : undefined,
    passwordHash: 'temporary'
  });
  await user.setPassword('password123');
  await user.save();
  createdUsers.push(user);
}

createdUsers.push(...(await ensureStaffUsers()));

const teacher = createdUsers.find((user) => user.role === 'teacher');
const events = [
  ['hollow', 'mara@blackbriar.local', 12, 'Original insight during discussion', 'academic'],
  ['sycamore', 'willa@blackbriar.local', 15, 'Helped organize a reading circle', 'leadership'],
  ['hickory', 'jonas@blackbriar.local', 8, 'Strong sportsmanship in competition', 'community'],
  ['laurel', 'nell@blackbriar.local', 10, 'Shared original poem with class', 'creative'],
  ['oak', null, -4, 'Cleanup duty missed after event', 'behavior']
];

for (const [houseSlug, email, amount, reason, category] of events) {
  await PointEvent.create({
    house: houseBySlug.get(houseSlug)._id,
    studentName: email ? createdUsers.find((user) => user.email === email)?.name : 'Whole House',
    awardedBy: teacher._id,
    amount,
    basePoints: Math.abs(amount),
    awardedPoints: amount,
    reason,
    category,
    note: reason,
    eventType: amount >= 0 ? 'positive' : 'negative',
    isNegative: amount < 0,
    polarity: amount >= 0 ? 'positive' : 'negative'
  });
}

await Notification.create({
  house: houseBySlug.get('hollow')._id,
  type: 'house_milestone',
  title: 'Hollow House crossed 100 points',
  message: 'A quiet bell rang somewhere under the floorboards.'
});

console.log('Seeded Black Briar Lodge sample data.');
await disconnectDb();
