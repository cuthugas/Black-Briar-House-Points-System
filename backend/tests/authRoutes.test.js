import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { ensureStaffUsers } from '../src/seed/staffUsers.js';

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
});

beforeEach(async () => {
  await User.deleteMany({});
  await ensureStaffUsers();
  const student = new User({ name: 'Student', email: 'student@blackbriar.local', role: 'student', passwordHash: 'temp' });
  await student.setPassword('password123');
  await student.save();
});

afterAll(async () => {
  await disconnectDb();
  await mongo.stop();
});

describe('auth routes', () => {
  it('logs in teacher@blackbriar.local with password123', async () => {
    const app = createApp();
    app.set('io', { emit: () => null });
    const response = await request(app).post('/api/auth/login').send({ email: 'teacher@blackbriar.local', password: 'password123' });
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.role).toBe('teacher');
  });

  it('logs in admin@blackbriar.local with password123', async () => {
    const app = createApp();
    app.set('io', { emit: () => null });
    const response = await request(app).post('/api/auth/login').send({ email: 'admin@blackbriar.local', password: 'password123' });
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.role).toBe('admin');
  });

  it('rejects a non-staff account even with the right password', async () => {
    const app = createApp();
    app.set('io', { emit: () => null });
    const response = await request(app).post('/api/auth/login').send({ email: 'student@blackbriar.local', password: 'password123' });
    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Staff access only.');
  });

  it('rejects the wrong password', async () => {
    const app = createApp();
    app.set('io', { emit: () => null });
    const response = await request(app).post('/api/auth/login').send({ email: 'teacher@blackbriar.local', password: 'wrong-password' });
    expect(response.status).toBe(401);
  });

  it('rejects an unknown email', async () => {
    const app = createApp();
    app.set('io', { emit: () => null });
    const response = await request(app).post('/api/auth/login').send({ email: 'missing@blackbriar.local', password: 'password123' });
    expect(response.status).toBe(401);
  });
});
