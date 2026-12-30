(()=>{
// Statistiques d'un joueur, sur le site de son choix :
// - RavenKoG : sa page est intégrée. Il refuse les appels d'autres sites, donc impossible de savoir
//   d'ici s'il a trouvé le joueur : le choix des sites reste toujours affiché.
// - DDStats : ses données sont publiques (CORS ouvert), on les affiche nous-mêmes, heures comprises.
// - KoG.tw : interdit l'intégration et les appels, on ouvre sa page dans un nouvel onglet.
// Utilise tr(), siteLanguage et collectTexts(), définis dans index.html.
const section=document.createElement('section');
section.className='section kog-stats';
section.id='kogStats';
section.innerHTML=`<h2>Stats KoG</h2><p class="section-intro">Points, maps et heures de jeu. Tape ton pseudo, puis choisis le site.</p>
<form id="kogSearch" class="kog-search"><input id="kogPlayer" translate="no" dir="auto" placeholder="Pseudo KoG" aria-label="Pseudo KoG" maxlength="32" autocomplete="off" required><button class="btn primary" type="submit">Rechercher</button></form>
<div id="kogResult" hidden>
<p id="kogStatus" class="kog-status" role="status"></p>
<div class="kog-sites" role="group" aria-labelledby="kogStatus">
<button type="button" data-site="raven"><b translate="no">RavenKoG</b><span>Points et maps KoG</span></button>
<button type="button" data-site="ddstats"><b translate="no">DDStats</b><span id="kogHeures"></span></button>
<a id="kogTw" target="_blank" rel="noopener"><b translate="no">KoG.tw ↗</b><span>Site officiel, en travaux en ce moment</span></a>
</div>
<div id="kogRaven"><p class="kog-aide">Rien ne s'affiche ? Vérifie les majuscules du pseudo ou essaie DDStats.</p><div id="kogFrame" class="kog-frame"></div><a id="ravenLink" class="btn outline" target="_blank" rel="noopener">Voir sur RavenKoG</a></div>
<div id="kogDdstats" hidden></div>
</div>`;
document.querySelector('main').append(section);
collectTexts(section);

const $=id=>document.getElementById(id);
let joueur='',site='raven',stats=null; // stats : null = recherche, 'absent', 'panne' ou les données DDStats
function el(nom,classe,texte){const e=document.createElement(nom);if(classe)e.className=classe;if(texte!==undefined)e.textContent=texte;return e;}
const nombre=n=>new Intl.NumberFormat(siteLanguage).format(n);
const date=texte=>new Date(texte+'T12:00').toLocaleDateString(siteLanguage,{day:'numeric',month:'long',year:'numeric'});
const heures=s=>'≈ '+nombre(Math.round((s||0)/3600))+' h';

function panneau(){
  const zone=$('kogDdstats'),lien=el('a','btn outline',tr('Voir tout sur DDStats'));
  lien.href='https://ddstats.tw/player/'+encodeURIComponent(joueur);lien.target='_blank';lien.rel='noopener';
  if(!stats||typeof stats==='string'){
    zone.replaceChildren(el('p','kog-aide',tr({absent:'DDStats ne connaît pas ce pseudo. Vérifie les majuscules, les espaces et les symboles.',panne:'DDStats ne répond pas. Réessaie plus tard.'}[stats]||'Recherche sur DDStats…')));
    return;
  }
  const activite=stats.general_activity||{},mois=new Date().toISOString().slice(0,7),points=stats.points?.points?.Total;
  const gores=stats.most_played_gametypes?.find(t=>t.key==='Gores'),ceMois=stats.playtime_per_month?.find(m=>m.year_month===mois);
  const chiffres=el('dl','kog-chiffres');
  for(const [titre,valeur] of [
    ['Temps de jeu total',heures(activite.total_seconds_played)],
    ['Sur les serveurs Gores',heures(gores?.seconds_played)],
    ['Ce mois-ci',heures(ceMois?.seconds_played)],
    ['Points DDNet',nombre(points?.points||0)]
  ]){const bloc=el('div');bloc.append(el('dt','',tr(titre)),el('dd','',valeur));chiffres.append(bloc);}
  zone.replaceChildren(chiffres);
  const cartes=(stats.most_played_maps||[]).slice(0,5);
  if(cartes.length){
    const liste=el('ol','kog-maps');
    for(const m of cartes){const li=el('li'),nom=el('bdi','',m.map_name);nom.translate=false;li.append(nom,el('span','',heures(m.seconds_played)));liste.append(li);}
    zone.append(el('h3','',tr('Maps les plus jouées')),liste);
  }
  const depuis=activite.start_of_playtime?' '+tr('Temps compté depuis le')+' '+date(activite.start_of_playtime).replace(/\.$/,'')+'.':'';
  zone.append(el('p','kog-aide',tr('Heures approximatives, relevées par DDStats.')+depuis),lien);
}
function render(){
  if(!joueur)return;
  $('kogStatus').textContent=tr('Où veux-tu voir les stats de {nom} ?').replace('{nom}',()=>joueur);
  $('kogHeures').textContent=stats===null?tr('Recherche…'):stats==='absent'?tr('Pseudo introuvable'):stats==='panne'?tr('Ne répond pas'):heures(stats.general_activity?.total_seconds_played)+' '+tr('de jeu');
  for(const b of section.querySelectorAll('[data-site]'))b.setAttribute('aria-pressed',b.dataset.site===site);
  $('kogRaven').hidden=site!=='raven';$('kogDdstats').hidden=site!=='ddstats';
  panneau();
}

$('kogSearch').addEventListener('submit',async e=>{
  e.preventDefault();
  const nom=$('kogPlayer').value.trim();if(!nom)return;
  joueur=nom;stats=null;
  const url='https://ravenkog.com/players/'+encodeURIComponent(nom);
  // Un cadre neuf à chaque recherche, pour ne pas remplir l'historique du navigateur.
  const frame=document.createElement('iframe');
  frame.title='RavenKoG';
  // Sans allow-top-navigation : la page intégrée ne peut pas quitter le site DDChill.
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
  frame.src=url;
  $('kogFrame').replaceChildren(frame);
  $('ravenLink').href=url;
  $('kogTw').href='https://kog.tw/#p=players&player='+encodeURIComponent(nom);
  $('kogResult').hidden=false;
  render();
  let recu;
  try{
    const r=await fetch('https://ddstats.tw/player/json?player='+encodeURIComponent(nom),{signal:AbortSignal.timeout(20000)});
    recu=r.status===404?'absent':r.ok?await r.json():'panne';
  }catch{recu='panne';}
  if(joueur!==nom)return; // une autre recherche a été lancée entre-temps
  stats=recu;render();
});
section.querySelector('.kog-sites').addEventListener('click',e=>{
  const b=e.target.closest('[data-site]');if(b){site=b.dataset.site;render();}
});
$('siteLanguage').addEventListener('change',render);
})();
