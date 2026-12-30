// Décor 3D (modèles faits dans Blender, tools/blender/build_decor.py) : la branche fleurie, ses pétales
// et la chaîne du grappin, absente de l'accueil. Sans WebGL ou sans réseau, le site reste normal.
// Coordonnées écran : x et y de -1 à 1 (0 = centre), z en profondeur.
const PAGES={
  accueil:   [[.5,1.35,0],[.72,.75,.5],[.95,.2,0],[.78,-.45,.6],[1.2,-1.35,0]],
  kogStats:  [[-1.35,-.2,0],[-.7,-.52,.6],[0,-.45,0],[.6,-.2,.8],[1.35,.35,0]],
  joueurs:   [[-1.35,-.5,0],[-.6,-.25,.8],[0,-.42,0],[.6,-.55,.5],[1.35,-.15,0]],
  events:    [[1.15,1.3,0],[.92,.5,.4],[1,-.1,0],[.85,-.7,.6],[1.1,-1.35,0]],
  partenaire:[[-1.35,-.35,0],[-.6,-.6,.6],[0,-.5,0],[.6,-.62,.6],[1.35,-.3,0]]
};
const current=()=>{const id=document.querySelector('#navlinks [aria-current]')?.hash.slice(1);return PAGES[id]?id:'accueil';};
const still=()=>document.body.classList.contains('no-motion');

