const mongoose = require('mongoose');

const GOALS = ['Problem Set', 'Midterm Review', 'Lab Prep', 'General Study'];
const BUILDINGS = [
  'Library Floor 1',
  'Library Floor 2',
  'Library Floor 3',
  'Student Union',
  'Engineering Atrium',
  'Campus Cafe',
  'Off campus',
];
const RESOURCE_KINDS = ['Google Docs', 'Notion', 'GitHub', 'Quizlet', 'Other'];

// "cs101" / "CS  101" -> "CS 101"
const normalizeCourse = (v) =>
  String(v || '')
    .trim()
    .toUpperCase()
    .replace(/^([A-Z]{2,4})\s*(\d{3})$/, '$1 $2');

const studyGroupSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    courseCode: {
      type: String,
      required: true,
      set: normalizeCourse,
      match: [/^[A-Z]{2,4} \d{3}$/, 'Use a course code like CS 101'],
    },
    professor: { type: String, trim: true, default: '' },
    goal: { type: String, enum: GOALS, default: 'General Study' },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    joinMode: { type: String, enum: ['instant', 'request'], default: 'instant' },
    joinCodeHash: { type: String, select: false, default: '' },
    maxSpots: { type: Number, min: 2, max: 50, default: 6 },
    members: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: { type: String, enum: ['member', 'pending'], default: 'member' },
        joinedAt: { type: Date, default: Date.now },
        attended: { type: Boolean, default: false },
      },
    ],
    location: {
      building: { type: String, enum: BUILDINGS, default: 'Library Floor 1' },
      roomNote: { type: String, default: '' },
      isOffCampus: { type: Boolean, default: false },
    },
    startsAt: Date,
    onlineLink: { type: String, default: '' },
    whatsappGroupId: { type: String, default: '' },
    whatsappInviteLink: { type: String, default: '' },
    whatsappStatus: { type: String, enum: ['none', 'creating', 'ready', 'failed'], default: 'none' },
    moderationStatus: { type: String, enum: ['active', 'flagged', 'removed'], default: 'active' },
    moderationReason: { type: String, maxlength: 500, default: '' },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    moderatedAt: { type: Date, default: null },
    pinnedAnnouncement: { type: String, default: '', maxlength: 500 },
    resources: [
      {
        title: { type: String, required: true, maxlength: 100 },
        url: { type: String, required: true },
        kind: { type: String, enum: RESOURCE_KINDS, default: 'Other' },
      },
    ],
    // Weekly availability grid: each member's free hours.
    availability: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        day: { type: Number, min: 0, max: 6 }, // 0 = Mon
        hour: { type: Number, min: 0, max: 23 },
      },
    ],
  },
  { timestamps: true }
);

studyGroupSchema.pre('validate', function () {
  this.location.isOffCampus = this.location.building === 'Off campus';
});

const StudyGroup = mongoose.model('StudyGroup', studyGroupSchema);
module.exports = StudyGroup;
module.exports.normalizeCourse = normalizeCourse;
module.exports.GOALS = GOALS;
module.exports.BUILDINGS = BUILDINGS;
