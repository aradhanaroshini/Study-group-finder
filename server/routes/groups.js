const express = require('express');
const StudyGroup = require('../models/StudyGroup');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { buildIcs } = require('../utils/ics');
const { isHttpUrl } = require('../utils/urls');

const router = express.Router();
const { toPublic } = User;
const { normalizeCourse } = StudyGroup;

router.use(auth);

const idOf = (x) => String(x?._id ?? x);
const acceptedCount = (g) => g.members.filter((m) => m.status === 'member').length;
const notFound = (res) => res.status(404).json({ message: 'Group not found' });

// Discovery feed with filters
router.get('/', async (req, res) => {
  const { course, goal, building, spotsOnly, from } = req.query;
  const query = {};
  if (from && Number.isNaN(Date.parse(from))) return res.status(400).json({ message: 'Invalid start date filter' });
  if (course) query.courseCode = normalizeCourse(course);
  if (goal) query.goal = goal;
  if (building) query['location.building'] = building;
  if (from) query.startsAt = { $gte: new Date(from) };

  const me = await User.findById(req.userId).select('blockedUsers').lean();
  const blocked = new Set((me?.blockedUsers || []).map(String));

  const groups = await StudyGroup.find(query)
    .sort({ startsAt: 1 })
    .populate('host', 'username nickname')
    .lean();

  let out = groups
    .filter((g) => g.host && !blocked.has(idOf(g.host)))
    .map((g) => {
      const accepted = g.members.filter((m) => m.status === 'member').length;
      return {
        _id: g._id,
        title: g.title,
        courseCode: g.courseCode,
        professor: g.professor,
        goal: g.goal,
        joinMode: g.joinMode,
        maxSpots: g.maxSpots,
        startsAt: g.startsAt,
        location: g.location,
        host: g.host,
        acceptedCount: accepted,
        spotsLeft: g.maxSpots - accepted,
      };
    });

  if (spotsOnly) out = out.filter((g) => g.spotsLeft > 0);
  res.json({ groups: out });
});

router.post('/', async (req, res) => {
  const b = req.body;
  if (b.onlineLink && !isHttpUrl(b.onlineLink)) return res.status(400).json({ message: 'Online link must be a valid http(s) URL' });
  const group = await StudyGroup.create({
    title: b.title,
    courseCode: b.courseCode,
    professor: b.professor,
    goal: b.goal,
    joinMode: b.joinMode,
    maxSpots: b.maxSpots,
    startsAt: b.startsAt,
    onlineLink: b.onlineLink,
    location: b.location,
    host: req.userId,
    members: [{ user: req.userId, status: 'member' }],
  });
  res.status(201).json({ group });
});

// Group detail. Real legal names are shown only to accepted members, and only if the owner allows it.
router.get('/:id', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id)
    .populate('members.user', 'username nickname legalName hideLegalName bio major gradYear courses studyStyles sessionsAttended')
    .populate('host', 'username nickname');
  if (!g) return notFound(res);

  const uid = req.userId;
  const isMember = g.members.some((m) => idOf(m.user) === uid && m.status === 'member');
  const isPending = g.members.some((m) => idOf(m.user) === uid && m.status === 'pending');
  const isHost = idOf(g.host) === uid;

  const members = g.members
    .filter((m) => m.user && (m.status === 'member' || isHost)) // pending requests visible to host only
    .map((m) => {
      const u = m.user;
      const pub = { ...toPublic(u), status: m.status, attended: m.attended };
      if (isMember && m.status === 'member' && !u.hideLegalName) pub.legalName = u.legalName;
      return pub;
    });

  res.json({
    group: {
      ...g.toObject(),
      host: g.host ? toPublic(g.host) : null,
      members,
      acceptedCount: acceptedCount(g),
      onlineLink: isMember ? g.onlineLink : '',
      resources: isMember ? g.resources : [],
    },
    viewer: { isMember, isPending, isHost },
  });
});

router.put('/:id', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (idOf(g.host) !== req.userId) return res.status(403).json({ message: 'Only the host can edit' });

  const editable = ['title', 'professor', 'goal', 'joinMode', 'maxSpots', 'startsAt', 'onlineLink', 'pinnedAnnouncement', 'location'];
  const before = g.pinnedAnnouncement;
  if (req.body.onlineLink !== undefined && req.body.onlineLink && !isHttpUrl(req.body.onlineLink)) {
    return res.status(400).json({ message: 'Online link must be a valid http(s) URL' });
  }
  editable.forEach((k) => {
    if (req.body[k] !== undefined) g[k] = req.body[k];
  });
  await g.save();

  if (g.pinnedAnnouncement !== before) {
    req.app.get('io').to(`group:${g._id}`).emit('group:announcement', {
      groupId: String(g._id),
      text: g.pinnedAnnouncement,
    });
  }
  res.json({ group: g });
});

