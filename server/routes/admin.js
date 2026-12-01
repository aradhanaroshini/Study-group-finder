const express = require('express');
const StudyGroup = require('../models/StudyGroup');
const Beacon = require('../models/Beacon');
const ModerationLog = require('../models/ModerationLog');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();
router.use(auth, adminOnly);
const reasonText = (value) => String(value || '').trim().slice(0, 500);

const groupSnapshot = (group) => ({
  title: group.title,
  courseCode: group.courseCode,
  topic: group.goal,
  startsAt: group.startsAt || null,
  location: group.location,
  host: group.host?._id || group.host,
  hostUsername: group.host?.username || '',
  createdAt: group.createdAt,
  memberCount: group.members.filter((m) => m.status === 'member').length,
});
const beaconSnapshot = (beacon) => ({
  topic: beacon.course || beacon.note || 'Unspecified study topic',
  course: beacon.course,
  note: beacon.note,
  location: beacon.location,
  seatsOpen: beacon.seatsOpen,
  expiresAt: beacon.expiresAt,
  createdAt: beacon.createdAt,
  author: beacon.author?._id || beacon.author,
  authorUsername: beacon.author?.username || '',
});

router.get('/dashboard', async (req, res) => {
  const [groups, beacons, logs] = await Promise.all([
    StudyGroup.find().sort({ createdAt: -1 }).populate('host', 'username nickname').lean(),
    Beacon.find({ expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).populate('author', 'username nickname').lean(),
    ModerationLog.find().sort({ createdAt: -1 }).populate('admin', 'username nickname').lean(),
  ]);
  res.json({ groups, beacons, logs });
});

async function moderateGroup(req, res, action, status) {
  const group = await StudyGroup.findById(req.params.id).populate('host', 'username nickname');
  if (!group) return res.status(404).json({ message: 'Group not found' });
  const reason = reasonText(req.body?.reason);
  if (action === 'group_flagged' && !reason) return res.status(400).json({ message: 'A reason is required when flagging a group' });
  const snapshot = groupSnapshot(group);
  group.moderationStatus = status;
  group.moderationReason = status === 'flagged' ? reason : '';
  group.moderatedBy = status === 'active' ? null : req.userId;
  group.moderatedAt = status === 'active' ? null : new Date();
  await group.save();
  await ModerationLog.create({ admin: req.userId, action, targetType: 'group', targetId: String(group._id), reason, snapshot });
  const io = req.app.get('io');
  io?.to(`group:${group._id}`).emit('group:moderation', { groupId: String(group._id), status });
  io?.emit('group:moderation', { groupId: String(group._id), status });
  res.json({ ok: true, status });
}

router.post('/groups/:id/flag', (req, res) => moderateGroup(req, res, 'group_flagged', 'flagged'));
router.post('/groups/:id/restore', (req, res) => moderateGroup(req, res, 'group_restored', 'active'));
router.delete('/groups/:id', (req, res) => moderateGroup(req, res, 'group_removed', 'removed'));

async function moderateBeacon(req, res, action, status) {
  const beacon = await Beacon.findById(req.params.id).populate('author', 'username nickname');
  if (!beacon) return res.status(404).json({ message: 'Beacon not found' });
  const reason = reasonText(req.body?.reason);
  if (action === 'beacon_flagged' && !reason) return res.status(400).json({ message: 'A reason is required when flagging a beacon' });
  const snapshot = beaconSnapshot(beacon);
  beacon.moderationStatus = status;
  beacon.moderationReason = status === 'flagged' ? reason : '';
  beacon.moderatedBy = status === 'active' ? null : req.userId;
  beacon.moderatedAt = status === 'active' ? null : new Date();
  await beacon.save();
  await ModerationLog.create({ admin: req.userId, action, targetType: 'beacon', targetId: String(beacon._id), reason, snapshot });
  const io = req.app.get('io');
  if (status !== 'active') io?.emit('beacon:removed', { id: String(beacon._id) });
  else {
    await beacon.populate('author', 'username nickname');
    io?.emit('beacon:new', beacon);
  }
  res.json({ ok: true, status });
}

router.post('/beacons/:id/flag', (req, res) => moderateBeacon(req, res, 'beacon_flagged', 'flagged'));
router.post('/beacons/:id/restore', (req, res) => moderateBeacon(req, res, 'beacon_restored', 'active'));
router.delete('/beacons/:id', (req, res) => moderateBeacon(req, res, 'beacon_removed', 'removed'));

module.exports = router;
