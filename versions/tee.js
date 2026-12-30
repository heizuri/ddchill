// Charge un tee 3D (assets/models) et donne de quoi l'animer.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const VISAGES=['Eyes','Happy','Angry','Pain','Surprise','Wink'],chargeur=new GLTFLoader();
export {T};
export function lumieres(scene){
  scene.add(new T.HemisphereLight('#ffffff','#6b6480',2.6));
  const soleil=new T.DirectionalLight('#fff2fb',2.6);soleil.position.set(-3,5,6);scene.add(soleil);
}
export async function charger(nom){
  const {scene:modele}=await chargeur.loadAsync(`/assets/models/${nom}.glb`),groupe=new T.Group();groupe.add(modele);
  // Blender peut ajouter un suffixe (Happy001) : on cherche par début de nom.
  const piece=n=>{let p;modele.traverse(o=>{if(!p&&o.name.startsWith(n))p=o;});return p;};
  const pieds=['FootL','FootR'].map(n=>{const o=piece(n);return {o,y:o.position.y,z:o.position.z};});
  const visages=Object.fromEntries(VISAGES.map(n=>[n,piece(n)]));
  const tee={groupe,modele,
    visage(n){for(const k in visages)visages[k].visible=k===n;},
    cligner(t){visages.Eyes.scale.y=t%4.6>4.47?.12:1;},
    marcher(pas,force){pieds.forEach(({o,y,z},i)=>{const p=pas+i*Math.PI;o.position.z=z+Math.sin(p)*.3*force;o.position.y=y+Math.max(0,Math.cos(p))*.24*force;o.rotation.x=-Math.max(0,Math.cos(p))*.3*force;});}
  };
  tee.visage('Eyes');return tee;
}
