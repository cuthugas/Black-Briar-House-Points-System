import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { House } from '../src/models/House.js';
import { PointEvent } from '../src/models/PointEvent.js';
import { PointSuggestion } from '../src/models/PointSuggestion.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/middleware/auth.js';

let mongo;
let app;
let teacher;
let admin;
let student;
let houses;

async function makeUser(data) {
  const user = new User({ ...data, passwordHash: 'temp' });
  await user.setPassword('password123');
  await user.save();
  return user;
}

async function makeHouse(data) {
  return House.create({
    crestIcon: 'shield',
    membersCount: 10,
    colorScheme: { primary: '#39412f', secondary: '#8b8067', accent: '#d2b16d' },
    totalPoints: 0,
    ...data
  });
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  app = createApp();
  app.set('io', { emit: () => null });
});

beforeEach(async () => {
  await Promise.all([House.deleteMany({}), User.deleteMany({}), PointEvent.deleteMany({}), PointSuggestion.deleteMany({})]);
  houses = {
    hickory: await makeHouse({ name: 'Hickory House', slug: 'hickory' }),
    sycamore: await makeHouse({ name: 'Sycamore House', slug: 'sycamore' }),
    hollow: await makeHouse({ name: 'Hollow House', slug: 'hollow' })
  };
  teacher = await makeUser({ name: 'Teacher', email: 'teacher@test.local', role: 'teacher' });
  admin = await makeUser({ name: 'Admin', email: 'admin@test.local', role: 'admin' });
  student = await makeUser({ name: 'Student', email: 'student@test.local', role: 'student' });
});

afterAll(async () => {
  await disconnectDb();
  await mongo.stop();
});

