import * as THREE from 'three/webgpu';
import {EFFECTS,SKILLS} from '../shared/config';
import type {Player} from '../shared/types';

export function statusBar(name:string,y:number,color:string){
 const group=new THREE.Group();group.name=name;group.position.y=y;
 const background=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.14),new THREE.MeshBasicMaterial({color:'#101820',depthTest:false,depthWrite:false,toneMapped:false}));background.renderOrder=10;
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.09),new THREE.MeshBasicMaterial({color,depthTest:false,depthWrite:false,toneMapped:false,transparent:true,opacity:1}));fill.name='fill';fill.userData.barColor=color;fill.position.z=.02;fill.renderOrder=11;
 group.add(background,fill);group.visible=false;group.renderOrder=10;return group;
}
export function segmentedStatusBar(name:string,y:number,count:number,color:string){
 const group=new THREE.Group();group.name=name;group.position.y=y;const background=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.14),new THREE.MeshBasicMaterial({color:'#101820',depthTest:false,depthWrite:false,toneMapped:false}));background.renderOrder=10;group.add(background);
 const gap=.04,width=(1.2-gap*(count-1))/count;for(let i=0;i<count;i++){const segment=new THREE.Mesh(new THREE.PlaneGeometry(width,.09),new THREE.MeshBasicMaterial({color:'#3c464e',depthTest:false,depthWrite:false,toneMapped:false,transparent:true,opacity:1}));segment.name=`segment-${i}`;segment.position.set(-.6+width/2+i*(width+gap),0,.02);segment.renderOrder=11;segment.userData.activeColor=color;group.add(segment);}
 group.visible=false;group.renderOrder=10;return group;
}
export function updateStatusBar(bar:THREE.Object3D,remaining:number,duration:number,rotation:THREE.Quaternion){
 const ratio=THREE.MathUtils.clamp(remaining/duration,0,1);bar.visible=ratio>0;bar.quaternion.copy(rotation);
 const fill=bar.getObjectByName('fill')! as THREE.Mesh;fill.scale.x=ratio;fill.position.x=-.6+.6*ratio;(fill.material as THREE.MeshBasicMaterial).color.set(fill.userData.barColor as string);
}
export function updateSegmentedStatusBar(bar:THREE.Object3D,remaining:number,duration:number,rotation:THREE.Quaternion){
 const ratio=THREE.MathUtils.clamp(remaining/duration,0,1),segments=bar.children.filter(child=>child.name.startsWith('segment-'));bar.visible=ratio>0;bar.quaternion.copy(rotation);const filled=Math.ceil(ratio*segments.length-1e-6);
 segments.forEach((segment,index)=>((segment as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(index<filled?segment.userData.activeColor:'#3c464e'));
}
export function shieldStatus(p:Player){
 return p.shield>0?{remaining:p.shield,duration:SKILLS.shield.duration}:{remaining:p.armor,duration:EFFECTS.armorHits};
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
