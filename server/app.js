require('express-async-errors');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const groupRoutes = require('./routes/groups');
const beaconRoutes = require('./routes/beacons');
const reportRoutes = require('./routes/reports');
const { notFound, errorHandler } = require('./middleware/errors');
const webhookRoutes = require('./routes/webhooks');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');

function createApp({ clientUrl }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientUrl }));
  app.use(express.json({
    limit: '100kb',
    verify: (req, res, buffer) => { req.rawBody = Buffer.from(buffer); },
  }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/beacons', beaconRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
