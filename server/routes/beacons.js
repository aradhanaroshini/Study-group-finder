const express = require('express');
const Beacon = require('../models/Beacon');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// Only live (unexpired) beacons
router.get('/', async (req, res) => {
  const beacons = await Beacon.find({ expiresAt: { $gt: new Date() }, moderationStatus: { $nin: ['flagged', 'removed'] } })
    .sort({ createdAt: -1 })
    .limit(30)
    .populate('author', 'nickname username');
  res.json({ beacons });
});

router.post('/', async (req, res) => {
  if (!String(req.body.location || '').trim()) return res.status(400).json({ message: 'Location is required' });
  const ttl = Math.min(Math.max(Number(req.body.ttlMinutes) || 60, 5), 240); // 5 min to 4 hours
  const beacon = await Beacon.create({
    author: req.userId,
    course: req.body.course,
    location: req.body.location,
    seatsOpen: req.body.seatsOpen,
    note: req.body.note,
    expiresAt: new Date(Date.now() + ttl * 60 * 1000),
  });
  const populated = await beacon.populate('author', 'nickname username');
  req.app.get('io').emit('beacon:new', populated);
  res.status(201).json({ beacon: populated });
});

router.delete('/:id', async (req, res) => {
  const beacon = await Beacon.findById(req.params.id);
  if (!beacon) return res.status(404).json({ message: 'Beacon not found' });
  if (String(beacon.author) !== req.userId) return res.status(403).json({ message: 'Not your beacon' });

  await beacon.deleteOne();
  req.app.get('io').emit('beacon:removed', { id: String(beacon._id) });
  res.json({ ok: true });
});

module.exports = router;
