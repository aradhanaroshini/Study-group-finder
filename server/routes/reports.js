const express = require('express');
const Report = require('../models/Report');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// Report a user (by @username) or a group
router.post('/', async (req, res) => {
  const { targetUsername, groupId, reason, details } = req.body;
  let targetUser = null;
  if (targetUsername) {
    targetUser = await User.findOne({ username: String(targetUsername).toLowerCase() });
    if (!targetUser) return res.status(404).json({ message: 'User not found' });
  }
  if (!targetUser && !groupId) return res.status(400).json({ message: 'Pick a user or a group to report' });
  if (targetUser && String(targetUser._id) === req.userId) return res.status(400).json({ message: 'You cannot report yourself' });
  if (targetUser && groupId) return res.status(400).json({ message: 'Report either a user or a group, not both' });

  await Report.create({
    reporter: req.userId,
    targetUser: targetUser?._id,
    targetGroup: groupId || undefined,
    reason,
    details,
  });
  res.status(201).json({ ok: true });
});

router.post('/block/:username', async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (String(target._id) === req.userId) return res.status(400).json({ message: 'You cannot block yourself' });
  await User.updateOne({ _id: req.userId }, { $addToSet: { blockedUsers: target._id } });
  res.json({ ok: true });
});

router.delete('/block/:username', async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!target) return res.status(404).json({ message: 'User not found' });
  await User.updateOne({ _id: req.userId }, { $pull: { blockedUsers: target._id } });
  res.json({ ok: true });
});

module.exports = router;
