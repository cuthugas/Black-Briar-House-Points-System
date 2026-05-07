import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { validBasePointValues } from '../src/domain/housePointRules.js';
import { House } from '../src/models/House.js';
import { Notification } from '../src/models/Notification.js';
import { PointEvent } from '../src/models/PointEvent.js';
import { PointSuggestion } from '../src/models/PointSuggestion.js';
import { ReadingExchange } from '../src/models/ReadingExchange.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/middleware/auth.js';

let replSet;
let app;
let io;
let teacher;
let admin;
let houses;

const houseInputs = [
  ['Hickory House', 'hickory', { 5: 5, 10: 10, 20: 20, 25: 25, 50: 50, 100: 100 }],
  ['Sycamore House', 'sycamore', { 5: 10, 10: 20, 20: 40, 25: 50, 50: 100, 100: 200 }],
  ['Oak House', 'oak', { 5: 9, 10: 18, 20: 35, 25: 45, 50: 90, 100: 185 }],
  ['Laurel House', 'laurel', { 5: 15, 10: 25, 20: 50, 25: 70, 50: 135, 100: 260 }]
];

async function makeUser(data) {
  const user = new User({ ...data, passwordHash: 'temp' });
  await user.setPassword('password123');
  await user.save();
  return user;
}

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(replSet.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    House.deleteMany({}),
    User.deleteMany({}),
    PointEvent.deleteMany({}),
    PointSuggestion.deleteMany({}),
    ReadingExchange.deleteMany({}),
    Notification.deleteMany({})
  ]);
  io = { emit: vi.fn() };
  app.set('io', io);

  houses = {};
  for (const [name, slug] of houseInputs) {
    houses[slug] = await House.create({
      name,
      slug,
      crestIcon: 'shield',
      membersCount: 10,
      colorScheme: { primary: '#39412f', secondary: '#8b8067', accent: '#d2b16d' },
      totalPoints: 0
    });
  }
  teacher = await makeUser({ name: 'Test Teacher', email: 'teacher@test.local', role: 'teacher' });
  admin = await makeUser({ name: 'Test Admin', email: 'admin@test.local', role: 'admin' });
  await makeUser({
    name: 'Student With Private Data',
    email: 'student@test.local',
    role: 'student',
    house: houses.hickory._id,
    rewards: [{ tier: 1, reward: 'Private reward' }]
  });
});

afterAll(async () => {
  await disconnectDb();
  await replSet.stop();
});

describe('public house ledger boundaries', () => {
  it('public leaderboard returns only house totals and safe house display fields', async () => {
    const response = await request(app).get('/api/houses');

    expect(response.status).toBe(200);
    expect(response.body.houses[0]).toEqual({
      rank: expect.any(Number),
      name: expect.any(String),
      crestIcon: expect.any(String),
      colorScheme: expect.any(Object),
      totalPoints: expect.any(Number)
    });
    const payload = JSON.stringify(response.body);
    expect(payload).not.toContain('Student With Private Data');
    expect(payload).not.toContain('student@test.local');
    expect(payload).not.toContain('Private reward');
    expect(payload).not.toContain('_id');
    expect(payload).not.toContain('awardedBy');
  });

  it('public house endpoint returns the four scaled houses without auth', async () => {
    const response = await request(app).get('/api/houses');
    expect(response.status).toBe(200);
    expect(response.body.houses.map((house) => house.name).sort()).toEqual(['Hickory House', 'Laurel House', 'Oak House', 'Sycamore House']);
  });

  it('public users cannot access the old student leaderboard', async () => {
    const response = await request(app).get('/api/users/leaderboard');
    expect(response.status).toBe(401);
  });
});

