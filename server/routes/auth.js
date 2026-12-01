const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { USERNAME_RE, isCampusEmail } = require('../utils/campus');
const { sendCode } = require('../utils/mail');

const router = express.Router();
const { toPublic } = User;

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
const TEN_MIN = 10 * 60 * 1000;
const emailOf = (v) => String(v || '').trim().toLowerCase();

// Real-time username availability
router.get('/check-username', async (req, res) => {
  const username = String(req.query.username || '').toLowerCase();
  if (!USERNAME_RE.test(username)) {
    return res.json({ available: false, reason: '3-20 characters: a-z, 0-9, underscore' });
  }
  const taken = await User.exists({ username });
  res.json({ available: !taken });
});

router.post('/register', async (req, res) => {
  const { email, password, nickname, legalName } = req.body;
  const username = String(req.body.username || '').trim().toLowerCase();
  if (!USERNAME_RE.test(String(username || '').toLowerCase())) {
    return res.status(400).json({ message: 'Invalid username' });
  }
  if (!isCampusEmail(email)) {
    return res.status(400).json({ message: 'Please use a campus email address' });
  }
  if (!password || password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  const code = newCode();
  try {
    const user = await User.create({
      username,
      email: emailOf(email),
      nickname: String(nickname || username).trim().slice(0, 30),
      legalName: String(legalName || '').trim().slice(0, 100),
      passwordHash: await bcrypt.hash(password, 10),
      verifyCodeHash: await bcrypt.hash(code, 10),
      verifyCodeExpires: new Date(Date.now() + TEN_MIN),
    });
    await sendCode(user.email, code, 'verify your account');
    res.status(201).json({ message: 'Verification code sent', email: user.email });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Username or email already taken' });
    }
    throw err;
  }
});

router.post('/verify', async (req, res) => {
  const email = emailOf(req.body.email);
  const user = await User.findOne({ email }).select('+verifyCodeHash +verifyCodeExpires');
  if (!user || !user.verifyCodeHash || user.verifyCodeExpires < Date.now()) {
    return res.status(400).json({ message: 'Code expired. Register again to get a new one.' });
  }
  const ok = await bcrypt.compare(String(req.body.code || ''), user.verifyCodeHash);
  if (!ok) return res.status(400).json({ message: 'Wrong code' });

  await User.updateOne(
    { _id: user._id },
    { $set: { verified: true }, $unset: { verifyCodeHash: 1, verifyCodeExpires: 1 } }
  );
  res.json({ token: signToken(user._id), user: toPublic(user, { self: true }) });
});

router.post('/login', async (req, res) => {
  const email = emailOf(req.body.email);
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(String(req.body.password || ''), user.passwordHash));
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' });
  if (!user.verified) return res.status(403).json({ message: 'Verify your email first' });

  res.json({ token: signToken(user._id), user: toPublic(user, { self: true }) });
});

// Password reset: step 1 sends a code (same response whether or not the account exists)
router.post('/forgot', async (req, res) => {
  const user = await User.findOne({ email: emailOf(req.body.email) });
  if (user) {
    const code = newCode();
    await User.updateOne(
      { _id: user._id },
      { $set: { resetCodeHash: await bcrypt.hash(code, 10), resetCodeExpires: new Date(Date.now() + TEN_MIN) } }
    );
    await sendCode(user.email, code, 'reset your password');
  }
  res.json({ message: 'If that account exists, a code was sent' });
});

// Password reset: step 2 sets the new password
router.post('/reset', async (req, res) => {
  const { code, password } = req.body;
  const user = await User.findOne({ email: emailOf(req.body.email) }).select('+resetCodeHash +resetCodeExpires');
  if (!user || !user.resetCodeHash || user.resetCodeExpires < Date.now()) {
    return res.status(400).json({ message: 'Code expired or invalid' });
  }
  if (!(await bcrypt.compare(String(code || ''), user.resetCodeHash))) {
    return res.status(400).json({ message: 'Wrong code' });
  }
  if (!password || password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }
  await User.updateOne(
    { _id: user._id },
    {
      $set: { passwordHash: await bcrypt.hash(password, 10) },
      $unset: { resetCodeHash: 1, resetCodeExpires: 1 },
    }
  );
  res.json({ message: 'Password updated. You can log in now.' });
});

router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: 'Account not found' });
  res.json({ user: toPublic(user, { self: true }) });
});

router.put('/profile', auth, async (req, res) => {
  const editable = ['nickname', 'legalName', 'hideLegalName', 'bio', 'major', 'gradYear', 'courses', 'studyStyles', 'emailNotifications'];
  const update = {};
  editable.forEach((k) => {
    if (req.body[k] !== undefined) update[k] = req.body[k];
  });
  if (update.emailNotifications !== undefined && typeof update.emailNotifications !== 'boolean') {
    return res.status(400).json({ message: 'emailNotifications must be a boolean' });
  }
  if (update.studyStyles !== undefined) {
    if (!Array.isArray(update.studyStyles)) return res.status(400).json({ message: 'studyStyles must be an array' });
    update.studyStyles = update.studyStyles.filter((s) => User.STYLES.includes(s));
  }
  if (update.courses !== undefined && !Array.isArray(update.courses)) {
    return res.status(400).json({ message: 'courses must be an array' });
  }
  const user = await User.findByIdAndUpdate(req.userId, update, { new: true, runValidators: true });
  res.json({ user: toPublic(user, { self: true }) });
});

module.exports = router;
