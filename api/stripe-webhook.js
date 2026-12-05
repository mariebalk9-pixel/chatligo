// Stripe appelle cette adresse quand un paiement réussit : on crédite alors les pièces / le premium.
// Variables Vercel nécessaires : STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
const Stripe = require("stripe");

module.exports.config = { api: { bodyParser: false } };

function raw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try {
    event = stripe.webhooks.constructEvent(await raw(req), req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return res.status(400).send("Signature invalide");
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    if (s.payment_status === "paid" && s.metadata && s.metadata.user_id) {
      const r = await fetch(process.env.SUPABASE_URL + "/rest/v1/rpc/grant_purchase", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
        },
        body: JSON.stringify({ p_user: s.metadata.user_id, p_kind: s.metadata.kind, p_ref: s.metadata.ref, p_provider_ref: s.payment_intent || s.id }),
      });
      if (!r.ok) return res.status(500).send("Crédit impossible"); // Stripe réessaiera
    }
  }
  return res.status(200).json({ received: true });
};
module.exports.config = { api: { bodyParser: false } };
