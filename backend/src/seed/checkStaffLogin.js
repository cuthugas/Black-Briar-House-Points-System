import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../config/db.js';
import { User } from '../models/User.js';

const staffEmails = ['admin@blackbriar.local', 'teacher@blackbriar.local'];

await connectDb();

console.log(`Database: ${mongoose.connection.db.databaseName}`);

for (const email of staffEmails) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  const compareResult = user ? await user.comparePassword('password123') : false;

  console.log(`User: ${normalizedEmail}`);
  console.log(`  found: ${user ? 'yes' : 'no'}`);
  console.log(`  role: ${user?.role || 'n/a'}`);
  console.log(`  has passwordHash: ${user?.passwordHash ? 'yes' : 'no'}`);
  console.log(`  bcrypt compare password123: ${compareResult ? 'pass' : 'fail'}`);
}

await disconnectDb();
