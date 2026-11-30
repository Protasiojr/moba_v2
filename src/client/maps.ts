import * as THREE from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {C,MAP_OBSTACLES,type MapId} from '../shared/config';

const loader=new GLTFLoader();
const models=new Map<string,Promise<THREE.Group>>();
function load(map:MapId,name:string){
 const url=`/assets/maps/${map}/${name}.glb`;
 let pending=models.get(url);
 if(!pending){pending=loader.loadAsync(url).then(g=>g.scene);models.set(url,pending);pending.catch(()=>models.delete(url));}
 return pending;
}
// Fit each model to its shared collision footprint, regardless of the kit's units.
function fit(source:THREE.Group,x:number,z:number,w:number,d:number,h:number,y=0){
 const object=source.clone(true),bounds=new THREE.Box3().setFromObject(object),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 object.scale.set(w/Math.max(size.x,.001),size.y>.001?h/size.y:1,d/Math.max(size.z,.001));
 object.position.set(x-center.x*object.scale.x,y-bounds.min.y*object.scale.y,z-center.z*object.scale.z);
 object.traverse(c=>{if((c as THREE.Mesh).isMesh){c.castShadow=h>.2;c.receiveShadow=true;}});
 return object;
}
export function buildMap(map:MapId){
 const group=new THREE.Group();group.name=`map-${map}`;
 const owned:THREE.Mesh[]=[];let disposed=false;
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8}));
  mesh.position.set(x,y,z);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);owned.push(mesh);return mesh;
 };
 const space=map==='space',accent=space?'#7ed7ef':'#edb95f';
 box(0,-.7,0,C.width+1,1.2,C.height+1,space?'#142433':'#283039');
 box(0,-.09,0,C.width-2,.15,C.height-2,space?'#344352':'#494b43');
 for(const side of [-1,1]){box(0,.15,side*(C.height/2-.4),C.width+1,.4,.5,accent);box(side*(C.width/2-.4),.15,0,.5,.4,C.height-1,accent);}
 // Colored lane markings remain below the characters and pickups.
 box(0,.01,0,C.width-8,.015,.12,accent);
 for(const z of [-4,4])box(0,.01,z,C.width-12,.015,.08,accent);
 const fallbacks=MAP_OBSTACLES[map].map(o=>{const height=o.modelHeight??(space?1.8:1.5),color=space?'#596d82':o.asset==='cog-a'?'#706588':o.asset==='conveyor-long'?'#596965':'#8b7657';return box(o.x,height/2,o.z,o.w,height,o.h,color);});
 const tasks=MAP_OBSTACLES[map].map(async(o,i)=>{
  const name=space?(i<4?'room-large':'room-wide'):(o.asset??'box-large');
  const source=await load(map,name);if(disposed)return;
  group.add(fit(source,o.x,o.z,o.w,o.h,space?1.8:(o.modelHeight??1.5)));
  fallbacks[i].visible=false;
 });
 tasks.push((async()=>{
  const source=await load(map,space?'template-floor':'floor-large');if(disposed)return;
  for(let x=-C.width/2+3;x<C.width/2;x+=6)for(let z=-C.height/2+3;z<C.height/2;z+=6)group.add(fit(source,x,z,5.96,5.96,.025,-.035));
 })());
 // Larger kit pieces frame the arena outside the playable rectangle.
 tasks.push((async()=>{
  const names=space?['corridor-wide']:['conveyor-long','box-wide','cog-a','box-large'];
  const sources=await Promise.all(names.map(name=>load(map,name)));if(disposed)return;
  let index=0;
  for(const z of [-C.height/2-2,C.height/2+2])for(const x of [-24,-16,-8,0,8,16,24]){
   const asset=index++%sources.length,height=space?2:asset===0?1:asset===2?.8:1.8;
   group.add(fit(sources[asset],x,z,6,3,height));
  }
 })());
 const ready=Promise.allSettled(tasks).then(results=>results.every(r=>r.status==='fulfilled'));
 return {group,ready,dispose(){disposed=true;for(const m of owned){m.geometry.dispose();(m.material as THREE.Material).dispose();}}};
}