describe('standalone Mongo point awards', () => {
  it('awards points without requiring MongoDB transactions', async () => {
    const response = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.hickory._id.toString(),
        studentName: 'Mara Vale',
        basePoints: 10,
        category: 'Academic Effort',
        note: 'Worked hard'
      });

    expect(response.status).toBe(201);
    expect(response.body.event.awardedPoints).toBe(10);
    await expect(House.findById(houses.hickory._id).then((house) => house.totalPoints)).resolves.toBe(10);
  });

  it('subtracts scaled points without requiring MongoDB transactions', async () => {
    await House.findByIdAndUpdate(houses.sycamore._id, { totalPoints: 100 });
    const response = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(admin)}`)
      .send({
        houseId: houses.sycamore._id.toString(),
        studentName: 'Willa Crowe',
        basePoints: 20,
        isNegative: true,
        category: 'Ecosystem Correction',
        note: 'Correction'
      });

    expect(response.status).toBe(201);
    expect(response.body.event.awardedPoints).toBe(-40);
    await expect(House.findById(houses.sycamore._id).then((house) => house.totalPoints)).resolves.toBe(60);
  });

  it('uses atomic increments for concurrent awards', async () => {
    const payload = {
      houseId: houses.hickory._id.toString(),
      studentName: 'Mara Vale',
      basePoints: 50,
      category: 'House Spirit',
      note: 'Team effort'
    };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/api/points/events').set('Authorization', `Bearer ${signToken(teacher)}`).send(payload))
    );

    expect(responses.every((response) => response.status === 201)).toBe(true);
    await expect(House.findById(houses.hickory._id).then((house) => house.totalPoints)).resolves.toBe(250);
  });

  it('rejects invalid base point values, invalid houses, missing names, and long notes', async () => {
    const basePayload = {
      houseId: houses.hickory._id.toString(),
      studentName: 'Mara Vale',
      basePoints: 10,
      category: 'Academic Effort',
      note: 'Fine'
    };
    const auth = `Bearer ${signToken(teacher)}`;

    await expect(request(app).post('/api/points/events').set('Authorization', auth).send({ ...basePayload, basePoints: 30 })).resolves.toHaveProperty('status', 400);
    await expect(request(app).post('/api/points/events').set('Authorization', auth).send({ ...basePayload, houseId: houses.hollow._id.toString() })).resolves.toHaveProperty('status', 400);
    await expect(request(app).post('/api/points/events').set('Authorization', auth).send({ ...basePayload, studentName: '' })).resolves.toHaveProperty('status', 400);
    await expect(request(app).post('/api/points/events').set('Authorization', auth).send({ ...basePayload, note: 'x'.repeat(1001) })).resolves.toHaveProperty('status', 400);
  });

  it('rejects long public suggestion explanations', async () => {
    const response = await request(app).post('/api/suggestions').send({
      nomineeStudentName: 'Mara Vale',
      houseId: 'Hickory House',
      basePoints: 10,
      category: 'Academic Effort',
      explanation: 'x'.repeat(1001),
      nominationType: 'peer'
    });

    expect(response.status).toBe(400);
  });

  it('voids an event once and reverses the house total', async () => {
    const awardResponse = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.hickory._id.toString(),
        studentName: 'Mara Vale',
        basePoints: 100,
        category: 'House Spirit',
        note: 'Big help'
      });

    const voidResponse = await request(app)
      .post(`/api/points/events/${awardResponse.body.event.eventId}/void`)
      .set('Authorization', `Bearer ${signToken(admin)}`)
      .send({ voidReason: 'Entered twice' });

    expect(voidResponse.status).toBe(200);
    expect(voidResponse.body.event.status).toBe('voided');
    await expect(House.findById(houses.hickory._id).then((house) => house.totalPoints)).resolves.toBe(0);

    const doubleVoidResponse = await request(app)
      .post(`/api/points/events/${awardResponse.body.event.eventId}/void`)
      .set('Authorization', `Bearer ${signToken(admin)}`)
      .send({ voidReason: 'Again' });

    expect(doubleVoidResponse.status).toBe(409);
  });

  it('protects void and export routes', async () => {
    const awardResponse = await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.hickory._id.toString(),
        studentName: 'Mara Vale',
        basePoints: 5,
        category: 'Academic Effort',
        note: 'Small win'
      });

    const publicVoid = await request(app).post(`/api/points/events/${awardResponse.body.event.eventId}/void`).send({ voidReason: 'Nope' });
    expect(publicVoid.status).toBe(401);

    const studentVoid = await request(app)
      .post(`/api/points/events/${awardResponse.body.event.eventId}/void`)
      .set('Authorization', `Bearer ${signToken(student)}`)
      .send({ voidReason: 'Nope' });
    expect(studentVoid.status).toBe(403);

    const teacherExport = await request(app).get('/api/points/export/events').set('Authorization', `Bearer ${signToken(teacher)}`);
    expect(teacherExport.status).toBe(403);

    const adminExport = await request(app).get('/api/points/export/events').set('Authorization', `Bearer ${signToken(admin)}`);
    expect(adminExport.status).toBe(200);
    expect(adminExport.text).toContain('awardedPoints');
  });

  it('neutralizes CSV formula injection in exports', async () => {
    await request(app)
      .post('/api/points/events')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({
        houseId: houses.hickory._id.toString(),
        studentName: '=cmd',
        basePoints: 5,
        category: 'Academic Effort',
        note: '+SUM(1,2)'
      });

    const adminExport = await request(app).get('/api/points/export/events').set('Authorization', `Bearer ${signToken(admin)}`);
    expect(adminExport.status).toBe(200);
    expect(adminExport.text).toContain("\"'=cmd\"");
    expect(adminExport.text).toContain("\"'+SUM(1,2)\"");
  });

  it('returns 501 for inactive reading exchange endpoints instead of transaction errors', async () => {
    const response = await request(app)
      .post('/api/reading/exchange')
      .set('Authorization', `Bearer ${signToken(teacher)}`)
      .send({ studentId: student._id.toString(), pages: 25 });

    expect(response.status).toBe(501);
    expect(response.body.message).toContain('not active');
  });
});
