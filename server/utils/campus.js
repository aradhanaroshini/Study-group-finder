// Campus email + username rules, shared by models and routes.
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function allowedDomains() {
  return (process.env.CAMPUS_EMAIL_DOMAINS || '.edu,.ac.in')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

function isCampusEmail(email = '') {
  const e = String(email).trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return false;
  if (e.indexOf('@') !== at || e.length > 254 || /\s/.test(e)) return false;
  const host = e.slice(at + 1);
  if (!host || host.startsWith('.') || host.endsWith('.')) return false;
  return allowedDomains().some((d) => host === d.replace(/^\./, '') || host.endsWith(d));
}

module.exports = { USERNAME_RE, EMAIL_RE, isCampusEmail };
