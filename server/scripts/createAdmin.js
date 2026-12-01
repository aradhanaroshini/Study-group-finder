require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { USERNAME_RE, EMAIL_RE } = require('../utils/campus');

async function createAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const username = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!EMAIL_RE.test(email)) throw new Error('Set ADMIN_EMAIL to a valid email address in server/.env');
  if (!USERNAME_RE.test(username)) throw new Error('Set ADMIN_USERNAME to 3-20 lowercase letters, numbers, or underscores');
  if (password.length < 12) throw new Error('Set ADMIN_PASSWORD to a private password of at least 12 characters');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/study_groups');
  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing && (existing.email !== email || existing.username !== username)) {
    throw new Error('ADMIN_EMAIL and ADMIN_USERNAME must belong to the same account');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    existing.role = 'admin';
    existing.verified = true;
    existing.passwordHash = passwordHash;
    await existing.save();
  } else {
    await User.create({ email, username, nickname: 'Administrator', passwordHash, role: 'admin', verified: true, emailNotifications: false });
  }
  console.log(`Admin account ready for ${email}. Sign in at /admin/login.`);
}

createAdmin().catch((err) => {
  console.error('Admin setup failed:', err.message);
  process.exitCode = 1;
}).finally(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
});