async function start(){
  const T=await import('three');
  const canvas=document.createElement('canvas');canvas.className='scene3d';canvas.setAttribute('aria-hidden','true');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.toneMapping=T.NeutralToneMapping;
  document.body.append(canvas);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,50);camera.position.z=10;

  // Reflets : une pièce violette avec quelques grandes lampes douces.
  const room=new T.Scene();room.background=new T.Color('#4a3a8c');
  for(const [color,power,x,y,z,w,h] of [['#ffffff',6,0,6,2,8,2],['#f7c4ea',3,-6,0,3,2,6],['#ffffff',4,6,1,2,2,7],['#ffffff',2,-3,3,7,3,3]]){
    const lamp=new T.Mesh(new T.BoxGeometry(w,h,.2),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)}));
    lamp.position.set(x,y,z);lamp.lookAt(0,0,0);room.add(lamp);
  }
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(room,.05).texture;scene.environmentIntensity=.75;pmrem.dispose();
  const key=new T.DirectionalLight('#ffffff',1.6);key.position.set(-3,5,6);scene.add(key);

  // Chaîne : un seul maillon dessiné N fois.
  const small=innerWidth<680,LINKS=small?26:38,PITCH=1.26;
  const linkShape=new T.TorusGeometry(.5,.14,14,36);linkShape.scale(1,1.6,1);
  const chain=new T.InstancedMesh(linkShape,new T.MeshStandardMaterial({color:'#a79ee0',metalness:.9,roughness:.32}),LINKS);
  chain.frustumCulled=false;scene.add(chain);

  // Branche et pétales.
  const chutes=[];let branche=null,petales=null;
  import('three/addons/loaders/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader().loadAsync('/assets/models/decor.glb')).then(({scene:model})=>{
    branche=model.getObjectByName('Branche');scene.add(branche);
    const petale=model.getObjectByName('Petale');
    petales=new T.InstancedMesh(petale.geometry,petale.material,small?9:18);petales.frustumCulled=false;petales.material.side=T.DoubleSide;scene.add(petales);
    for(let i=0;i<petales.count;i++)chutes.push({x:((i*.618)%1)*2.2-1.1,y:(i*.7549)%1,z:-.5-(i*.5698%1)*3.5,vite:.028+(i*.382%1)*.022,taille:.17+(i*.271%1)*.11,a:i*1.9});
    wake();
  }).catch(e=>console.warn('Décor 3D indisponible :',e));

  // État animé : il glisse vers celui de la page affichée.
  let page=PAGES[current()],halfW=1,halfH=1,offset=0,pull=0,push=0,top=scrollY,scrolled=scrollY,frame=0,last=0,clock=0;
  const points=page.map(p=>new T.Vector3(...p));
  const pointer=new T.Vector2();
  const curve=new T.CatmullRomCurve3(points.map(p=>p.clone()));curve.arcLengthDivisions=60;
  const o=new T.Object3D(),pos=new T.Vector3(),tan=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),front=new T.Vector3(0,0,1),basis=new T.Matrix4(),turn=new T.Quaternion(),yAxis=new T.Vector3(0,1,0);

  const nav=document.querySelector('.nav');
  function resize(){
    const w=document.documentElement.clientWidth,h=innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    halfH=Math.tan(T.MathUtils.degToRad(20))*10;halfW=halfH*camera.aspect;
  }

  function draw(now){
    const frozen=still(),dt=frozen?0:Math.min((now-last)/1000,.05);last=now;clock+=dt;
    const time=clock,ease=frozen?1:1-Math.exp(-dt*1.8);
    page.forEach((p,i)=>points[i].lerp(pos.set(...p),ease));
    // La vitesse de la chaîne monte et redescend en douceur.
    push*=Math.exp(-dt*1.4);pull=frozen?0:pull+(push-pull)*(1-Math.exp(-dt*3));
    offset=(offset+dt*(.006+pull)+1)%1;
    top+=(scrollY-top)*(frozen?1:1-Math.exp(-dt*7));

    // Le décor remonte avec la page, moins vite que le texte.
    const lift=top/innerHeight*halfH*1.1;
    chain.visible=page!==PAGES.accueil;
    if(chain.visible){
      points.forEach((p,i)=>curve.points[i].set(p.x*halfW,p.y*halfH+lift+Math.sin(time*.45+i*1.3)*.08,p.z));
      curve.updateArcLengths();
      const size=curve.getLength()/LINKS/PITCH;
      for(let i=0;i<LINKS;i++){
        const t=(i/LINKS+offset)%1;
        curve.getPointAt(t,pos);curve.getTangentAt(t,tan);
        side.crossVectors(tan,front).normalize();up.crossVectors(side,tan);
        basis.makeBasis(side,tan,up);
        o.position.copy(pos);o.quaternion.setFromRotationMatrix(basis).multiply(turn.setFromAxisAngle(yAxis,(i%2?Math.PI/2:0)+.6+Math.sin(time*.3+t*6)*.2));
        o.scale.setScalar(size);o.updateMatrix();chain.setMatrixAt(i,o.matrix);
      }
      chain.instanceMatrix.needsUpdate=true;
    }

    // La branche pend sous le menu, à droite (à gauche en arabe), défile avec la page et se balance à peine.
    if(branche){
      const px=halfH*2/innerHeight,w=document.documentElement.clientWidth,sens=document.documentElement.dir==='rtl'?-1:1,s=px*(small?60:100);
      branche.position.set(sens*(halfW-Math.max(0,w/2-720)*px),halfH-(nav.offsetHeight-scrollY)*px,0);
      branche.scale.set(sens*s,s,s);
      branche.rotation.set(Math.sin(time*.31)*.03,Math.sin(time*.23)*.06,Math.sin(time*.4)*.018);
    }
    // Les pétales tombent lentement en tournoyant.
    if(petales){
      petales.visible=!frozen;
      chutes.forEach((c,i)=>{
        const far=(10-c.z)/10,y=1.15-((c.y+time*c.vite+top/innerHeight*-.25)%1+1)%1*2.3;
        o.position.set((c.x*halfW+Math.sin(time*.35+c.a)*.45)*far,y*halfH*far,c.z);
        o.rotation.set(time*.32+c.a,time*.21+c.a*2,Math.sin(time*.4+c.a)*.9);
        o.scale.setScalar(c.taille);o.updateMatrix();petales.setMatrixAt(i,o.matrix);
      });
      petales.instanceMatrix.needsUpdate=true;
    }

    camera.position.x+=((frozen?0:pointer.x*.3)-camera.position.x)*ease;camera.position.y+=((frozen?0:pointer.y*.18)-camera.position.y)*ease;camera.lookAt(0,0,0);
    renderer.render(scene,camera);
  }
  function loop(now){draw(now);frame=still()?0:requestAnimationFrame(loop);}
  function wake(){if(!frame){last=performance.now();frame=requestAnimationFrame(loop);}}

  function show(){page=PAGES[current()];push=.12;scrolled=scrollY;wake();}
  addEventListener('hashchange',show);
  addEventListener('resize',()=>{resize();wake();});
  addEventListener('scroll',()=>{const d=scrollY-scrolled;scrolled=scrollY;push=Math.max(-.15,Math.min(.15,push+d*.0003));wake();},{passive:true});
  addEventListener('pointermove',e=>pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),{passive:true});
  new MutationObserver(wake).observe(document.body,{attributes:true,attributeFilter:['class']});
  canvas.addEventListener('webglcontextlost',()=>canvas.remove());
  resize();wake();
  requestAnimationFrame(()=>canvas.classList.add('ready'));
}
start().catch(()=>document.querySelector('.scene3d')?.remove());
