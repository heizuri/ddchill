// Fonction Vercel : le répertoire des joueurs, gardé dans une base Redis (Upstash) reliée au projet.
// joueurs : empreinte du jeton du navigateur -> profil. pseudos : pseudo en minuscules -> même empreinte.
// etat : « attente » (invisible), « ok » (affiché) ou « refus ». Le staff décide sur /staff (api/staff.js).
// Un profil sans etat date d'avant la validation : il reste affiché.
const { redis, empreinte, NIVEAUX, pseudoValide, liberer } = require('./_base');
const MAX_JOUEURS = 2000, MAX_PAR_JOUR = 20;

async function liste() {
  const profils = (await redis('HVALS', 'joueurs')).map(p => JSON.parse(p)).filter(p => (p.etat || 'ok') === 'ok');
  return { players: profils.sort((a, b) => a.date - b.date).map(({ nickname, level }) => ({ nickname, level })) };
}

async function repondre(req, res) {
  const fin = (status, corps) => res.status(status).json(corps);
  if (req.method === 'GET') {
    // Vercel garde la réponse 15 secondes : la base n'est pas relue pour chaque visiteur.
    const corps = await liste();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15');
    return fin(200, corps);
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST' && req.method !== 'DELETE') return fin(405, { error: 'method' });
  let origine = '';
  try { origine = new URL(req.headers.origin).host; } catch {}
  if (origine !== req.headers.host) return fin(403, { error: 'origin' });

  let corps;
  try { corps = req.body || {}; } catch { corps = {}; }
  if (!/^[0-9a-f]{64}$/.test(corps.token)) return fin(400, { error: 'invalid' });
  const id = empreinte(corps.token);
  const texte = await redis('HGET', 'joueurs', id), ancien = texte && JSON.parse(texte);
  if (ancien && !ancien.etat) ancien.etat = 'ok';
  // Le joueur demande seulement où en est son inscription.
  if (corps.lire === true) return fin(200, ancien ? { etat: ancien.etat, nickname: ancien.nickname, level: ancien.level } : { etat: null });

  const compteur = 'limite:' + empreinte(new Date().toISOString().slice(0, 10) + String(req.headers['x-forwarded-for'] || '').split(',')[0]);
  const essais = await redis('INCR', compteur);
  if (essais === 1) await redis('EXPIRE', compteur, 86400);
  if (essais > MAX_PAR_JOUR) return fin(429, { error: 'Trop de modifications aujourd\'hui. Réessaie demain.' });

  if (req.method === 'DELETE') {
    if (ancien) {
      await redis('HDEL', 'joueurs', id);
      await liberer(ancien.nickname.toLowerCase(), id);
    }
    return fin(200, await liste());
  }

  const nickname = pseudoValide(corps.nickname);
  if (!nickname || !NIVEAUX.includes(corps.level)) return fin(400, { error: 'invalid' });
  // Rien n'a changé : la décision du staff reste. Tout changement repasse par lui.
  if (ancien && ancien.nickname === nickname && ancien.level === corps.level) return fin(200, { ...await liste(), etat: ancien.etat });
  if (!ancien && await redis('HLEN', 'joueurs') >= MAX_JOUEURS) return fin(409, { error: 'full' });
  // HSETNX réserve le pseudo d'un seul coup : deux joueurs ne peuvent pas le prendre en même temps.
  const pseudo = nickname.toLowerCase();
  if (!await redis('HSETNX', 'pseudos', pseudo, id) && await redis('HGET', 'pseudos', pseudo) !== id) return fin(409, { error: 'Ce pseudo est déjà inscrit.' });
  await redis('HSET', 'joueurs', id, JSON.stringify({ nickname, level: corps.level, date: ancien ? ancien.date : Date.now(), etat: 'attente' }));
  if (ancien && ancien.nickname.toLowerCase() !== pseudo) await liberer(ancien.nickname.toLowerCase(), id);
  return fin(200, { ...await liste(), etat: 'attente' });
}

module.exports = async (req, res) => {
  try { await repondre(req, res); }
  catch (e) {
    console.error(e.message);
    res.status(503).json({ error: 'unavailable' });
  }
};
