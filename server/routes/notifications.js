const express = require('express');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.userId }).sort({ createdAt: -1 }).limit(100).lean(),
    Notification.countDocuments({ recipient: req.userId, readAt: null }),
  ]);
  res.json({ notifications, unreadCount });
});

router.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ recipient: req.userId, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ ok: true });
});

router.patch('/:id/read', async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.userId },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  res.json({ notification });
});

module.exports = router;
