const jwt = require('jsonwebtoken');
const StudyGroup = require('../models/StudyGroup');
const Message = require('../models/Message');
const User = require('../models/User');

// In-memory presence: groupId -> Map(userId -> { nickname, count })
// (count handles the same user with several open tabs)
const presence = new Map();

function track(groupId, userId, nickname, delta) {
  if (!presence.has(groupId)) presence.set(groupId, new Map());
  const members = presence.get(groupId);
  const current = members.get(userId) || { nickname, count: 0 };
  current.count += delta;
  if (nickname) current.nickname = nickname;
  if (current.count <= 0) members.delete(userId);
  else members.set(userId, current);
}

const onlineList = (groupId) =>
  [...(presence.get(groupId)?.entries() || [])].map(([id, v]) => ({ id, nickname: v.nickname }));

function broadcastPresence(io, groupId) {
  io.to(`group:${groupId}`).emit('group:presence', { groupId, list: onlineList(groupId) });
}

module.exports = function registerChat(io) {
  // Authenticate every socket with the same JWT used by the REST API
  io.use((socket, next) => {
    try {
      const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      socket.userId = String(id);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.joinedGroups = new Set();

    socket.on('group:join', async ({ groupId }, ack) => {
      const group = await StudyGroup.findById(groupId).lean();
      const isMember = group && !['flagged', 'removed'].includes(group.moderationStatus) && group.members.some((m) => String(m.user) === socket.userId && m.status === 'member');
      if (!isMember) return ack?.({ error: 'Not a member of this group' });

      const user = await User.findById(socket.userId).select('nickname');
      socket.join(`group:${groupId}`);
      socket.joinedGroups.add(groupId);
      track(groupId, socket.userId, user?.nickname, +1);
      broadcastPresence(io, groupId);

      const history = await Message.find({ group: groupId })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('author', 'nickname username')
        .lean();
      ack?.({ history: history.reverse(), online: onlineList(groupId) });
    });

    socket.on('group:message', async ({ groupId, body }, ack) => {
      const text = String(body || '').trim().slice(0, 1000);
      if (!text || !socket.joinedGroups.has(groupId)) return ack?.({ error: 'Cannot send that message' });

      const group = await StudyGroup.findById(groupId).select('moderationStatus');
      if (!group || ['flagged', 'removed'].includes(group.moderationStatus)) {
        return ack?.({ error: 'This group is unavailable while it is under moderation' });
      }

      // @mentions: @username tokens, stored lowercase
      const mentions = [...new Set((text.match(/@[a-z0-9_]{3,20}/gi) || []).map((m) => m.slice(1).toLowerCase()))];
      const message = await Message.create({ group: groupId, author: socket.userId, body: text, mentions });
      await message.populate('author', 'nickname username');

      io.to(`group:${groupId}`).emit('group:message', message);
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      for (const groupId of socket.joinedGroups) {
        track(groupId, socket.userId, null, -1);
        broadcastPresence(io, groupId);
      }
    });
  });
};
