require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const { createApp } = require('./app');
const { loadConfig } = require('./config/env');
const registerChat = require('./sockets/chat');

async function start() {
  const config = loadConfig();
  await mongoose.connect(config.mongoUri);
  const app = createApp(config);
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: config.clientUrl } });
  app.set('io', io);
  registerChat(io);

  server.listen(config.port, () => {
    console.log(`API + sockets on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received; closing server`);
    io.close();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Server startup failed:', err.message);
  process.exit(1);
});
