(()=>{
// Espace staff : accepter, refuser ou modifier les inscriptions. Le serveur (api/staff.js) vérifie le code.
const $=id=>document.getElementById(id);
const NIVEAUX=['Easy','Main','Hard','Insane','Extreme'];
const VIDE={attente:'Aucune inscription en attente.',ok:'Aucun joueur accepté.',refus:'Aucune inscription refusée.'};
const ERREURS={
  code:'Ce code n\'est pas le bon.',
  essais:'Trop d\'essais. Réessaie dans un quart d\'heure.',
  change:'Ce joueur vient de changer son profil. Regarde la nouvelle version avant de décider.',
  pris:'Un autre joueur a déjà ce pseudo.',
  invalid:'Pseudo ou niveau invalide.',
  unavailable:ddchillBackend.isLocal?'L\'espace staff marche seulement sur le site en ligne.':'L\'espace staff est indisponible. Réessaie plus tard.'
};
let joueurs=[],onglet='attente',modifie=null; // modifie : id du joueur en cours de modification

function dire(texte,erreur=false){$('message').textContent=texte;$('message').classList.toggle('erreur',erreur);}
function ouvrir(connecte){$('connexion').hidden=connecte;$('espace').hidden=$('quitter').hidden=!connecte;}
function el(nom,classe,texte){const e=document.createElement(nom);if(classe)e.className=classe;if(texte!==undefined)e.textContent=texte;return e;}
function bouton(texte,classe,action){const b=el('button','btn '+classe,texte);b.type='button';b.onclick=action;return b;}

async function appeler(data){
  try{
    const r=await ddchillBackend.call('/api/staff',data?'POST':'GET',data);
    if(r.joueurs){joueurs=r.joueurs;ouvrir(true);afficher();}
    return true;
  }catch(e){
    if(e.message==='connexion'){ouvrir(false);dire(data?'Ta connexion a expiré. Entre à nouveau le code.':'');}
    else dire(ERREURS[e.message]||ERREURS.unavailable,true);
    return e.message;
  }
}
async function decider(j,etat,nickname=j.nickname,level=j.level){
  $('liste').inert=true;
  const r=await appeler({action:'decider',id:j.id,version:j.version,etat,nickname,level});
  $('liste').inert=false;
  if(r===true){modifie=null;afficher();dire(etat==='ok'?`${nickname} est accepté en ${level}.`:`${nickname} est refusé.`);}
  else if(r==='change'){modifie=null;await charger();}
}
async function charger(){
  try{joueurs=(await ddchillBackend.call('/api/staff')).joueurs;afficher();}catch{} // le message affiché reste
}

function ligne(j){
  const li=el('li');
  if(modifie===j.id){
    const f=el('form','modifier'),nom=el('input'),niveau=el('select');
    nom.value=j.nickname;nom.maxLength=30;nom.required=true;nom.setAttribute('aria-label','Pseudo');
    niveau.setAttribute('aria-label','Niveau');
    niveau.append(...NIVEAUX.map(n=>new Option(n,n,false,n===j.level)));
    const ok=el('button','btn accepter','Enregistrer et accepter');
    f.append(nom,niveau,ok,bouton('Annuler','outline',()=>{modifie=null;afficher();}));
    f.onsubmit=e=>{e.preventDefault();decider(j,'ok',nom.value.trim(),niveau.value);};
    li.append(f);return li;
  }
  const qui=el('div','qui'),nom=el('bdi','',j.nickname),infos=el('div','infos'),lien=el('a','','Voir ses stats KoG');
  lien.href='https://ravenkog.com/players/'+encodeURIComponent(j.nickname);lien.target='_blank';lien.rel='noopener noreferrer';
  infos.append('Inscrit le '+new Date(j.date).toLocaleDateString('fr-FR')+' · ',lien);
  qui.append(nom,infos);
  const actions=el('div','actions');
  if(j.etat!=='ok')actions.append(bouton('Accepter','accepter',()=>decider(j,'ok')));
  if(j.etat!=='refus')actions.append(bouton('Refuser','refuser',()=>decider(j,'refus')));
  actions.append(bouton('Modifier','outline',()=>{modifie=j.id;afficher();$('liste').querySelector('input').focus();}));
  li.append(qui,el('span','niveau '+j.level,j.level),actions);
  return li;
}
function afficher(){
  for(const b of document.querySelectorAll('.onglets button')){
    b.setAttribute('aria-pressed',b.dataset.etat===onglet);
    b.querySelector('span').textContent=joueurs.filter(j=>j.etat===b.dataset.etat).length;
  }
  const visibles=joueurs.filter(j=>j.etat===onglet);
  $('liste').replaceChildren(...visibles.map(ligne));
  $('vide').hidden=visibles.length>0;$('vide').textContent=VIDE[onglet];
}

document.querySelector('.onglets').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  onglet=b.dataset.etat;modifie=null;dire('');afficher();
};
$('connexion').onsubmit=async e=>{
  e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;dire('');
  await appeler({action:'connexion',code:$('code').value});
  $('code').value='';b.disabled=false;
};
$('quitter').onclick=async()=>{if(await appeler({action:'deconnexion'})===true){joueurs=[];afficher();ouvrir(false);dire('');}};
// Les nouvelles inscriptions arrivent seules, sauf pendant une modification.
setInterval(()=>{if(!document.hidden&&!$('espace').hidden&&!modifie&&!$('liste').inert&&!$('liste').contains(document.activeElement))charger();},30000);
appeler();
})();
