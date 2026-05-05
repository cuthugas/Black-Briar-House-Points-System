import mongoose from 'mongoose';

const readingExchangeSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    house: { type: mongoose.Schema.Types.ObjectId, ref: 'House', required: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    weekKey: { type: String, required: true },
    pages: { type: Number, required: true, min: 25, max: 200 },
    baseHousePoints: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['submitted', 'finalized'], default: 'submitted' },
    finalizedAt: Date,
    pointEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'PointEvent' }
  },
  { timestamps: true }
);

readingExchangeSchema.index({ student: 1, weekKey: 1 }, { unique: true });
readingExchangeSchema.index({ house: 1, weekKey: 1, status: 1 });

export const ReadingExchange = mongoose.model('ReadingExchange', readingExchangeSchema);
