(()=>{
// Panneau NovaClient : constellations en fond et joueurs en ligne sur leur Discord.
const nova=document.querySelector('.nova'),toile=nova.querySelector('canvas'),c=toile.getContext('2d');
const calme=()=>document.body.classList.contains('no-motion');
const LIEN=120; // distance maximale, en pixels, entre deux points reliés
let points=[],l=0,h=0,visible=false,image=0,avant=0;

function dessiner(){
  c.clearRect(0,0,l,h);
  points.forEach((p,i)=>{
    for(const q of points.slice(i+1)){
      const d=Math.hypot(p.x-q.x,p.y-q.y);
      if(d<LIEN){c.strokeStyle=`rgba(150,100,230,${.4*(1-d/LIEN)})`;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();}
    }
    c.fillStyle='rgba(190,175,220,.6)';c.beginPath();c.arc(p.x,p.y,p.r,0,7);c.fill();
  });
}
function avancer(t){
  image=0;
  const s=Math.min(.05,(t-avant)/1000);avant=t;
  for(const p of points){p.x=(p.x+p.vx*s+l)%l;p.y=(p.y+p.vy*s+h)%h;}
  dessiner();lancer();
}
// Ne tourne que si le panneau est à l'écran et les animations actives.
function lancer(){if(visible&&!calme()&&!image)image=requestAnimationFrame(avancer);}

new ResizeObserver(()=>{
  if(!nova.clientWidth)return; // page fermée
  l=nova.clientWidth;h=nova.clientHeight;
  const k=Math.min(2,devicePixelRatio);
  toile.width=l*k;toile.height=h*k;c.setTransform(k,0,0,k,0,0);
  const hasard=(a,b)=>a+Math.random()*(b-a);
  points=Array.from({length:Math.min(60,Math.round(l*h/9000))},()=>({x:hasard(0,l),y:hasard(0,h),vx:hasard(-6,6),vy:hasard(-6,6),r:hasard(.6,1.7)}));
  dessiner();
}).observe(nova);

let compte=false;
async function compter(){
  if(compte)return;compte=true;
  try{
    const r=await fetch('https://discord.com/api/v10/invites/5ADTtHeKu3?with_counts=true');
    const n=(await r.json()).approximate_presence_count;
    if(!(n>0))throw Error();
    document.getElementById('novaNombre').textContent=n;
    nova.querySelector('.nova-ligne').hidden=false;
  }catch{compte=false;} // sans réponse, le compteur reste caché
}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){compter();lancer();}}).observe(nova);
new MutationObserver(lancer).observe(document.body,{attributes:true,attributeFilter:['class']});
})();
