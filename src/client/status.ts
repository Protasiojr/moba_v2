import * as THREE from 'three/webgpu';
import {EFFECTS,SKILLS} from '../shared/config';
import type {Player} from '../shared/types';

export function statusBar(name:string,y:number,color:string){
 const group=new THREE.Group();group.name=name;group.position.y=y;
 const background=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.14),new THREE.MeshBasicMaterial({color:'#101820',depthTest:false}));
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.08),new THREE.MeshBasicMaterial({color,depthTest:false}));fill.name='fill';fill.position.z=.001;
 group.add(background,fill);group.visible=false;group.renderOrder=10;return group;
}
export function updateStatusBar(bar:THREE.Object3D,remaining:number,duration:number,rotation:THREE.Quaternion){
 const ratio=THREE.MathUtils.clamp(remaining/duration,0,1);bar.visible=ratio>0;bar.quaternion.copy(rotation);
 const fill=bar.getObjectByName('fill')!;fill.scale.x=ratio;fill.position.x=-.6+.6*ratio;
}
export function shieldStatus(p:Player){
 return p.armor>0&&p.armorTime>0?{remaining:p.armorTime,duration:EFFECTS.armorDuration}:{remaining:p.shield,duration:SKILLS.shield.duration};
}
export function applyInvisibility(root:THREE.Object3D|undefined,invisible:boolean){
 root?.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  // Transparent characters must not leave an opaque silhouette on the ground.
  const shadow=mesh.userData.invisibilityShadow??=mesh.castShadow;
  mesh.castShadow=invisible?false:shadow;
  for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   const original=material.userData.effectOriginal??={opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite,alphaTest:material.alphaTest};
   const transparent=invisible||original.transparent;
   const alphaTest=invisible?0:original.alphaTest;
   if(material.transparent!==transparent||material.alphaTest!==alphaTest){material.transparent=transparent;material.alphaTest=alphaTest;material.needsUpdate=true;}
   material.opacity=invisible?original.opacity*.3:original.opacity;material.depthWrite=invisible?false:original.depthWrite;
  }
 });
}
