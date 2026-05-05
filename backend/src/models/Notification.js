import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    house: { type: mongoose.Schema.Types.ObjectId, ref: 'House' },
    type: { type: String, enum: ['house_milestone', 'reward_earned', 'system'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    readAt: Date
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
