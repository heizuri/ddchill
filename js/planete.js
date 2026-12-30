(()=>{
// La planète de l'accueil : la roue sert de menu, le tee du milieu présente la catégorie.
// Pose aussi data-astre sur body : js/tees.js y lit quel tee se promène dans la page.
// À charger après js/pages.js. Utilise tr(), défini dans index.html.
const PAGES=[
  {id:'kogStats',nom:'Stats KoG',texte:'Tape ton pseudo et retrouve tes points, tes maps terminées et tes difficultés.'},
  {id:'joueurs',nom:'Joueurs',texte:'La liste des membres de DDChill. Ajoute ton profil pour y apparaître.'},
  {id:'events',nom:'Événements',texte:'Sessions, challenges et soirées vocal. Propose aussi ta propre idée.'},
  {id:'partenaire',nom:'Partenaires',texte:'Les projets amis de DDChill. Tu en as un aussi ? Parle-nous-en.'}
];
const PLACES=20; // 360° / 18° (angle repris dans css/planete.css) ; le nombre de pages doit le diviser
// Les tees se suivent dans cet ordre, quelle que soit la page : les trois visibles sont toujours différents.
const TEES=['renard','ours','renard-gris'];
const $=id=>document.getElementById(id),scene=$('planete'),places=[],mod=(n,m)=>((n%m)+m)%m;
let tour=0,x0=null,glisse=false;

for(let i=0;i<PLACES;i++){
  const place=document.createElement('div');
  place.className='place';place.style.setProperty('--i',i);
  // Les flèches et le lien suffisent au clavier : les tees sont un raccourci à la souris.
  place.innerHTML=`<button type="button" tabindex="-1" aria-hidden="true"><img class="yeux" alt="" width="960" height="960" draggable="false"><img class="rit" alt="" width="960" height="960" draggable="false"></button>`;
  place.firstChild.addEventListener('click',()=>{
    if(glisse)return;
    const ecart=mod(i-mod(tour,PLACES)+PLACES/2,PLACES)-PLACES/2;
    if(ecart)aller(ecart);
    else balancer(i);
  });
  $('roue').append(place);places.push(place);
}

// Les trois tees visibles se tournent et se penchent doucement vers la souris (transitions dans css/planete.css).
let souris=null,attente=0;
function regarder(){
  attente=0;
  for(const p of places){
    const ecart=Math.abs(mod(places.indexOf(p)-mod(tour,PLACES)+PLACES/2,PLACES)-PLACES/2),b=p.firstChild;
    if(!souris||calme()||ecart>1){b.style.translate=b.style.rotate='';if(ecart>1||calme())p.classList.remove('droite');continue;}
    if(vol?.place===p)continue;
    const r=p.getBoundingClientRect(),dx=souris.x-r.left-r.width/2,k=Math.max(-1,Math.min(1,dx/(innerWidth*.4)));
    b.style.translate=`${k*16}px`;b.style.rotate=`${k*7}deg`;
    if(Math.abs(dx)>30)p.classList.toggle('droite',dx>0);
  }
}
addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||document.body.dataset.page!=='accueil')return;
  souris={x:e.clientX};attente||=requestAnimationFrame(regarder);
},{passive:true});
document.documentElement.addEventListener('pointerleave',()=>{souris=null;regarder();});

