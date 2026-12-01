const User = require('../models/User');

async function adminOnly(req, res, next) {
  const user = await User.findById(req.userId).select('role');
  if (!user || user.role !== 'admin') return res.status(403).json({ message: 'Administrator access required' });
  next();
}

module.exports = adminOnly;
