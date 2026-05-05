import mongoose from 'mongoose';

const pointSuggestionSchema = new mongoose.Schema(
  {
    nomineeStudentName: { type: String, required: true, trim: true },
    house: { type: mongoose.Schema.Types.ObjectId, ref: 'House', required: true },
    basePoints: { type: Number, required: true },
    category: { type: String, required: true, trim: true },
    explanation: { type: String, required: true, trim: true },
    nominationType: { type: String, enum: ['self', 'peer'], required: true },
    submitterName: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: { type: String, trim: true, default: '' },
    pointEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'PointEvent' }
  },
  { timestamps: true }
);

pointSuggestionSchema.index({ status: 1, createdAt: -1 });

export const PointSuggestion = mongoose.model('PointSuggestion', pointSuggestionSchema);
