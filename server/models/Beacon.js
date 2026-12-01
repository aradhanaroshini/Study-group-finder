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
  },
  { timestamps: true }
);

module.exports = mongoose.model('Beacon', beaconSchema);
