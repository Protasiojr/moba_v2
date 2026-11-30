import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {releaseVisual,pickupVisual} from '../src/client/pickups';
import {createGame,makePlayer,command,step,findPath} from '../src/server/game';
import {MAPS,dist,walkable} from '../src/shared/config';

test('removing a pickup preserves the geometry used by other sprite labels',()=>{
 const group=pickupVisual('health'),label=new THREE.Sprite(new THREE.SpriteMaterial()),otherLabel=new THREE.Sprite(new THREE.SpriteMaterial());group.add(label);
 assert.equal(label.geometry,otherLabel.geometry);
 let spriteDisposals=0,meshDisposals=0,materialDisposals=0;
 otherLabel.geometry.addEventListener('dispose',()=>spriteDisposals++);
 const owned=group.children[0] as THREE.Mesh;owned.geometry.addEventListener('dispose',()=>meshDisposals++);
 label.material.addEventListener('dispose',()=>materialDisposals++);
 releaseVisual(group);
 assert.equal(spriteDisposals,0);assert.equal(meshDisposals,1);assert.equal(materialDisposals,1);
});

test('releasing a cloned weapon preserves its cached geometry and texture',()=>{
 const geometry=new THREE.BoxGeometry(),texture=new THREE.Texture(),material=new THREE.MeshStandardMaterial({map:texture}),model=new THREE.Mesh(geometry,material);
 model.userData.sharedGeometry=true;let sharedDisposals=0,materialDisposals=0;
 geometry.addEventListener('dispose',()=>sharedDisposals++);texture.addEventListener('dispose',()=>sharedDisposals++);material.addEventListener('dispose',()=>materialDisposals++);
 releaseVisual(model);assert.equal(sharedDisposals,0);assert.equal(materialDisposals,1);
 geometry.dispose();texture.dispose();
});

for(const map of MAPS)test(`${map}: every item can be collected repeatedly without stopping movement`,()=>{
 const initial=createGame([makePlayer('human','Human',0)],map);
 for(const item of initial.pickups){
  const s=createGame([makePlayer('human','Human',0)],map),p=s.players[0],pickup=s.pickups[item.id];
  Object.assign(pickup,{x:item.x,z:item.z});
  for(const flag of s.flags){flag.x=100;flag.z=100;}
  for(const other of s.pickups)other.timer=1e9;
  let route:{start:{x:number;z:number};end:{x:number;z:number}}|undefined;
  for(let angle=0;angle<Math.PI*2;angle+=Math.PI/8){
   const offset={x:Math.cos(angle)*1.7,z:Math.sin(angle)*1.7},start={x:item.x-offset.x,z:item.z-offset.z},end={x:item.x+offset.x,z:item.z+offset.z};
   if(walkable(start,.5,map)&&walkable(end,.5,map)&&findPath(start,end,map).length===1){route={start,end};break;}
  }
  assert(route,`No unobstructed approach to ${item.type}`);Object.assign(p,route.start);
  for(let pass=0;pass<4;pass++){
   pickup.timer=0;p.hp=20;p.mana=0;
   const destination=pass%2===0?route.end:route.start;command(s,p,{type:'move',point:destination});
   let collected=false;
   for(let tick=0;tick<200&&p.path.length;tick++){step(s);assert(walkable(p,.5,map));if(pickup.timer>0)collected=true;}
   assert(collected,`${item.type} was not collected`);assert(dist(p,destination)<.01,`${item.type} stopped movement`);
  }
 }
});
