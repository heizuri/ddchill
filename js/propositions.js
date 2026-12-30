(()=>{
// Page Événements : le formulaire envoie l'idée dans un salon Discord (/api/proposition).
// « Mes idées » est une copie gardée dans le navigateur du visiteur.
// À charger après le script principal d'index.html (tr, read, write, profile) et js/backend.js.
const $=id=>document.getElementById(id),form=$('eventForm'),COPIE='ddchill_proposals_demo';
const ATTENTE=60,DERNIERE='ddchill_idee_envoyee'; // secondes entre deux idées ; api/proposition.js fait respecter le même délai
const KINDS={
  event:{nom:'Événement',exemple:'Ex. : une soirée maps le samedi'},
  improvement:{nom:'Amélioration',exemple:'Ex. : un salon pour les débutants'},
  other:{nom:'Autre idée',exemple:'Ex. : un concours de skins'}
};
const MAX_IMAGES=4,MAX_OCTETS=700000; // un peu moins que la limite d'api/proposition.js
let message='',envoi=false,images=[],ajout=Promise.resolve();

function el(tag,classe,texte){const e=document.createElement(tag);if(classe)e.className=classe;if(texte!==undefined)e.textContent=texte;return e;}
function jour(d){return new Date(d+'T12:00').toLocaleDateString(siteLanguage,{day:'numeric',month:'long',year:'numeric'});}
function idee(p){
  const li=el('li','idee'),titre=el('h4','',p.title),texte=el('p','',p.description),bas=el('div','idee-bas'),auteur=el('bdi','',p.pseudo);
  titre.dir=texte.dir='auto';titre.translate=texte.translate=auteur.translate=false;
  bas.append(auteur);if(p.event_date)bas.append(' · '+jour(p.event_date));
  // Deux clics pour retirer, sans fenêtre du navigateur.
  const b=el('button','retirer',tr('Retirer'));b.type='button';let sur=false;
  b.onclick=()=>{
    if(!sur){sur=true;b.textContent=tr('Confirmer ?');setTimeout(()=>{sur=false;b.textContent=tr('Retirer');},4000);return;}
    write(COPIE,read(COPIE,[]).filter(x=>x.id!==p.id));show('');render();
  };
  bas.append(b);
  li.append(el('div','idee-haut',tr(KINDS[p.kind]?.nom||'Autre idée')),titre,texte,bas);
  return li;
}
// Les images sont réduites et refaites en JPEG ici : envoi léger, et le lieu ou l'appareil notés dans une photo disparaissent.
async function reduire(fichier){
  const image=await createImageBitmap(fichier),k=Math.min(1,1600/Math.max(image.width,image.height)),toile=el('canvas');
  toile.width=Math.max(1,Math.round(image.width*k));toile.height=Math.max(1,Math.round(image.height*k));
  const c=toile.getContext('2d');c.fillStyle='#17122b';c.fillRect(0,0,toile.width,toile.height);c.drawImage(image,0,0,toile.width,toile.height);image.close();
  for(const q of [.88,.75,.6,.45,.3]){
    const url=toile.toDataURL('image/jpeg',q);
    if(url.length*.75<=MAX_OCTETS)return url;
  }
  throw Error('trop lourde');
}
function ajouter(fichiers){
  // L'une après l'autre : l'envoi attend la fin de cette file.
  for(const f of fichiers)ajout=ajout.then(async()=>{
    if(images.length>=MAX_IMAGES){show('Quatre images maximum.');return;}
    try{images.push(await reduire(f));apercus();}catch{show('Cette image ne peut pas être lue. Essaie un fichier PNG ou JPG.');}
  });
}
function apercus(){
  $('eventApercus').replaceChildren(...images.map((url,i)=>{
    const li=el('li'),img=el('img'),b=el('button','','×');
    img.src=url;img.alt='';b.type='button';b.setAttribute('aria-label',tr('Retirer l\'image'));
    b.onclick=()=>{images.splice(i,1);apercus();};
    li.append(img,b);return li;
  }));
  $('eventNbImages').textContent=images.length+' / '+MAX_IMAGES;
}
function render(){
  const mine=read(COPIE,[]);
  $('eventMine').replaceChildren(...(mine.length?mine.map(idee):[el('li','vide',tr('Tu n\'as encore rien proposé.'))]));
  $('nbMiennes').textContent=mine.length||'';
  textes();apercus();
}
// Après un envoi, le bouton attend et affiche les secondes restantes, même si la page est rechargée.
function bouton(){
  const reste=Math.min(ATTENTE,Math.ceil(ATTENTE-(Date.now()-read(DERNIERE,0))/1000));
  $('eventSubmit').disabled=envoi||reste>0;
  $('eventSubmit').textContent=reste>0?tr('Prochaine idée dans')+' '+reste+' s':tr('Envoyer mon idée');
}
function show(m,ok=false){message=m;$('eventMessage').textContent=tr(m);$('eventMessage').classList.toggle('ok',ok);}
function textes(){
  $('eventTitle').placeholder=tr(KINDS[form.elements.eventKind.value].exemple);
  $('eventDescription').placeholder=tr('Explique en deux ou trois phrases.');
  $('eventMessage').textContent=tr(message);
  $('eventCompte').textContent=$('eventDescription').value.length+' / 500';
}
// Avec un profil, le pseudo est déjà connu : une ligne suffit.
function pseudo(){
  const nom=profile?.nickname;
  $('eventPseudoWrap').hidden=!!nom;$('eventAuteur').hidden=!nom;
  if(nom){$('eventPseudo').value=nom;$('eventNom').textContent=nom;}
}
function type(){
  const date=form.elements.eventKind.value==='event';
  $('eventDateWrap').hidden=!date;$('eventDate').required=date;textes();
}
for(const r of form.elements.eventKind)r.addEventListener('change',type);
$('eventDate').min=new Date().toLocaleDateString('en-CA');
$('eventDescription').addEventListener('input',textes);
$('eventImages').addEventListener('change',e=>{show('');ajouter([...e.target.files]);e.target.value='';});
form.addEventListener('paste',e=>{
  const collees=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'));
  if(collees.length){e.preventDefault();show('');ajouter(collees);}
});
form.addEventListener('input',e=>{if(e.target.type==='file')return;if(message)show('');});
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if($('eventSubmit').disabled)return;
  const kind=form.elements.eventKind.value;
  const p={pseudo:$('eventPseudo').value.trim(),kind,title:$('eventTitle').value.trim(),description:$('eventDescription').value.trim(),date:kind==='event'?$('eventDate').value:''};
  let merci='Merci ! L\'équipe a reçu ton idée sur Discord.';
  envoi=true;bouton();
  try{
    await ajout;
    try{await ddchillBackend.call('/api/proposition','POST',{...p,images:images.map(url=>url.split(',')[1])},60000);}
    catch(err){if(!err.unavailable||!ddchillBackend.isLocal)throw err;merci='Aperçu local : proposition gardée uniquement dans ce navigateur.';}
    const {date,...reste}=p;
    write(COPIE,[{id:crypto.randomUUID(),...reste,event_date:date||null},...read(COPIE,[])]);
    $('eventTitle').value=$('eventDescription').value=$('eventDate').value='';$('eventConsent').checked=false;images=[];
    write(DERNIERE,Date.now());render();show(merci,true);
  }catch(err){
    if(err.message==='attente')write(DERNIERE,Date.now());
    show(err.message==='attente'?'Attends une minute entre deux idées.':err.message==='doublon'?'Cette idée a déjà été envoyée.':err.message==='limit'?'Limite de cinq propositions par jour atteinte.':err.message==='invalid'?'Vérifie les champs et évite les liens ou données personnelles.':'Impossible d\'envoyer ton idée pour le moment. Réessaie plus tard.');
  }finally{envoi=false;bouton();}
});
$('siteLanguage').addEventListener('change',()=>{render();bouton();});
$('loginDialog').addEventListener('close',pseudo);
addEventListener('hashchange',pseudo);
pseudo();type();render();bouton();setInterval(bouton,1000);
})();
