import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'teacher', 'admin'], default: 'student' },
    house: { type: mongoose.Schema.Types.ObjectId, ref: 'House' },
    individualPoints: { type: Number, default: 0 },
    readingPages: { type: Number, default: 0 },
    earnedTiers: [{ type: Number }],
    rewards: [
      {
        tier: Number,
        reward: String,
        earnedAt: { type: Date, default: Date.now },
        redeemedAt: Date,
        expiresAt: Date
      }
    ]
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
