const mongoose = require('mongoose');

// "Studying Now" live status. MongoDB removes it automatically after expiresAt.
const beaconSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: String, trim: true, default: '' },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    seatsOpen: { type: Number, min: 0, default: 0 },
    note: { type: String, maxlength: 200, default: '' },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    moderationStatus: { type: String, enum: ['active', 'flagged', 'removed'], default: 'active' },
    moderationReason: { type: String, maxlength: 500, default: '' },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    moderatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Beacon', beaconSchema);
