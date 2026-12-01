const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    targetGroup: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyGroup' },
    reason: {
      type: String,
      enum: ['Spam', 'Academic dishonesty', 'Harassment', 'Other'],
      required: true,
    },
    details: { type: String, maxlength: 1000, default: '' },
    status: { type: String, enum: ['open', 'reviewed'], default: 'open' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);
