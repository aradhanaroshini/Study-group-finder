const crypto = require('crypto');
const express = require('express');
const StudyGroup = require('../models/StudyGroup');

const router = express.Router();

router.get('/whatsapp', (req, res) => {
  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  const valid = verifyToken && (req.query['hub.mode'] || req.query.hub?.mode) === 'subscribe' && (req.query['hub.verify_token'] || req.query.hub?.verify_token) === verifyToken;
  if (!valid) return res.sendStatus(403);
  res.type('text/plain').send((req.query['hub.challenge'] || req.query.hub?.challenge));
});

router.post('/whatsapp', async (req, res) => {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret || !req.rawBody) return res.sendStatus(503);
  const supplied = req.get('x-hub-signature-256') || '';
  const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(req.rawBody).digest('hex')}`;
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    return res.sendStatus(401);
  }

  for (const entry of req.body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== 'group_lifecycle_update') continue;
      for (const event of change.value?.groups || []) {
        if (event.type !== 'group_create' || !event.group_id) continue;
        if (event.errors?.length) {
          await StudyGroup.updateOne(
            { whatsappGroupId: event.group_id },
            { $set: { whatsappStatus: 'failed' } }
          );
          continue;
        }
        if (event.invite_link) {
          await StudyGroup.updateOne(
            { whatsappGroupId: event.group_id },
            { $set: { whatsappInviteLink: event.invite_link, whatsappStatus: 'ready' } }
          );
        }
      }
    }
  }
  res.sendStatus(200);
});

module.exports = router;
