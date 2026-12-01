const nodemailer = require('nodemailer');
const User = require('../models/User');

let cachedTransport;
function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  if (!cachedTransport) {
    const port = Number(process.env.SMTP_PORT) || 587;
    cachedTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      auth: process.env.SMTP_USER ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      } : undefined,
    });
  }
  return cachedTransport;
}

async function sendEmail(to, subject, text) {
  const transport = getTransport();
  if (!transport) {
    console.log(`[DEV EMAIL] To: ${to}\nSubject: ${subject}\n\n${text}`);
    return false;
  }
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
  return true;
}

async function sendCode(to, code, purpose) {
  await sendEmail(to, `Study Group Finder: ${purpose}`, `Your verification code is ${code}. It expires in 10 minutes.`);
}

const dateText = (value) => value ? new Date(value).toLocaleString() : 'Not scheduled';
function changedFields(before, after) {
  const changes = [];
  if (before.title !== after.title) changes.push(`Group: ${before.title} → ${after.title}`);
  if (String(before.startsAt || '') !== String(after.startsAt || '')) {
    changes.push(`Time: ${dateText(before.startsAt)} → ${dateText(after.startsAt)}`);
  }
  const oldLocation = [before.location?.building, before.location?.roomNote].filter(Boolean).join(' · ') || 'Not set';
  const newLocation = [after.location?.building, after.location?.roomNote].filter(Boolean).join(' · ') || 'Not set';
  if (oldLocation !== newLocation) changes.push(`Location: ${oldLocation} → ${newLocation}`);
  if ((before.onlineLink || '') !== (after.onlineLink || '')) {
    changes.push(`Online link: ${after.onlineLink || 'Removed'}`);
  }
  return changes;
}

async function notifyGroupMembers(group, changes, excludedUserId) {
  if (!changes.length) return;
  const memberIds = group.members
    .filter((m) => m.status === 'member' && String(m.user?._id || m.user) !== String(excludedUserId))
    .map((m) => m.user?._id || m.user);
  if (!memberIds.length) return;
  const members = await User.find({ _id: { $in: memberIds }, emailNotifications: { $ne: false } }).select('email nickname');
  const subject = `Study group update: ${group.title}`;
  const body = [
    `Hi,`,
    `A study group you belong to has been updated: ${group.title} (${group.courseCode}).`,
    '',
    ...changes,
    '',
    'Open Study Group Finder to see the latest details.',
  ].join('\n');
  const results = await Promise.allSettled(members.map((member) => sendEmail(member.email, subject, body)));
  results.filter((result) => result.status === 'rejected').forEach((result) => {
    console.error('Group update email failed:', result.reason?.message || result.reason);
  });
}

async function notifyGroupReminder(users, group, body) {
  const results = await Promise.allSettled(users.map((user) => sendEmail(user.email, `Study session reminder: ${group.title}`, body)));
  results.filter((result) => result.status === 'rejected').forEach((result) => {
    console.error('Group reminder email failed:', result.reason?.message || result.reason);
  });
}

function groupChanges(before, after) {
  return changedFields(before, after);
}

module.exports = { sendCode, notifyGroupMembers, notifyGroupReminder, groupChanges };
