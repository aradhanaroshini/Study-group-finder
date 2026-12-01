const mongoose = require('mongoose');

const moderationLogSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['group_flagged', 'group_restored', 'group_removed', 'beacon_flagged', 'beacon_restored', 'beacon_removed'], required: true },
  targetType: { type: String, enum: ['group', 'beacon'], required: true },
  targetId: { type: String, required: true },
  reason: { type: String, trim: true, maxlength: 500, default: '' },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

moderationLogSchema.index({ createdAt: -1 });
module.exports = mongoose.model('ModerationLog', moderationLogSchema);
