const jwt = require('jsonwebtoken');

// Verifies "Authorization: Bearer <token>" and sets req.userId.
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Not signed in' });

  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = String(id);
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

module.exports = auth;
