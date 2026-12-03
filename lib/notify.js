/* Owner alerts by email (Resend) when configured, always in the server log. */
async function alertOwner(subject, text) {
  console.log('[owner alert] ' + subject + '\n' + text);
  const key = process.env.RESEND_API_KEY, to = process.env.OWNER_EMAIL;
  if (!key || !to) return;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Had to be there <onboarding@resend.dev>', to: [to], subject: '[Had to be there] ' + subject, text })
    });
    if (!r.ok) console.error('[notify] resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
  } catch (e) { console.error('[notify]', e.message); }
}
module.exports = { alertOwner };
