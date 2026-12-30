// Commun aux cinq versions : en-tête, sélecteur de version, compteurs Discord, petits calculs.
const VERSIONS=[['roue','La planète'],['map','La map'],['vedette','Le tee vedette'],['canettes','Les canettes'],['rose','L’aplat rose']];
const DISCORD='https://discord.gg/ddchill',NOVA='https://discord.gg/63gK7bT6c';
// ?calme dans l'adresse force le mode sans animation, pour le tester.
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('calme');
document.documentElement.classList.toggle('calme',calme);
const borne=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,part=(p,a,b)=>borne((p-a)/(b-a)),lisse=t=>t*t*(3-2*t);

document.body.insertAdjacentHTML('afterbegin',`<header class="tete"><a class="marque" href="/"><img src="/assets/favicon.png" alt="" width="36" height="36">DDChill</a><nav aria-label="Navigation"><a href="/#kogStats">Stats KoG</a><a href="/#joueurs">Joueurs</a><a href="/#events">Événements</a></nav><a class="bouton" href="${DISCORD}">Discord</a></header>`);
{
  const ici=location.pathname.split('/').pop().replace('.html','');
  document.body.insertAdjacentHTML('beforeend',`<nav class="choix" aria-label="Choisir une version">${VERSIONS.map(([f,n],i)=>`<a href="/versions/${f}.html" title="${n}" aria-label="Version ${i+1} : ${n}" ${f===ici?'aria-current="page"':''}>${i+1}</a>`).join('')}<a href="/versions/index.html">Comparer</a></nav>`);
}
fetch('https://discord.com/api/v10/invites/ddchill?with_counts=true').then(r=>r.ok?r.json():Promise.reject()).then(d=>{
  const n=v=>v.toLocaleString('fr-FR');
  document.querySelectorAll('.compteurs').forEach(e=>e.textContent=`${n(d.approximate_member_count)} membres, ${n(d.approximate_presence_count)} en ligne`);
}).catch(()=>{}); // sans réponse de Discord, la ligne reste vide
