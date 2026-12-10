// Envoie une notification sur le téléphone d'un membre.
// Appelée uniquement par ta base Supabase (en-tête x-push-secret).
// Variables Vercel nécessaires : PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
const webpush = require("web-push");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  if (!process.env.PUSH_SECRET || req.headers["x-push-secret"] !== process.env.PUSH_SECRET) return res.status(401).end();
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  if (!UUID.test(b.user_id || "")) return res.status(400).end();

  webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const H = {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  const r = await fetch(
    process.env.SUPABASE_URL + "/rest/v1/push_subscriptions?select=id,endpoint,p256dh,auth&user_id=eq." + b.user_id,
    { headers: H }
  );
  if (!r.ok) return res.status(500).end();
  const subs = await r.json();
  const payload = JSON.stringify({
    title: String(b.title || "Chatligo").slice(0, 80),
    body: String(b.body || "").slice(0, 160),
    tag: String(b.tag || "chatligo").slice(0, 40),
    url: String(b.url || "/").slice(0, 100),
  });
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
      sent++;
    } catch (e) {
      // téléphone désinscrit : on le retire
      if (e.statusCode === 404 || e.statusCode === 410) {
        await fetch(process.env.SUPABASE_URL + "/rest/v1/push_subscriptions?id=eq." + s.id, { method: "DELETE", headers: H });
      }
    }
  }));
  return res.status(200).json({ sent });
};
