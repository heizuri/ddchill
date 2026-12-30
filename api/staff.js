// Fonction Vercel : espace staff (/staff). Accepte, refuse ou modifie les inscriptions des joueurs.
// Le code d'accès est dans la variable STAFF_CODE du projet Vercel, jamais dans le code du site.
const { createHmac, timingSafeEqual } = require('crypto');
const { redis, empreinte, NIVEAUX, pseudoValide, liberer } = require('./_base');
const DUREE = 12 * 3600, ESSAIS = 10; // connexion de 12 h ; 10 essais de code par quart d'heure et par connexion internet
const ETATS = ['ok', 'refus'];

const signer = (code, fin) => createHmac('sha256', code).update('staff:' + fin).digest('hex');
// Les empreintes ont toutes la même longueur : la durée de la comparaison ne révèle rien.
const pareil = (a, b) => timingSafeEqual(Buffer.from(empreinte(a)), Buffer.from(empreinte(b)));

// Le cookie est « fin.signature ». Changer STAFF_CODE déconnecte donc tout le monde.
function connecte(req, code) {
  const [, fin, signature] = /(?:^|;\s*)staff=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || '') || [];
  return !!fin && +fin > Date.now() / 1000 && pareil(signature, signer(code, fin));
}
const cookie = (valeur, duree) => `staff=${valeur}; Path=/api/staff; Max-Age=${duree}; HttpOnly; Secure; SameSite=Strict`;

async function liste() {
  const brut = await redis('HGETALL', 'joueurs'), joueurs = [];
  for (let i = 0; i < brut.length; i += 2) {
    const { nickname, level, date, etat = 'ok' } = JSON.parse(brut[i + 1]);
    joueurs.push({ id: brut[i], version: empreinte(brut[i + 1]), nickname, level, date, etat });
  }
  return { joueurs: joueurs.sort((a, b) => b.date - a.date) };
}

async function decider({ id, version, etat, nickname, level }) {
  nickname = pseudoValide(nickname);
  if (typeof id !== 'string' || !ETATS.includes(etat) || !nickname || !NIVEAUX.includes(level)) return [400, 'invalid'];
  const texte = await redis('HGET', 'joueurs', id);
  // Le joueur a changé ou retiré son profil depuis l'affichage : on ne valide pas ce que le staff n'a pas vu.
  if (!texte || empreinte(texte) !== version) return [409, 'change'];
  const ancien = JSON.parse(texte), pseudo = nickname.toLowerCase(), avant = ancien.nickname.toLowerCase();
  const reserve = etat === 'ok' && await redis('HSETNX', 'pseudos', pseudo, id);
  if (etat === 'ok' && !reserve && await redis('HGET', 'pseudos', pseudo) !== id) return [409, 'pris'];
  // Écrit seulement si le profil n'a pas bougé entre-temps, en une seule opération.
  const ecrit = await redis('EVAL', "if redis.call('HGET',KEYS[1],ARGV[1])==ARGV[2] then redis.call('HSET',KEYS[1],ARGV[1],ARGV[3]) return 1 end return 0",
    1, 'joueurs', id, texte, JSON.stringify({ ...ancien, nickname, level, etat }));
  if (!ecrit) {
    if (reserve) await liberer(pseudo, id);
    return [409, 'change'];
  }
  // Un refus rend le pseudo disponible pour son vrai propriétaire.
  if (etat === 'refus' || avant !== pseudo) await liberer(avant, id);
  return [200];
}

async function repondre(req, res) {
  const fin = (status, corps) => res.status(status).json(corps);
  res.setHeader('Cache-Control', 'no-store');
  const code = process.env.STAFF_CODE || '';
  if (code.length < 12) return fin(503, { error: 'unavailable' }); // pas de code, ou trop court : espace fermé
  if (req.method === 'GET') return connecte(req, code) ? fin(200, await liste()) : fin(401, { error: 'connexion' });
  if (req.method !== 'POST') return fin(405, { error: 'method' });
  let origine = '';
  try { origine = new URL(req.headers.origin).host; } catch {}
  if (origine !== req.headers.host) return fin(403, { error: 'origin' });
  let corps;
  try { corps = req.body || {}; } catch { corps = {}; }

  if (corps.action === 'connexion') {
    const compteur = 'staff-essais:' + empreinte(String(req.headers['x-forwarded-for'] || '').split(',')[0]);
    const essais = await redis('INCR', compteur);
    if (essais === 1) await redis('EXPIRE', compteur, 900);
    if (essais > ESSAIS) return fin(429, { error: 'essais' });
    if (typeof corps.code !== 'string' || !pareil(corps.code, code)) return fin(401, { error: 'code' });
    const expire = Math.floor(Date.now() / 1000) + DUREE;
    res.setHeader('Set-Cookie', cookie(expire + '.' + signer(code, expire), DUREE));
    return fin(200, await liste());
  }
  if (corps.action === 'deconnexion') {
    res.setHeader('Set-Cookie', cookie('', 0));
    return fin(200, {});
  }
  if (!connecte(req, code)) return fin(401, { error: 'connexion' });
  const [status, error] = await decider(corps);
  return fin(status, error ? { error } : await liste());
}

module.exports = async (req, res) => {
  try { await repondre(req, res); }
  catch (e) {
    console.error(e.message);
    res.status(503).json({ error: 'unavailable' });
  }
};
