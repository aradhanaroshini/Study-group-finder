// Fills the database with sample data.  Run: npm run seed
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const StudyGroup = require('./models/StudyGroup');
const Message = require('./models/Message');
const Beacon = require('./models/Beacon');
const Report = require('./models/Report');
const ModerationLog = require('./models/ModerationLog');
const Notification = require('./models/Notification');

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/study_groups');
  await Promise.all([User, StudyGroup, Message, Beacon, Report, ModerationLog, Notification].map((M) => M.deleteMany({})));

  const passwordHash = await bcrypt.hash('password123', 10);
  const [arjun, priya] = await User.create([
    {
      username: 'arjun_cs27',
      email: 'arjun@uni.ac.in',
      passwordHash,
      nickname: 'Arjun',
      legalName: 'Arjun Mehta',
      hideLegalName: false,
      major: 'CSE (Data Science)',
      gradYear: 2027,
      courses: ['CS 101', 'MA 204'],
      studyStyles: ['Whiteboard Problem-Solving', 'Exam Prep'],
      verified: true,
      sessionsAttended: 3,
    },
    {
      username: 'priya_dev',
      email: 'priya@uni.ac.in',
      passwordHash,
      nickname: 'Ace',
      legalName: 'Priya Nair',
      hideLegalName: true,
      major: 'CSE (Data Science)',
      gradYear: 2027,
      courses: ['CS 101'],
      studyStyles: ['Flashcard Quizzing'],
      verified: true,
      sessionsAttended: 5,
    },
  ]);

  const group = await StudyGroup.create({
    title: 'DSA Problem Set Night',
    courseCode: 'cs101', // normalized to "CS 101" by the model
    professor: 'Dr. Rao',
    goal: 'Problem Set',
    host: arjun._id,
    joinMode: 'instant',
    maxSpots: 5,
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    location: { building: 'Library Floor 2', roomNote: 'Table 14' },
    pinnedAnnouncement: 'Bring your laptop. We start with Problem Set 3.',
    resources: [{ title: 'Lecture notes', url: 'https://docs.google.com', kind: 'Google Docs' }],
    members: [
      { user: arjun._id, status: 'member' },
      { user: priya._id, status: 'member' },
    ],
    availability: [{ user: arjun._id, day: 1, hour: 18 }],
  });

  await Message.create({
    group: group._id,
    author: priya._id,
    body: '@arjun_cs27 are we starting with the heap questions?',
    mentions: ['arjun_cs27'],
  });

  await Beacon.create({
    author: priya._id,
    course: 'CS 101',
    location: 'Library 2nd Floor',
    seatsOpen: 2,
    note: 'Studying Data Structures until 6 PM',
    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });

  console.log('Seed complete. Log in with arjun@uni.ac.in or priya@uni.ac.in, password: password123');
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
