// Tees 3D (modèles faits dans Blender, voir tools/blender) qui se promènent librement dans le site.
// Il suit doucement la souris ; si elle ne bouge plus, il choisit sa route et s'arrête dans les zones vides. Au passage de la souris il fait une
// grimace, uniquement avec les yeux ; au clic il saute et se sert de son arme. Ils ne bloquent jamais les clics sur la page.
// Sans WebGL ou sans réseau, le site reste normal.
const SKINS=['renard','ours','renard-gris'];
// Arme tenue en arrivant sur la page, la même que sur la roue ; un clic sur le tee s'en sert, puis en change.
const ARMES={'renard':'Pistolet','ours':'Marteau','renard-gris':'Marteau'};
const PACKS={'renard':'-rouge','ours':'','renard-gris':'-noir'}; // l'ours garde les armes vertes
const FACES=['Happy','Angry','Pain','Surprise','Wink'];
const still=()=>document.body.classList.contains('no-motion');
const random=(a,b)=>a+Math.random()*(b-a);
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pick=list=>list[Math.floor(Math.random()*list.length)];

async function start(){
  const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const loader=new GLTFLoader();
  const models=await Promise.all(SKINS.map(name=>loader.loadAsync(`/assets/models/${name}.glb`)));
  const {scene:armes}=await loader.loadAsync('/assets/models/armes.glb');
  const canvas=document.createElement('canvas');canvas.className='tees';canvas.setAttribute('aria-hidden','true');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  document.body.append(canvas);

  // Une unité = un pixel d'écran.
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,0,1,-9000,9000);
  scene.add(new T.HemisphereLight('#ffffff','#8a8696',1.9));
  const sun=new T.DirectionalLight('#ffffff',1.7);sun.position.set(-3,5,6);scene.add(sun);

  const tees=models.map(({scene:model},i)=>{
    const spot=new T.Group();spot.add(model);scene.add(spot);
    // Blender peut ajouter un suffixe (Happy001) : on cherche par début de nom.
    const part=name=>{let found;model.traverse(o=>{if(!found&&o.name.startsWith(name))found=o;});return found;};
    const feet=[part('FootL'),part('FootR')].map(foot=>({foot,y:foot.position.y,z:foot.position.z}));
    const faces=Object.fromEntries(['Eyes',...FACES].map(name=>[name,part(name)]));
    // rig tourne autour du corps : le pistolet passe devant, le marteau reste derrière la tête.
    const arms={};
    for(const name of ['Pistolet','Marteau']){
      const rig=new T.Group(),held=new T.Group();held.add(armes.getObjectByName(name+PACKS[SKINS[i]]).clone());rig.add(held);model.add(rig);
      if(name==='Pistolet')held.add(armes.getObjectByName('Main_'+SKINS[i]).clone());
      arms[name]={rig,held};
    }
    return {spot,model,arms,arm:ARMES[SKINS[i]],swap:0,grow:1,used:-9,side:-1,turn:-1,aim:0,feet,faces,scale:random(.85,1.1),speed:random(55,95),x:0,y:0,size:0,shown:true,
      goal:null,rest:random(0,1.5),stride:0,pace:0,angle:0,face:'Eyes',lastFace:'',hook:null,nextHook:0,roll:0,v:0,faceEnd:0,faceStart:-9,hover:false,jump:-9,phase:Math.random()*9};
  });

  // Un seul tee par page, celui qui la présente sur la planète de l'accueil (js/planete.js).
  // L'accueil n'en a pas : ils y sont déjà tous les trois.
  const owner=()=>document.body.dataset.page==='accueil'?null:tees[SKINS.indexOf(document.body.dataset.astre)]||null;
  let here=owner();
  function enter(){
    here=owner();
    for(const t of tees)t.shown=t===here;
    if(!here)return;
    Object.assign(here,horizon(here),{arm:ARMES[document.body.dataset.astre],swap:0,grow:1,used:-9,suit:false,goal:null,rest:random(3,6),hover:false,face:'Eyes',hook:null,nextHook:performance.now()/1000+random(25,50),roll:0,v:0});
    here.side=here.turn=here.x>width/2?-1:1;
    if(still())settle();
  }

  // Chaîne du grappin : un maillon dessiné N fois entre le tee et le bas du menu.
  const LINKS=70,PITCH=14,linkShape=new T.TorusGeometry(5.4,1.6,6,14);linkShape.scale(1,1.6,1);
  const chain=new T.InstancedMesh(linkShape,new T.MeshStandardMaterial({color:'#b9b4c4',roughness:.45}),LINKS);
  chain.frustumCulled=false;chain.visible=false;scene.add(chain);
  const link=new T.Object3D();

  // Boule d'énergie tirée par le pistolet des renards, rose pour le rouge et violette pour le gris.
  const boule=new T.Group(),lueur=(r,color,opacity)=>boule.add(new T.Mesh(new T.SphereGeometry(r,24,16),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})));
  lueur(1.5,'#8f7bff',.25);lueur(1.2,'#a99bff',.55);lueur(1,'#ffffff',1);boule.visible=false;scene.add(boule);
  const tir={start:-9,x:0,y:0,dx:0,dy:0};
  function shoot(t,time){
    if(!PACKS[SKINS[tees.indexOf(t)]]||t.arm!=='Pistolet')return;
    const angle=.12+t.aim;
    Object.assign(tir,{start:time,dx:Math.cos(angle)*t.side,dy:-Math.sin(angle)});
    tir.x=t.x+t.side*t.size*1.2;tir.y=t.y-t.size*.1-Math.sin(angle)*t.size*.6;
    boule.userData.size=t.size*.13;
    const teintes=t===tees[0]?['#e0568f','#ff9cc2']:['#8f7bff','#a99bff'];
    teintes.forEach((c,i)=>boule.children[i].material.color.set(c));
  }
  function drawShot(time,calm){
    const age=time-tir.start,k=age/.9;boule.visible=!calm&&!!here&&k>=0&&k<1;if(!boule.visible)return;
    boule.position.set(tir.x+tir.dx*age*420,-(tir.y+tir.dy*age*420-scrollY),8000);
    boule.scale.setScalar(boule.userData.size*Math.min(1,age*12)*(1-k*k*k));
  }

  let width=0,height=0,frame=0,last=0;
  const pointer={x:-999,y:-999};
  const cible={x:0,y:0,t:-99}; // dernier endroit de la souris, ou du doigt

  function resize(){
    width=document.documentElement.clientWidth;height=innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(width,height,false);
    camera.right=width;camera.top=0;camera.bottom=-height;camera.updateProjectionMatrix();
    for(const t of tees)t.size=(width<680?54:92)*t.scale;
  }

  // Zone de promenade : la partie de la page visible à l'écran, sous le menu.
  function area(size){
    const nav=document.querySelector('.nav').getBoundingClientRect(),end=document.documentElement.scrollHeight;
    const top=Math.max(nav.bottom,0)+scrollY+size*.75,bottom=Math.min(scrollY+height,end)-size*.62;
    return {left:size*.8,right:width-size*.8,top,bottom:Math.max(top,bottom)};
  }
  const box=(x,y,size)=>[x-size*1.1,y-size*1.05,x+size*1.1,y+size*.6]; // avec l'arme
  const hits=(a,list)=>list.some(b=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]);

  // Ils traversent tout, mais s'arrêtent de préférence là où il n'y a ni texte ni bouton.
  function freeSpot(tee){
    const busy=tees.filter(t=>t!==tee&&t.shown).map(t=>t.goal?box(t.goal.x,t.goal.y,t.size):box(t.x,t.y,t.size));
    for(const e of document.querySelectorAll('main :is(h1,h2,h3,p,span,form,table,.btn,.kog-frame,.kog-help,.card,.event-panel,.ddchill-team-groups span),.footer :is(span,button,a)')){
      const r=e.getBoundingClientRect();
      if(r.width&&r.height&&r.bottom>0&&r.top<height)busy.push([r.left,r.top+scrollY,r.right,r.bottom+scrollY]);
    }
    const a=area(tee.size);
    for(let i=0;i<70;i++){const x=random(a.left,a.right),y=random(a.top,a.bottom);if(!hits(box(x,y,tee.size),busy))return {x,y};}
    return null;
  }
  // À l'ouverture d'une page, il est debout sur l'horizon de sa planète, puis part se promener.
  function horizon(tee){
    const r=document.querySelector('.horizon i').getBoundingClientRect(),bord=width<680?.11:.2,x=width*(document.documentElement.dir==='rtl'?bord:1-bord);
    const sol=r.top+scrollY+r.width/2-Math.sqrt((r.width/2)**2-(x-r.left-r.width/2)**2);
    return {x,y:sol-tee.size*.44};
  }
  function anywhere(tee){const a=area(tee.size);return {x:random(a.left,a.right),y:random(a.top,a.bottom)};}

  // Animations coupées : ils restent debout dans un coin libre.
  function settle(){if(here){Object.assign(here,horizon(here),{goal:null,shown:true});here.side=here.x>width/2?-1:1;}}

  function setFace(t,name,time,seconds){t.face=name;t.faceStart=time;t.faceEnd=time+seconds;if(name!=='Eyes')t.lastFace=name;}

  // Lance le grappin au plafond (le bas du menu), s'il y a assez de place au-dessus. Mouvement : js/balancement.js.
  function throwHook(t,time){
    const ay=Math.max(document.querySelector('.nav').getBoundingClientRect().bottom,0)+scrollY;
    if(t.y-ay<t.size*1.9)return;
    const move=balancement(t.x,t.y,ay,Math.min(120,width*.14));
    t.hook={start:time,move,ax:t.x,ay,out:0};t.nextHook=time+random(50,110);
    setFace(t,pick(['Happy','Surprise','Wink']),time+.6,move.duree-1.5);
  }
  function swing(t,time){
    const h=t.hook,age=time-h.start;
    if(age>h.move.duree){t.hook=null;t.roll=0;t.rest=random(3,7);return;}
    const e=h.move.etat(age);
    t.x=e.x;t.y=e.y;h.ax=e.ax;h.out=e.sortie;t.roll=e.angle*.85*e.fondu;t.pace*=.9;t.angle*=.97;
  }
  function drawChain(t){
    const h=t?.hook;chain.visible=!!h;if(!h)return;
    const dx=h.ax-t.x,dy=h.ay-t.y,length=Math.hypot(dx,dy),n=Math.min(LINKS,Math.floor(length*h.out/PITCH));
    for(let i=0;i<n;i++){
      const k=(i+.5)*PITCH/length;
      link.position.set(t.x+dx*k,-(t.y+dy*k-scrollY),t.spot.position.z-t.size);
      link.rotation.set(0,i%2?1.35:.2,Math.atan2(-dx,-dy),'ZYX');link.updateMatrix();chain.setMatrixAt(i,link.matrix);
    }
    chain.count=n;chain.instanceMatrix.needsUpdate=true;
  }

  function live(t,time,dt){
    const sy=t.y-scrollY,a=area(t.size);
    const over=Math.abs(pointer.x-t.x)<t.size*.55&&Math.abs(pointer.y-sy)<t.size*.6;
    if(over){
      // Nouvelle grimace à l'arrivée de la souris, puis de temps en temps si elle reste.
      if(!t.hover||time>t.faceEnd-.4)setFace(t,pick(FACES.filter(f=>f!==t.lastFace)),time,2.6);
      t.rest=Math.max(t.rest,.7);
    }
    t.hover=over;
    if(t.face!=='Eyes'&&time>t.faceEnd)setFace(t,'Eyes',time,0);

    if(t.hook)return swing(t,time);
    const away=sy<-t.size||sy>height+t.size;
    // Il suit la souris et s'arrête à côté, sans la recouvrir. Si elle ne bouge plus, il repart se promener.
    if(time-cible.t<8&&!over){
      const cx=clamp(cible.x,a.left,Math.max(a.left,a.right)),cy=clamp(cible.y+scrollY,a.top,a.bottom),dx=cx-t.x,dy=cy-t.y,d=Math.hypot(dx,dy)||1;
      if(d>t.size*(t.suit?1.15:1.8)){t.suit=true;t.rest=0;t.goal={x:cx-dx/d*t.size,y:cy-dy/d*t.size};}
      else{
        if(t.suit){t.suit=false;if(time>t.nextHook)throwHook(t,time);if(t.hook)return;}
        t.goal=null;t.rest=Math.max(t.rest,2);
      }
    }else if(t.suit){t.suit=false;t.goal=null;t.rest=random(3,6);}
    if(t.rest>0){t.rest-=dt;if(away)t.rest=0;}
    else if(!t.goal||t.goal.y<a.top-60||t.goal.y>a.bottom+60)t.goal=freeSpot(t)||anywhere(t);

    let pace=0,want=clamp((pointer.x-t.x)/500,-1,1)*.5;
    if(over)want=0;
    if(t.goal&&t.rest<=0){
      const dx=t.goal.x-t.x,dy=t.goal.y-t.y,far=Math.hypot(dx,dy);
      const speed=t.suit&&!away?clamp(far*.6,60,190):away?Math.max(500,far*1.6):t.speed*(width<680?.65:1)*(far>650?1.7:1); // court pour te rattraper
      if(far<4){
        t.goal=null;t.v=0;t.rest=random(5,14);
        if(time>t.nextHook)throwHook(t,time);
        else if(Math.random()<.06)t.jump=time+random(.3,1);
        if(!t.hook&&Math.random()<.15)setFace(t,pick(['Happy','Wink','Happy','Surprise']),time,2.2);
      }else{
        // Démarre et ralentit en douceur.
        t.v+=(Math.min(speed,far*1.4+10)-t.v)*(1-Math.exp(-dt*2.2));
        const step=Math.min(far,t.v*dt);t.x+=dx/far*step;t.y+=dy/far*step;
        pace=Math.min(2,t.v/75);
        want=clamp(Math.atan2(dx,Math.max(dy,Math.abs(dx)*.35)),-1,1);
      }
    }
    t.x=clamp(t.x,a.left,Math.max(a.left,a.right));
    if(!pace)t.v=0;
    t.pace+=(pace-t.pace)*Math.min(1,dt*5);
    t.stride+=dt*pace*7.5;
    // L'arme suit le côté où il regarde, sans sortir de l'écran.
    if(t.x<t.size*1.3)t.side=1;else if(t.x>width-t.size*1.3)t.side=-1;
    else if(Math.abs(want)>.12)t.side=Math.sign(want);
    if(!pace&&!over&&want*t.side<0)want=t.side*.3;
    t.angle+=(want-t.angle)*Math.min(1,dt*3.2);
    // Le pistolet vise la souris, comme en jeu.
    const aim=pointer.x<-900||pace?0:clamp(Math.atan2(sy-pointer.y,Math.max(60,Math.abs(pointer.x-t.x))),-.5,.6);
    t.aim+=(aim-t.aim)*Math.min(1,dt*4);
  }
  function carry(t,time,dt,calm){
    if(calm){t.turn=t.side;t.aim=0;t.grow=1;}
    t.turn+=(t.side-t.turn)*(1-Math.exp(-dt*4));
    if(t.swap&&time>t.swap){t.grow-=dt*4;if(t.grow<=0){t.grow=0;t.swap=0;t.arm=t.arm==='Pistolet'?'Marteau':'Pistolet';}}
    else t.grow=Math.min(1,t.grow+dt*4);
    const age=time-t.used,back=(1-t.turn)/2*Math.PI,{Pistolet:gun,Marteau:hammer}=t.arms;
    gun.rig.visible=t.arm==='Pistolet';hammer.rig.visible=!gun.rig.visible;
    const size=Math.max(.001,t.grow*t.grow*(3-2*t.grow));
    // Recul du tir : part vite, revient doucement.
    const kick=!calm&&age>=0&&age<.6?Math.exp(-age*7)*Math.min(1,age*30):0;
    gun.rig.position.set(-Math.sin(t.angle)*.4,-.14,Math.cos(t.angle)*.4);gun.rig.rotation.y=-back-t.angle;
    gun.held.position.x=1.1-kick*.3;gun.held.rotation.z=.12+t.aim+kick*.45;gun.held.scale.setScalar(.86*size);
    // Coup de marteau : il passe par-dessus la tête, puis revient en place.
    const hit=!calm&&age>=0&&age<.9?(age<.22?(age/.22)**2:1-ease((age-.32)/.58)):0;
    hammer.rig.position.set(Math.sin(t.angle)*1.15,0,-Math.cos(t.angle)*1.15);hammer.rig.rotation.y=back-t.angle;
    hammer.held.position.set(1.02,-.08,0);hammer.held.rotation.z=.7-hit*1.9;hammer.held.scale.setScalar(size);
  }

  function draw(now){
    const calm=still(),time=now/1000,dt=Math.min((now-last)/1000,.05);last=now;
    for(const t of tees){
      if(calm){t.hook=null;t.v=0;t.roll=0;t.pace=0;t.angle=.25*t.side;t.face='Eyes';}
      else if(t===here){t.shown=true;live(t,time,dt);}
      const y=t.y-scrollY,s=t.size/2,walk=Math.min(1,t.pace);
      t.spot.visible=t.shown&&y>-t.size&&y<height+t.size;
      if(!t.spot.visible)continue;
      const jumpAge=time-t.jump,hop=!calm&&jumpAge>=0&&jumpAge<.6?Math.sin(jumpAge/.6*Math.PI):0;
      const breath=calm?0:Math.sin(time*1.9+t.phase)*.018*(1-walk);
      // Réaction du corps, propre à chaque grimace.
      const age=time-t.faceStart,fade=calm?0:Math.max(0,1-age/1.1);
      const shake=t.face==='Pain'||t.face==='Angry'?Math.sin(age*42)*.045*fade:0;
      const bounce=t.face==='Happy'?Math.abs(Math.sin(age*8))*.16*fade:t.face==='Surprise'?Math.max(0,Math.sin(age*9))*.2*(age<.35?1:0):0;
      const lean=t.face==='Wink'?Math.sin(age*7)*.2*fade:0;
      t.spot.position.set(t.x+shake*t.size,-y+(hop*.45+bounce+Math.abs(Math.sin(t.stride))*.05*walk)*t.size,clamp(y,-3000,3000)*2);
      t.spot.scale.set(s*(1-breath),s*(1+breath),s);
      t.model.rotation.set(.1,t.angle,Math.sin(t.stride)*.07*walk+lean+t.roll);
      t.feet.forEach(({foot,y:fy,z:fz},i)=>{
        const p=t.stride+(i?Math.PI:0);
        foot.position.z=fz+Math.sin(p)*.3*walk;
        foot.position.y=fy+Math.max(0,Math.cos(p))*.24*walk;
        foot.rotation.x=-Math.max(0,Math.cos(p))*.3*walk;
      });
      carry(t,time,dt,calm);
      for(const name in t.faces)t.faces[name].visible=name===t.face;
      t.faces.Eyes.scale.y=!calm&&(time+t.phase)%4.6>4.47?.12:1;
    }
    drawChain(here);drawShot(time,calm);
    renderer.render(scene,camera);
  }
  function loop(now){frame=still()?0:requestAnimationFrame(loop);draw(now);}
  function wake(){if(!frame){last=performance.now();frame=requestAnimationFrame(loop);}}

  let calm=still(),timer;
  addEventListener('hashchange',()=>{enter();wake();});
  addEventListener('resize',()=>{resize();clearTimeout(timer);timer=setTimeout(()=>{if(still())settle();wake();},150);wake();});
  addEventListener('scroll',wake,{passive:true});
  addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){pointer.x=e.clientX;pointer.y=e.clientY;}},{passive:true});
  for(const nom of ['pointermove','pointerdown'])addEventListener(nom,e=>{cible.x=e.clientX;cible.y=e.clientY;cible.t=performance.now()/1000;},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{pointer.x=pointer.y=-999;});
  addEventListener('click',e=>{
    if(still()||!here)return;
    const time=performance.now()/1000;
    const t=here;
    if(Math.hypot(e.clientX-t.x,e.clientY+scrollY-t.y)<t.size*.6){
      if(time-t.used>1.6){t.used=time;t.swap=time+1.1;shoot(t,time);}
      t.jump=time;t.rest=Math.max(t.rest,2);setFace(t,pick(FACES.filter(f=>f!==t.lastFace)),time,2);}
  });
  new MutationObserver(()=>{if(calm!==still()){calm=still();if(calm)settle();}wake();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  canvas.addEventListener('webglcontextlost',()=>canvas.remove());
  await document.fonts?.ready;
  resize();
  enter();
  wake();canvas.classList.add('ready');
}
start().catch(e=>{console.warn('Tees 3D indisponibles :',e);document.querySelector('.tees')?.remove();});
