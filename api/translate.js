// Traduction automatique des messages (DeepL). Variables Vercel : DEEPL_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// DEEPL_PLAN=pro si vous avez le forfait payant (sinon la formule gratuite est utilisée : 500 000 caractères par mois).
const TARGETS = { fr: "FR", en: "EN-GB", es: "ES", de: "DE", it: "IT", pt: "PT-PT", ar: "AR", tr: "TR", ru: "RU", nl: "NL", pl: "PL", ro: "RO", zh: "ZH", ja: "JA" };

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée" });
  try {
    if (!process.env.DEEPL_API_KEY) return res.status(503).json({ error: "Traduction non configurée" });
    const jwt = (req.headers.authorization || "").replace("Bearer ", "");
    const u = jwt && await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + jwt },
    }).then((r) => r.json());
    if (!u || !u.id) return res.status(401).json({ error: "Non connecté" });

    const { text, target } = req.body || {};
    if (typeof text !== "string" || !text.trim() || text.length > 500 || !TARGETS[target]) return res.status(400).json({ error: "Demande invalide" });
    const host = process.env.DEEPL_PLAN === "pro" ? "api.deepl.com" : "api-free.deepl.com";
    const r = await fetch(`https://${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: "DeepL-Auth-Key " + process.env.DEEPL_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ text: [text], target_lang: TARGETS[target] }),
    });
    if (!r.ok) return res.status(502).json({ error: "Traduction indisponible" });
    const d = await r.json();
    const t = d.translations && d.translations[0];
    return res.status(200).json({ text: t.text, detected: (t.detected_source_language || "").toLowerCase() });
  } catch (e) {
    return res.status(500).json({ error: "Traduction indisponible" });
  }
};
