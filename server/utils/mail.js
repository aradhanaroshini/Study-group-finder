// Replace this with a real mailer (e.g. nodemailer + SMTP) for production.
// In development the code is printed to the server console.
function sendCode(to, code, purpose) {
  console.log(`[DEV] Code for ${to} to ${purpose}: ${code}`);
}

module.exports = { sendCode };
