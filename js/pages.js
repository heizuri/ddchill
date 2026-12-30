(()=>{
// Affiche une seule catégorie à la fois, choisie par l'adresse (#kogStats, #joueurs…).
// Chaque lien de #navlinks est une page. Par défaut elle montre le bloc du même nom ;
// GROUPS regroupe plusieurs blocs. À charger après les scripts qui ajoutent des sections.
const GROUPS={accueil:'.hero,#bienvenue,#fondateurs'};
const main=document.querySelector('main'),blocks=[...main.children],home='accueil';
const pages=new Map([...document.querySelectorAll('#navlinks a')].map(link=>{
  const id=link.hash.slice(1);
  return [id,{link,blocks:[...document.querySelectorAll(GROUPS[id]||'#'+id)]}];
}));
const style=document.createElement('style');
style.textContent='main{min-height:calc(100vh - 190px)}.page-off{display:none!important}main>.section{padding-top:45px}';
document.head.append(style);

// Un lien vers un bloc regroupé (#fondateurs…) ouvre la page qui le contient.
function current(){
  const id=location.hash.slice(1);
  if(pages.has(id))return id;
  for(const [key,page] of pages)if(page.blocks.some(block=>block.id===id))return key;
  return home;
}
// Trait du menu : il glisse jusqu'au lien de la page ouverte.
const menu=document.getElementById('navlinks'),mark=document.createElement('i');mark.className='nav-mark';menu.append(mark);
function slide(){
  const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=pages.get(current()).link;
  mark.style.width=w+'px';mark.style.transform=`translate(${x}px,${y+h}px)`;
}
const sizes=new ResizeObserver(slide);for(const {link} of pages.values())sizes.observe(link);sizes.observe(menu);
function title(){const id=current();document.title=id===home?'DDChill — DDRaceNetwork':pages.get(id).link.textContent+' — DDChill';}
function show(){
  const id=current(),visible=pages.get(id).blocks,target=location.hash.slice(1);
  for(const block of blocks){
    block.classList.toggle('page-off',!visible.includes(block));
    block.classList.toggle('page-head',id!==home&&block===visible[0]); // son titre va dans le ciel
  }
  document.body.dataset.page=id;
  for(const [key,{link}] of pages)key===id?link.setAttribute('aria-current','page'):link.removeAttribute('aria-current');
  title();slide();
  scrollTo({top:0,behavior:'instant'});
  if(target&&!pages.has(target))visible.find(block=>block.id===target)?.scrollIntoView({behavior:'instant'});
}
history.scrollRestoration='manual';
addEventListener('hashchange',show);
// Le navigateur saute vers l'ancre une fois la page chargée : on revient en haut.
addEventListener('load',()=>setTimeout(show));
document.getElementById('siteLanguage').addEventListener('change',title);
show();
})();