describe('scaled point awards', () => {
  it('prevents public users from creating real point events', async () => {
    const response = await request(app).post('/api/points/events').send({
      houseId: houses.hickory._id.toString(),
      studentName: 'Mara Vale',
      basePoints: 5,
      category: 'Academic Effort',
      note: 'Worked hard'
    });
    expect(response.status).toBe(401);
  });

  it('applies the exact scaling table for every house and base amount', async () => {
    for (const [name, slug, table] of houseInputs) {
      for (const basePoints of validBasePointValues) {
        await House.findByIdAndUpdate(houses[slug]._id, { totalPoints: 0 });
        await PointEvent.deleteMany({});

        const response = await request(app)
          .post('/api/points/events')
          .set('Authorization', `Bearer ${signToken(teacher)}`)
          .send({
            houseId: houses[slug]._id.toString(),
            studentName: 'Mara Vale',
            basePoints,
            isNegative: false,
            category: 'Academic Effort',
            note: `${name} scaling check`
          });

        expect(response.status).toBe(201);
        expect(response.body.event.basePoints).toBe(basePoints);
        expect(response.body.event.awardedPoints).toBe(table[basePoints]);
        await expect(House.findById(houses[slug]._id).then((house) => house.totalPoints)).resolves.toBe(table[basePoints]);
      }
    }
  });

  it('uses the same scaling table for negative corrections', async () => {
    await House.findByIdAndUpdate(houses.laurel._id, { totalPoints: 100 });
    const response = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(admin)}`)
      .send({
        houseId: houses.laurel._id.toString(),
        studentName: 'Nell Briar',
        basePoints: 25,
        isNegative: true,
        category: 'Ecosystem Correction',
        note: 'Correction'
      });

    expect(response.status).toBe(201);
    expect(response.body.event.awardedPoints).toBe(-70);
    expect(response.body.event.isNegative).toBe(true);
    await expect(House.findById(houses.laurel._id).then((house) => house.totalPoints)).resolves.toBe(30);
  });

  it('stores both basePoints and awardedPoints', async () => {
    const response = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.oak._id.toString(),
        studentName: 'Jonas Pike',
        basePoints: 100,
        category: 'House Spirit',
        note: 'Led the chant'
      });

    expect(response.status).toBe(201);
    const event = await PointEvent.findById(response.body.event.eventId);
    expect(event.basePoints).toBe(100);
    expect(event.awardedPoints).toBe(185);
  });

  it('rejects invalid base point values', async () => {
    const response = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.hickory._id.toString(),
        studentName: 'Mara Vale',
        basePoints: 30,
        category: 'Academic Effort',
        note: 'Invalid value'
      });

    expect(response.status).toBe(400);
  });

  it('emits sanitized socket payloads', async () => {
    await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.sycamore._id.toString(),
        studentName: 'Willa Crowe',
        basePoints: 10,
        category: 'Leadership & Responsibility',
        note: 'Quietly helped'
      });

    const payload = io.emit.mock.calls[0][1];
    expect(payload).toEqual({ houseName: 'Sycamore House', awardedPoints: 20, updatedHouseTotal: 20 });
    expect(JSON.stringify(payload)).not.toContain('Willa Crowe');
    expect(payload.studentName).toBeUndefined();
    expect(payload.note).toBeUndefined();
    expect(payload.category).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('teacher@test.local');
    expect(payload.awardedBy).toBeUndefined();
  });
});

describe('student suggestions', () => {
  it('does not allow negative suggestions and does not change totals', async () => {
    const response = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Mara Vale',
      houseId: 'Hickory House',
      basePoints: 10,
      category: 'Ecosystem Correction',
      explanation: 'Trying to subtract',
      nominationType: 'peer'
    });

    expect(response.status).toBe(400);
    await expect(House.findById(houses.hickory._id).then((house) => house.totalPoints)).resolves.toBe(0);
  });

  it('stores positive suggestions without changing house totals', async () => {
    const response = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Mara Vale',
      houseId: 'Hickory House',
      basePoints: 10,
      category: 'Academic Effort',
      explanation: 'Helped a partner understand the reading',
      nominationType: 'peer',
      submitterName: 'Classmate'
    });

    expect(response.status).toBe(201);
    expect(response.body.suggestion.status).toBe('pending');
    await expect(House.findById(houses.hickory._id).then((house) => house.totalPoints)).resolves.toBe(0);
  });

  it('rejects suggestions without a selected house with a clear validation issue', async () => {
    const response = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Mara Vale',
      houseId: '',
      basePoints: 10,
      category: 'Academic Effort',
      explanation: 'Helped a partner understand the reading',
      nominationType: 'peer'
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed.');
    expect(response.body.issues).toContainEqual(expect.objectContaining({ path: 'houseId', message: 'Please select a house.' }));
  });

  it('approving a suggestion creates a scaled event and updates house totals', async () => {
    const createResponse = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Willa Crowe',
      houseId: 'Sycamore House',
      basePoints: 20,
      category: 'Creative Achievement',
      explanation: 'Shared original art',
      nominationType: 'self'
    });

    const approveResponse = await request(app)
      .post(`/api/suggestions/${createResponse.body.suggestion.suggestionId}/approve`)
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({});

    expect(approveResponse.status).toBe(201);
    expect(approveResponse.body.event.awardedPoints).toBe(40);
    await expect(House.findById(houses.sycamore._id).then((house) => house.totalPoints)).resolves.toBe(40);
  });

  it('rejecting a suggestion does not change totals', async () => {
    const createResponse = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Nell Briar',
      houseId: 'Laurel House',
      basePoints: 50,
      category: "Teacher's Choice",
      explanation: 'Kind moment',
      nominationType: 'peer'
    });

    const rejectResponse = await request(app)
      .post(`/api/suggestions/${createResponse.body.suggestion.suggestionId}/reject`)
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({ rejectionReason: 'Duplicate' });

    expect(rejectResponse.status).toBe(200);
    await expect(House.findById(houses.laurel._id).then((house) => house.totalPoints)).resolves.toBe(0);
  });
});

describe('audit access', () => {
  it('keeps audit log admin-only', async () => {
    const teacherResponse = await request(app).get('/api/points/audit').set('Authorization', `Bearer ${signToken(teacher)}`);
    expect(teacherResponse.status).toBe(403);

    const adminResponse = await request(app).get('/api/points/audit').set('Authorization', `Bearer ${signToken(admin)}`);
    expect(adminResponse.status).toBe(200);
  });
});