router.post('/:id/join', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);

  const existing = g.members.find((m) => idOf(m.user) === req.userId);
  if (existing) return res.json({ status: existing.status });
  if (acceptedCount(g) >= g.maxSpots) return res.status(400).json({ message: 'This group is full' });

  const status = g.joinMode === 'instant' ? 'member' : 'pending';
  g.members.push({ user: req.userId, status });
  await g.save();
  res.json({ status });
});

// Host approves or rejects a join request
router.post('/:id/requests/:userId', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (idOf(g.host) !== req.userId) return res.status(403).json({ message: 'Only the host can review requests' });

  const request = g.members.find((m) => idOf(m.user) === req.params.userId && m.status === 'pending');
  if (!request) return res.status(404).json({ message: 'No pending request from this user' });

  if (req.body.approve) {
    if (acceptedCount(g) >= g.maxSpots) return res.status(400).json({ message: 'This group is full' });
    request.status = 'member';
  } else {
    g.members.pull(request._id);
  }
  await g.save();
  res.json({ ok: true });
});

router.post('/:id/leave', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (idOf(g.host) === req.userId) return res.status(400).json({ message: 'Hosts cannot leave their own group' });
  g.members = g.members.filter((m) => idOf(m.user) !== req.userId);
  await g.save();
  res.json({ ok: true });
});

router.post('/:id/resources', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (!g.members.some((m) => idOf(m.user) === req.userId && m.status === 'member')) {
    return res.status(403).json({ message: 'Members only' });
  }
  const { title, url, kind } = req.body;
  if (!isHttpUrl(url)) return res.status(400).json({ message: 'Resource URL must be a valid http(s) URL' });
  g.resources.push({ title, url, kind });
  await g.save();
  res.status(201).json({ resources: g.resources });
});

router.delete('/:id/resources/:resId', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (!g.members.some((m) => idOf(m.user) === req.userId && m.status === 'member')) {
    return res.status(403).json({ message: 'Members only' });
  }
  if (!g.resources.id(req.params.resId)) return res.status(404).json({ message: 'Resource not found' });
  g.resources.pull(req.params.resId);
  await g.save();
  res.json({ resources: g.resources });
});

// Each member replaces their own free hours
router.put('/:id/availability', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (!g.members.some((m) => idOf(m.user) === req.userId && m.status === 'member')) {
    return res.status(403).json({ message: 'Members only' });
  }
  const valid = (Array.isArray(req.body.slots) ? req.body.slots : []).filter(
    (s) => Number.isInteger(s.day) && s.day >= 0 && s.day <= 6 && Number.isInteger(s.hour) && s.hour >= 0 && s.hour <= 23
  );
  g.availability = g.availability
    .filter((a) => idOf(a.user) !== req.userId)
    .concat(valid.map((s) => ({ user: req.userId, day: s.day, hour: s.hour })));
  await g.save();
  res.json({ availability: g.availability });
});

// Host marks who showed up; reliability counters are updated without double-counting
router.post('/:id/attendance', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (idOf(g.host) !== req.userId) return res.status(403).json({ message: 'Only the host can mark attendance' });

  if (!Array.isArray(req.body.userIds)) return res.status(400).json({ message: 'userIds must be an array' });
  const attendedIds = req.body.userIds.map(String);
  for (const m of g.members) {
    if (m.status !== 'member') continue;
    const attended = attendedIds.includes(idOf(m.user));
    if (attended && !m.attended) await User.updateOne({ _id: m.user }, { $inc: { sessionsAttended: 1 } });
    if (!attended && m.attended) await User.updateOne({ _id: m.user }, { $inc: { sessionsAttended: -1 } });
    m.attended = attended;
  }
  await g.save();
  res.json({ ok: true });
});

router.get('/:id/ics', async (req, res) => {
  const g = await StudyGroup.findById(req.params.id);
  if (!g) return notFound(res);
  if (!g.members.some((m) => idOf(m.user) === req.userId && m.status === 'member')) {
    return res.status(403).json({ message: 'Members only' });
  }
  if (!g.startsAt) return res.status(400).json({ message: 'This group has no scheduled time yet' });

  res
    .set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="study-${g._id}.ics"`,
    })
    .send(buildIcs(g));
});

module.exports = router;