// De loin en loin, un des trois tees visibles sourit ou se balance au grappin (mouvement : js/balancement.js).
const chaine=$('grappin'),calme=()=>document.body.classList.contains('no-motion');
let vol=null;
function balancer(i){
  if(vol||calme())return;
  const place=places[i],bouton=place.firstChild,cadre=scene.getBoundingClientRect(),r=place.getBoundingClientRect();
  const x=r.left+r.width/2-cadre.left,y=r.top+r.height/2-cadre.top,geste=balancement(x,y,-6,Math.min(120,cadre.width*.13));
  const pente=(mod(i-mod(tour,PLACES)+PLACES/2,PLACES)-PLACES/2)*Math.PI/10,c=Math.cos(pente),n=Math.sin(pente),debut=performance.now();
  vol={place,bouton,image:0};
  bouton.style.animation='none';bouton.style.transformOrigin='50% 50%';
  chaine.style.top='-6px';
  const image=now=>{
    const t=Math.max(0,(now-debut)/1000);
    if(t>geste.duree)return lacher();
    const e=geste.etat(t),dx=e.x-x,dy=e.y-y;
    // La place est déjà inclinée par la roue : on repasse dans son repère.
    bouton.style.transform=`translate(${dx*c+dy*n}px,${dy*c-dx*n}px) rotate(${(-e.angle*.85-pente)*e.fondu}rad)`;
    chaine.hidden=false;chaine.style.left=e.ax+'px';chaine.style.height=e.longueur+'px';
    chaine.style.transform=`rotate(${-e.angle}rad)`;chaine.style.clipPath=`inset(${(1-e.sortie)*100}% 0 0 0)`;
    place.classList.toggle('sourit',e.fondu>.3);
    vol.image=requestAnimationFrame(image);
  };
  vol.image=requestAnimationFrame(image);
}
function lacher(){
  if(!vol)return;
  const {place,bouton,image}=vol;vol=null;
  cancelAnimationFrame(image);chaine.hidden=true;place.classList.remove('sourit');
  bouton.style.transition='transform .6s cubic-bezier(.45,0,.15,1)';bouton.style.transform='none';
  setTimeout(()=>{if(vol?.bouton!==bouton)bouton.style.cssText='';},620);
}
// Une petite scène toutes les 35 à 75 secondes, jamais deux fois de suite avec le même tee.
let dernier=-1;
function plusTard(){setTimeout(()=>{
  plusTard();
  if(vol||calme()||x0!==null||document.hidden||document.body.dataset.page!=='accueil'||scrollY>scene.offsetHeight*.5||document.querySelector('dialog[open]'))return;
  const choix=[-1,0,1].map(d=>mod(tour+d,PLACES)).filter(i=>i!==dernier);
  dernier=choix[Math.floor(Math.random()*choix.length)];
  if(Math.random()<.6||dernier===mod(tour,PLACES))balancer(dernier);
  else{const p=places[dernier];p.classList.add('sourit');setTimeout(()=>p.classList.remove('sourit'),2600);}
},35000+Math.random()*40000);}
plusTard();
function textes(){
  const page=PAGES[mod(tour,PAGES.length)];
  $('ficheNom').textContent=tr(page.nom);$('ficheTexte').textContent=tr(page.texte);
  $('ficheLien').textContent=tr('Ouvrir');$('ficheLien').setAttribute('aria-label',`${tr('Ouvrir')} : ${tr(page.nom)}`);$('ficheLien').href='#'+page.id;
  $('avant').setAttribute('aria-label',tr('Catégorie précédente'));$('apres').setAttribute('aria-label',tr('Catégorie suivante'));
  // Autour de la planète, répété assez de fois pour remplir le cercle. L'arabe se lie mal sur une courbe : le nom seul.
  const mots=(siteLanguage==='ar'?'DDChill':tr('JOUE • COOPÈRE • CHILL')).replaceAll(' • ','\u00a0\u00a0•\u00a0\u00a0')+'\u00a0\u00a0•\u00a0\u00a0';
  $('astreTexte').textContent=mots.repeat(Math.round(5890/(mots.length*16.2)));
}
function aller(n){
  lacher();
  tour+=n;
  const place=mod(tour,PLACES);
  scene.style.setProperty('--tour',tour);
  places.forEach((p,i)=>{
    p.classList.toggle('ici',i===place);
    // Le tee dépend du nombre de crans depuis le départ ; il ne change donc que derrière la planète, hors de vue.
    const tee=TEES[mod(tour+mod(i-place+PLACES/2,PLACES)-PLACES/2,TEES.length)];
    if(p.dataset.tee===tee)return;
    p.dataset.tee=tee;
    const [yeux,rit]=p.firstChild.children;yeux.src=`/assets/tees/${tee}.webp`;rit.src=`/assets/tees/${tee}-happy.webp`;
  });
  document.body.dataset.astre=places[place].dataset.tee;
  textes();
  setTimeout(regarder,1450); // une fois la roue arrêtée
}
// Une page s'ouvre : on prend son astre, et l'accueil retrouvera cette catégorie en haut de la roue.
function suivre(){
  const i=PAGES.findIndex(p=>p.id===document.body.dataset.page);
  aller(i<0?0:mod(i-tour+1,PAGES.length)-1);
}

$('avant').addEventListener('click',()=>aller(-1));
$('apres').addEventListener('click',()=>aller(1));
addEventListener('keydown',e=>{
  if(document.body.dataset.page!=='accueil'||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,select,textarea,dialog'))return;
  if(e.key==='ArrowRight')aller(1);else if(e.key==='ArrowLeft')aller(-1);
});
scene.addEventListener('pointerdown',e=>{x0=e.clientX;glisse=false;});
addEventListener('pointerup',e=>{
  if(x0!==null&&Math.abs(e.clientX-x0)>45){glisse=true;aller(e.clientX<x0?1:-1);}
  x0=null;
});
addEventListener('pointercancel',()=>{x0=null;});
addEventListener('hashchange',suivre);
$('siteLanguage').addEventListener('change',textes);
suivre();
})();
