function configured() {
  return Boolean(process.env.WHATSAPP_BUSINESS_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN);
}

async function createGroup({ subject, description }) {
  if (!configured()) {
    const error = new Error('WhatsApp Groups API is not configured. Add a business phone number ID and access token. It also requires an eligible Official Business Account.');
    error.status = 503;
    throw error;
  }

  const version = process.env.WHATSAPP_API_VERSION || 'v27.0';
  const phoneNumberId = process.env.WHATSAPP_BUSINESS_PHONE_NUMBER_ID;
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/groups`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      subject: subject.slice(0, 128),
      description: description.slice(0, 2048),
      join_approval_mode: 'auto_approve',
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || `WhatsApp API request failed (${response.status})`);
    error.status = 502;
    throw error;
  }
  const id = data.id || data.group_id;
  if (!id) {
    const error = new Error('WhatsApp accepted the request but did not return a group ID. Check the WhatsApp webhook configuration.');
    error.status = 502;
    throw error;
  }
  return { id };
}

module.exports = { configured, createGroup };
