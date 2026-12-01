import * as THREE from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Item,Weapon} from '../shared/config';

export const WEAPON_MODELS:Record<Weapon,string>={bazooka:'blaster-r',grenade:'blaster-n',flame:'blaster-j',shotgun:'blaster-e'};
const loader=new GLTFLoader(),cache=new Map<string,Promise<THREE.Group>>();
const mesh=(geometry:THREE.BufferGeometry,color:string)=>new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.15}));
function box(group:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:string){const m=mesh(new THREE.BoxGeometry(w,h,d),color);m.position.set(x,y,z);group.add(m);return m;}

export function weaponVisual(weapon:Weapon,length=2.2){
 const root=new THREE.Group(),fallback=new THREE.Group();root.add(fallback);
 // A recognizable temporary gun remains visible while its GLB is loading.
 box(fallback,0,0,0,.35,.4,length,'#b7c2cd');box(fallback,0,-.28,-.2,.22,.5,.25,'#445060');
 const name=WEAPON_MODELS[weapon];let pending=cache.get(name);
 if(!pending){pending=loader.loadAsync(`/assets/weapons/${name}.glb`).then(g=>g.scene);cache.set(name,pending);pending.catch(()=>cache.delete(name));}
 pending.then(source=>{
  if(root.userData.released)return;
  const model=source.clone(true),bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=length/Math.max(size.x,size.y,size.z);model.scale.setScalar(scale);model.position.copy(center).multiplyScalar(-scale);
  const pivot=new THREE.Group();pivot.add(model);if(size.x>size.z)pivot.rotation.y=Math.PI/2;
  model.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){o.userData.sharedGeometry=true;m.material=Array.isArray(m.material)?m.material.map(v=>v.clone()):m.material.clone();o.castShadow=true;o.receiveShadow=true;}});
  releaseVisual(fallback);root.remove(fallback);root.add(pivot);
 }).catch(()=>{/* The temporary gun keeps the pickup identifiable offline. */});
 return root;
}

export function pickupVisual(type:Item){
 if(type in WEAPON_MODELS)return weaponVisual(type as Weapon);
 const group=new THREE.Group();
 if(type==='health'){
  box(group,0,0,0,.28,1.1,.28,'#40ee77');box(group,0,0,0,1.1,.28,.28,'#40ee77');
 }else if(type==='mana')group.add(mesh(new THREE.SphereGeometry(.48,20,14),'#268aff'));
 else if(type==='armor'){
  const shape=new THREE.Shape();shape.moveTo(-.5,.5);shape.lineTo(.5,.5);shape.lineTo(.46,-.12);shape.lineTo(0,-.65);shape.lineTo(-.46,-.12);shape.closePath();
  group.add(mesh(new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:true,bevelSize:.05,bevelThickness:.04,bevelSegments:1,steps:1}),'#a5adb8'));
  box(group,0,.05,.24,.1,.65,.04,'#e1e5ea');
 }else if(type==='boots'){
  box(group,-.16,.12,0,.46,.85,.5,'#ed383f');box(group,.15,-.28,0,1.05,.35,.55,'#ed383f');box(group,.15,-.48,0,1.1,.12,.6,'#5a2026');
  for(const y of [0,.2,.4])box(group,.08,y,.265,.15,.05,.025,'#ffb3a6');
 }else{
  const eye=mesh(new THREE.TorusGeometry(.45,.07,8,24),'#bd8cff');eye.scale.y=.6;group.add(eye);group.add(mesh(new THREE.SphereGeometry(.16,12,8),'#e1c9ff'));
 }
 group.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;});return group;
}

// Cached GLB geometry, materials and textures belong to the cache, not a pickup.
export function releaseVisual(root:THREE.Object3D){
 root.userData.released=true;
 const animation=root.userData.avatarAnimation;if(animation){animation.mixer.stopAllAction();animation.mixer.uncacheRoot(animation.mixer.getRoot());}
 root.traverse(o=>{
  o.userData.released=true;if(o.userData.sharedAsset)return;
  if((o as THREE.SkinnedMesh).isSkinnedMesh)(o as THREE.SkinnedMesh).skeleton.dispose();
  const m=o as THREE.Mesh;if(m.isMesh|| (o as THREE.Sprite).isSprite){if(m.isMesh&&!o.userData.sharedGeometry)m.geometry?.dispose();const materials=Array.isArray(m.material)?m.material:[m.material];for(const material of materials){if(!o.userData.sharedGeometry)(material as THREE.MeshStandardMaterial).map?.dispose();material.dispose();}}
 });
}
