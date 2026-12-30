// Accès à la base Redis (Upstash), partagé par joueurs.js, staff.js et proposition.js.
// Vercel fournit l'adresse et la clé. Le « _ » du nom évite que ce fichier devienne une page.
const { createHash } = require('crypto');

exports.empreinte = texte => createHash('sha256').update(texte).digest('hex');

exports.redis = async (...commande) => {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const cle = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !cle) throw Error('base non reliée');
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
    body: JSON.stringify(commande),
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw Error('base ' + r.status);
  return (await r.json()).result;
};

exports.NIVEAUX = ['Easy', 'Main', 'Hard', 'Insane', 'Extreme'];
exports.pseudoValide = texte => {
  const pseudo = typeof texte === 'string' ? texte.trim() : '';
  return pseudo && pseudo.length <= 30 && !/[\p{Cc}\p{Zl}\p{Zp}]|https?:|www\.|discord\.gg/iu.test(pseudo) ? pseudo : null;
};
// Rend un pseudo disponible, sauf s'il appartient maintenant à quelqu'un d'autre.
exports.liberer = async (pseudo, id) => {
  if (await exports.redis('HGET', 'pseudos', pseudo) === id) await exports.redis('HDEL', 'pseudos', pseudo);
};
