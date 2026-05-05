import mongoose from 'mongoose';

const houseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    motto: { type: String, default: '' },
    crestIcon: { type: String, default: 'key' },
    membersCount: { type: Number, default: 0, min: 0 },
    colorScheme: {
      primary: { type: String, required: true },
      secondary: { type: String, required: true },
      accent: { type: String, required: true }
    },
    totalPoints: { type: Number, default: 0 },
    milestoneNotifiedAt: [{ type: Number }]
  },
  { timestamps: true }
);

export const House = mongoose.model('House', houseSchema);
