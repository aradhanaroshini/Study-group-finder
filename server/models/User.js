const mongoose = require('mongoose');
const { USERNAME_RE, isCampusEmail } = require('../utils/campus');

const STYLES = ['Quiet Co-working', 'Whiteboard Problem-Solving', 'Flashcard Quizzing', 'Exam Prep'];

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [USERNAME_RE, 'Username: 3-20 chars, a-z, 0-9, underscore'],
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate: { validator: isCampusEmail, message: 'Use a campus email address' },
    },
    passwordHash: { type: String, required: true, select: false },
    nickname: { type: String, required: true, trim: true, maxlength: 30 },
    legalName: { type: String, trim: true, default: '' },
    hideLegalName: { type: Boolean, default: true },
    bio: { type: String, maxlength: 300, default: '' },
    major: { type: String, default: '' },
    gradYear: Number,
    courses: [{ type: String, uppercase: true, trim: true }],
    studyStyles: [{ type: String, enum: STYLES }],
    verified: { type: Boolean, default: false },
    verifyCodeHash: { type: String, select: false },
    verifyCodeExpires: { type: Date, select: false },
    resetCodeHash: { type: String, select: false },
    resetCodeExpires: { type: Date, select: false },
    sessionsAttended: { type: Number, default: 0 },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

userSchema.statics.STYLES = STYLES;

// Safe fields visible to other users.
function toPublic(u, { self = false } = {}) {
  const base = {
    _id: u._id,
    username: u.username,
    nickname: u.nickname,
    bio: u.bio,
    major: u.major,
    gradYear: u.gradYear,
    courses: u.courses,
    studyStyles: u.studyStyles,
    sessionsAttended: u.sessionsAttended,
  };
  if (self) {
    return {
      ...base,
      email: u.email,
      legalName: u.legalName,
      hideLegalName: u.hideLegalName,
      blockedUsers: u.blockedUsers,
    };
  }
  return base;
}

const User = mongoose.model('User', userSchema);
module.exports = User;
module.exports.toPublic = toPublic;
