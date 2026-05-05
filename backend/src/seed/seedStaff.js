import { connectDb, disconnectDb } from '../config/db.js';
import { ensureStaffUsers, staffPassword } from './staffUsers.js';

await connectDb();
const users = await ensureStaffUsers();

for (const user of users) {
  console.log(`Ensured ${user.role}: ${user.email} / ${staffPassword}`);
}

await disconnectDb();
