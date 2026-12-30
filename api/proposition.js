// Fonction Vercel : envoie une idée du site dans un salon Discord.
// Le lien secret du salon (webhook) est dans la variable DISCORD_WEBHOOK_URL, jamais dans le code.
const { redis, empreinte } = require('./_base');
const SITE = 'https://ddchill-heizuri.vercel.app';
const TYPES = {
  event: { nom: 'Événement', icone: '🎉', couleur: 0xe0329f },
  improvement: { nom: 'Amélioration', icone: '🔧', couleur: 0x4f8cff },
  other: { nom: 'Autre idée', icone: '💡', couleur: 0xf5b942 }
};
const MAX_IMAGES = 4, MAX_OCTETS = 750000; // par image ; Vercel refuse les envois de plus de 4,5 Mo
const brut = texte => texte.replace(/\s+/g, ' ').replace(/[\\*_~`|#>[\]()<-]/g, '\\$&'); // pas de mise en forme
const LIEN = /https?:|www\.|discord\.gg/i;
const ATTENTE = 60, MAX_PAR_JOUR = 5; // secondes entre deux idées (js/propositions.js affiche le même délai), idées par jour

// Réserve le droit d'envoyer, dans la base partagée : recharger la page ou cliquer vite n'y change rien.
// Renvoie la raison du refus, ou une fonction qui annule la réservation si Discord ne répond pas.
async function reserver(ip, title, description) {
  const jour = new Date().toISOString().slice(0, 10);
  const attente = 'idee-attente:' + empreinte(jour + ip), compteur = 'idee-jour:' + empreinte(jour + ip);
  const doublon = 'idee-doublon:' + empreinte((title + '\n' + description).toLowerCase().replace(/\s+/g, ' '));
  if (+await redis('GET', compteur) >= MAX_PAR_JOUR) return 'limit';
  // SET NX ne réussit qu'une fois : de plusieurs envois au même instant, un seul passe.
  if (!await redis('SET', attente, 1, 'NX', 'EX', ATTENTE)) return 'attente';
  if (!await redis('SET', doublon, 1, 'NX', 'EX', 86400)) { await redis('DEL', attente); return 'doublon'; }
  await redis('INCR', compteur);
  await redis('EXPIRE', compteur, 86400);
  return async () => { await redis('DEL', attente, doublon); await redis('DECR', compteur); };
}
module.exports = async (req, res) => {
  const fin = (status, corps) => res.status(status).json(corps);
  if (req.method !== 'POST') return fin(405, { error: 'method' });
  let origine = '';
  try { origine = new URL(req.headers.origin).host; } catch {}
  if (origine !== req.headers.host) return fin(403, { error: 'origin' });
  const salon = process.env.DISCORD_WEBHOOK_URL;
  if (!salon) return fin(503, { error: 'unavailable' });

  let corps;
  try { corps = req.body || {}; } catch { return fin(400, { error: 'invalid' }); }
  const texte = (cle, max) => {
    const v = typeof corps[cle] === 'string' ? corps[cle].trim() : '';
    return v && v.length <= max && !LIEN.test(v) ? v : null;
  };
  const pseudo = texte('pseudo', 32), title = texte('title', 80), description = texte('description', 500);
  const type = Object.hasOwn(TYPES, corps.kind) && TYPES[corps.kind];
  const date = /^\d{4}-\d{2}-\d{2}$/.test(corps.date) ? corps.date : '';
  // Le site convertit toujours en JPEG : tout autre fichier est refusé.
  const recues = corps.images === undefined ? [] : corps.images;
  if (!Array.isArray(recues) || recues.length > MAX_IMAGES) return fin(400, { error: 'invalid' });
  const images = recues.map(i => Buffer.from(typeof i === 'string' ? i : '', 'base64'));
  if (images.some(i => i.length > MAX_OCTETS || i[0] !== 0xff || i[1] !== 0xd8 || i[2] !== 0xff)) return fin(400, { error: 'invalid' });
  if (!pseudo || !title || !description || !type || (corps.kind === 'event' && isNaN(Date.parse(date)))) return fin(400, { error: 'invalid' });
  let annuler;
  try { annuler = await reserver(String(req.headers['x-forwarded-for'] || '').split(',')[0], title, description); }
  catch (e) { console.error(e.message); return fin(503, { error: 'unavailable' }); } // sans la base, pas de protection : on refuse
  if (typeof annuler === 'string') return fin(429, { error: annuler });

  // Tout est dans la description : les titres « # » y sont bien plus grands que les champs d'un embed.
  const jour = date && `<t:${Date.parse(date + 'T12:00Z') / 1000}:D>`; // Discord l'écrit dans la langue de chacun
  const lignes = [`### ${type.icone} ${type.nom}`, `# ${brut(title)}`, description, '', `### 👤 ${brut(pseudo)}`];
  if (jour) lignes.push(`### 📅 ${jour}`);
  const embeds = [{ url: SITE, color: type.couleur, description: lignes.join('\n'), footer: { text: 'Vote avec 👍 ou 👎 · Envoyé depuis le site DDChill' } }];
  // Des embeds avec la même url sont affichés ensemble : leurs images forment une galerie.
  images.forEach((_, i) => { embeds[i] = { url: SITE, ...embeds[i], image: { url: `attachment://idee-${i + 1}.jpg` } }; });
  try {
    const poster = sujet => {
      const envoi = new FormData();
      envoi.append('payload_json', JSON.stringify({ ...sujet, username: 'Idées DDChill', avatar_url: SITE + '/assets/logo-discord.png', allowed_mentions: { parse: [] }, embeds }));
      images.forEach((image, i) => envoi.append(`files[${i}]`, new Blob([image], { type: 'image/jpeg' }), `idee-${i + 1}.jpg`));
      return fetch(salon, { method: 'POST', body: envoi, signal: AbortSignal.timeout(20000) });
    };
    // Un salon forum demande un sujet, un salon normal le refuse : on essaie les deux.
    let r = await poster({ thread_name: `${type.icone} ${title}` });
    if (r.status === 400) r = await poster();
    if (!r.ok) throw Error('discord ' + r.status);
  } catch (e) {
    console.error(e.name === 'Error' ? e.message : e.name); // pas l'adresse du salon dans les journaux
    await annuler().catch(() => {});
    return fin(502, { error: 'unavailable' });
  }
  return fin(200, { ok: true });
};
