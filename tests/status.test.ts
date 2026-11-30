import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {createGame,makePlayer,step,damage,skill} from '../src/server/game';
import {EFFECTS} from '../src/shared/config';
import {statusBar,updateStatusBar,applyInvisibility,shieldStatus} from '../src/client/status';

const setup=()=>{const s=createGame([makePlayer('human','Human',0)]);for(const i of s.pickups)i.timer=1e9;return {s,p:s.players[0]};};
test('collected shield lasts until its four barriers are consumed',()=>{
 const {s,p}=setup(),item=s.pickups.find(i=>i.type==='armor')!;item.timer=0;Object.assign(p,item);step(s);
 assert.equal(p.armor,EFFECTS.armorHits);assert.equal(shieldStatus(p).remaining,EFFECTS.armorHits);
 item.timer=1e9;step(s,5);assert.equal(p.armor,EFFECTS.armorHits);assert.equal(shieldStatus(p).remaining,EFFECTS.armorHits);
 damage(s,p,20,'enemy');assert.equal(p.hp,100);assert.equal(p.armor,3);
 step(s,5);assert.equal(p.armor,3);assert.equal(shieldStatus(p).remaining,3);
 for(let n=0;n<3;n++)damage(s,p,20,'enemy');assert.equal(p.armor,0);assert.equal(shieldStatus(p).remaining,0);
 damage(s,p,20,'enemy');assert.equal(p.hp,80);
});
test('four impacts end the item shield immediately and the Q shield stays independent',()=>{
 const {s,p}=setup();p.armor=EFFECTS.armorHits;
 for(let n=0;n<4;n++)damage(s,p,10,'enemy');assert.equal(p.armor,0);assert.equal(shieldStatus(p).remaining,0);
 skill(s,p,'shield',p);assert.equal(shieldStatus(p).remaining,3);step(s,3);assert.equal(shieldStatus(p).remaining,0);
});
test('speed and invisibility pickups count down and reset at respawn',()=>{
 const {s,p}=setup();
 for(const type of ['boots','invisible']){const i=s.pickups.find(i=>i.type===type)!;i.timer=0;Object.assign(p,{x:i.x,z:i.z});step(s);i.timer=1e9;}
 assert(p.boots>0);assert.equal(p.invisible,EFFECTS.invisibleDuration);step(s,2);assert.equal(p.invisible,6);
 damage(s,p,1000,'enemy');step(s,6);assert.equal(p.boots,0);assert.equal(p.invisible,0);assert.equal(p.armor,0);
});
test('duration bars drain from the right, face the camera and hide at zero',()=>{
 const bar=statusBar('test',2,'#ed383f'),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.7);
 updateStatusBar(bar,5,10,rotation);assert(bar.visible);assert(bar.quaternion.equals(rotation));const fill=bar.getObjectByName('fill')!;assert.equal(fill.scale.x,.5);assert.equal(fill.position.x,-.3);
 updateStatusBar(bar,0,10,rotation);assert(!bar.visible);
});
test('invisibility restores original materials and supports material arrays',()=>{
 const materials=[new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial({opacity:.6,transparent:true})],body=new THREE.Mesh(new THREE.BoxGeometry(),materials);
 applyInvisibility(body,true);assert.equal(materials[0].opacity,.3);assert.equal(materials[1].opacity,.18);assert(!materials[0].depthWrite);
 applyInvisibility(body,false);assert.equal(materials[0].opacity,1);assert.equal(materials[0].transparent,false);assert.equal(materials[1].opacity,.6);assert.equal(materials[1].transparent,true);assert(materials[0].depthWrite);
});

test('shield, movement and blink preserve invisibility; offensive actions cancel it',()=>{
 const {s,p}=setup();p.invisible=8;
 skill(s,p,'shield',p);assert.equal(p.invisible,8);
 const before=p.x;skill(s,p,'blink',{x:p.x+3,z:p.z});assert(p.x>before);assert.equal(p.invisible,8);
 step(s,1);assert.equal(p.invisible,7);
 p.mana=100;skill(s,p,'dagger',{x:0,z:0});assert.equal(p.invisible,0);
});
test('invisibility disables opaque shadows and alpha clipping, then restores them',()=>{
 const material=new THREE.MeshStandardMaterial({alphaTest:.5}),body=new THREE.Mesh(new THREE.BoxGeometry(),material);body.castShadow=true;
 const normal=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());normal.castShadow=false;
 const root=new THREE.Group();root.add(body,normal);
 for(let n=0;n<3;n++){
  applyInvisibility(root,true);assert.equal(body.castShadow,false);assert.equal(material.alphaTest,0);assert.equal(material.opacity,.3);
  applyInvisibility(root,false);assert.equal(body.castShadow,true);assert.equal(normal.castShadow,false);assert.equal(material.alphaTest,.5);assert.equal(material.opacity,1);assert.equal(material.transparent,false);
 }
});
test('invisibility also applies to avatar or weapon meshes loaded during the effect',()=>{
 const root=new THREE.Group();applyInvisibility(root,true);
 const model=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());model.castShadow=true;root.add(model);
 applyInvisibility(root,true);assert.equal(model.material.opacity,.3);assert.equal(model.castShadow,false);
 applyInvisibility(root,false);assert.equal(model.material.opacity,1);assert.equal(model.castShadow,true);
});
