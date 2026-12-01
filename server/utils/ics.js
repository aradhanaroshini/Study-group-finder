// Builds a plain RFC 5545 calendar invite for one study session.
const esc = (s) =>
  String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');

const fmt = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function buildIcs(group) {
  const start = new Date(group.startsAt);
  const end = new Date(start.getTime() + 60 * 60 * 1000); // assume 1 hour
  const where =
    [group.location?.building, group.location?.roomNote].filter(Boolean).join(' - ') ||
    group.onlineLink ||
    'Campus';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyGroupFinder//EN',
    'BEGIN:VEVENT',
    `UID:${group._id}@study-group-finder`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(`${group.courseCode} - ${group.title}`)}`,
    `DESCRIPTION:${esc(`Goal: ${group.goal}\n${group.pinnedAnnouncement || ''}`)}`,
    `LOCATION:${esc(where)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

module.exports = { buildIcs };
