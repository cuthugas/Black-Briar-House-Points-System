import { User } from '../models/User.js';
import { users } from './sampleData.js';

export const staffPassword = 'password123';

export async function ensureStaffUsers() {
  const staffUsers = users.filter((user) => ['teacher', 'admin'].includes(user.role));
  const savedUsers = [];

  for (const staffData of staffUsers) {
    const email = staffData.email.trim().toLowerCase();
    const user = (await User.findOne({ email })) || new User({ email, passwordHash: 'temporary' });
    user.name = staffData.name;
    user.email = email;
    user.role = staffData.role;
    user.house = undefined;
    user.individualPoints = 0;
    user.readingPages = 0;
    user.earnedTiers = [];
    user.rewards = [];
    await user.setPassword(staffPassword);
    await user.save();
    savedUsers.push(user);
  }

  return savedUsers;
}
