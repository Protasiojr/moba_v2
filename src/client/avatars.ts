import * as THREE from 'three/webgpu';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import type {AvatarId} from '../shared/avatars';
import {releaseVisual} from './pickups';

const loader=new GLTFLoader(),cache=new Map<AvatarId,Promise<GLTF>>();
export function instantiateAvatar(source:THREE.Object3D){
 const model=cloneSkeleton(source),bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 const scale=Math.min(1.55/Math.max(size.y,.01),1.4/Math.max(size.x,size.z,.01));
 model.scale.setScalar(scale);model.position.set(-center.x*scale,.05-bounds.min.y*scale,-center.z*scale);
 model.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){o.userData.sharedGeometry=true;m.material=Array.isArray(m.material)?m.material.map(v=>v.clone()):m.material.clone();m.castShadow=true;m.receiveShadow=true;}});
 return model;
}
export function avatarVisual(id:AvatarId){
 const root=new THREE.Group();
 const fallback=new THREE.Mesh(new THREE.BoxGeometry(.9,.9,.9),new THREE.MeshStandardMaterial({color:'#d4c8ac',roughness:.7}));fallback.position.y=.6;root.add(fallback);
 let pending=cache.get(id);
 if(!pending){pending=loader.loadAsync(`/assets/avatars/${id}.glb`);cache.set(id,pending);pending.catch(()=>cache.delete(id));}
 pending.then(asset=>{
  const source=asset.scene;
  if(root.userData.released)return;
  const model=instantiateAvatar(source);
  root.remove(fallback);releaseVisual(fallback);root.add(model);
  const mixer=new THREE.AnimationMixer(model),actions=new Map(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  root.userData.avatarAnimation={mixer,actions,current:''};
 }).catch(()=>{/* Keep the placeholder visible if the asset is unavailable. */});
 return root;
}

export function animateAvatar(root:THREE.Object3D,dt:number,moving:boolean,fast:boolean){
 const animation=root.userData.avatarAnimation as {mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;current:string}|undefined;
 if(!animation)return;
 const next=moving?(fast&&animation.actions.has('run')?'run':'walk'):'idle';
 if(next!==animation.current){animation.actions.get(animation.current)?.fadeOut(.15);animation.actions.get(next)?.reset().fadeIn(.15).play();animation.current=next;}
 animation.mixer.update(dt);
}
