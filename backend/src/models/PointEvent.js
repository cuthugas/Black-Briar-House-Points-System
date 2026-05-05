import mongoose from 'mongoose';

const pointEventSchema = new mongoose.Schema(
  {
    house: { type: mongoose.Schema.Types.ObjectId, ref: 'House', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    studentName: { type: String, trim: true, default: '' },
    awardedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    basePoints: { type: Number },
    awardedPoints: { type: Number },
    reason: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    note: { type: String, trim: true, default: '' },
    eventType: { type: String, enum: ['positive', 'negative', 'reading', 'legacy'], default: 'legacy' },
    isNegative: { type: Boolean, default: false },
    polarity: { type: String, enum: ['positive', 'negative'], required: true },
    status: { type: String, enum: ['active', 'voided', 'corrected'], default: 'active' },
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    voidedAt: Date,
    voidReason: { type: String, trim: true, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed }
  },
  { timestamps: true }
);

export const PointEvent = mongoose.model('PointEvent', pointEventSchema);
