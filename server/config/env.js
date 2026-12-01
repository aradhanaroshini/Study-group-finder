const required = ['JWT_SECRET'];

function loadConfig() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variable${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Create server/.env from server/.env.example and set JWT_SECRET to a random value of at least 32 characters.`);
  }
  if (process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long. Generate one with: openssl rand -hex 32');
  }

  return {
    port: Number(process.env.PORT) || 5001,
    mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/study_groups',
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  };
}

module.exports = { loadConfig };
