// Crée une page de paiement Stripe pour un pack de pièces ou une formule premium.
// Variables Vercel nécessaires : STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SITE_URL
const Stripe = require("stripe");

async function sb(path, token) {
  const r = await fetch(process.env.SUPABASE_URL + path, {
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + token },
  });
  return r.json();
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée" });
  try {
    const jwt = (req.headers.authorization || "").replace("Bearer ", "");
    if (!jwt) return res.status(401).json({ error: "Non connecté" });

    // 1. qui est l'utilisateur ? (vérifié par Supabase)
    const u = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + jwt },
    }).then((r) => r.json());
    if (!u || !u.id) return res.status(401).json({ error: "Session invalide" });

    // 2. le prix vient de la base, jamais du navigateur
    const { kind, ref } = req.body || {};
    if (!["pack", "plan"].includes(kind) || typeof ref !== "string") return res.status(400).json({ error: "Demande invalide" });
    const table = kind === "pack" ? "packs" : "plans";
    const rows = await sb(`/rest/v1/${table}?id=eq.${encodeURIComponent(ref)}&active=eq.true&select=*`, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const item = Array.isArray(rows) ? rows[0] : null;
    if (!item) return res.status(404).json({ error: "Article introuvable" });

    const name = kind === "pack" ? `Pack ${item.label} : ${item.coins + item.bonus} pièces` : `Premium ${item.label}`;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const site = process.env.SITE_URL || "https://" + req.headers.host;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: item.price_cents, product_data: { name } } }],
      metadata: { user_id: u.id, kind, ref },
      client_reference_id: u.id,
      success_url: site + "/?paid=1",
      cancel_url: site + "/",
    });
    return res.status(200).json({ url: session.url });
  } catch (e) {
    return res.status(500).json({ error: "Paiement indisponible" });
  }
};
