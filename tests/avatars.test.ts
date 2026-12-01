import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {avatarIds,resolveAvatar,DEFAULT_AVATAR} from '../src/shared/avatars';
import {makePlayer,createGame,damage,step} from '../src/server/game';
import * as THREE from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {instantiateAvatar} from '../src/client/avatars';
import {releaseVisual} from '../src/client/pickups';
const robotIds=avatarIds.filter(id=>id.startsWith('robot-'));

test('only known avatars are accepted',()=>{
 for(const id of avatarIds)assert.equal(resolveAvatar(id),id);
 for(const value of [null,{},undefined,'__proto__','../secret','not-an-animal'])assert.equal(resolveAvatar(value),DEFAULT_AVATAR);
});
test('avatar survives death, respawn and a new match',()=>{
 for(const avatar of robotIds){
 const p=makePlayer('human','Player',0,false,avatar),s=createGame([p]);damage(s,p,100,'enemy');
 for(let n=0;n<200;n++)step(s);
 assert.equal(p.dead,0);assert.equal(p.avatar,avatar);
 const rematch=createGame([makePlayer(p.id,p.name,p.slot,p.bot,p.avatar)]);assert.equal(rematch.players[0].avatar,avatar);
 }
});

for(const avatar of robotIds)test(`${avatar} GLB supports independent skeletal animation for multiple players`,async()=>{
 const buffer=readFileSync(path.resolve(`public/assets/avatars/${avatar}.glb`));
 assert(buffer.length<4*1024*1024,'Robot must remain suitable for mobile downloads');
 const loader=new GLTFLoader();
 // Decode the real geometry, skeleton and clips in Node; images need a browser decoder.
 loader.register(()=>({name:'TestTextures',loadTexture:async()=>new THREE.Texture()}));
 const asset=await loader.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'');
 const first=instantiateAvatar(asset.scene),second=instantiateAvatar(asset.scene);
 let skinA:THREE.SkinnedMesh|undefined,skinB:THREE.SkinnedMesh|undefined;
 first.traverse(object=>{if((object as THREE.SkinnedMesh).isSkinnedMesh)skinA=object as THREE.SkinnedMesh;});
 second.traverse(object=>{if((object as THREE.SkinnedMesh).isSkinnedMesh)skinB=object as THREE.SkinnedMesh;});
 assert(skinA&&skinB);assert.notEqual(skinA.skeleton,skinB.skeleton);
 const baseline=skinB.skeleton.bones.map(bone=>bone.quaternion.toArray());
 const mixer=new THREE.AnimationMixer(first);mixer.clipAction(asset.animations.find(clip=>clip.name==='walk')!).play();mixer.update(.2);
 assert(skinA.skeleton.bones.some((bone,index)=>bone.quaternion.toArray().some((value,axis)=>Math.abs(value-baseline[index][axis])>1e-5)));
 assert.deepEqual(skinB.skeleton.bones.map(bone=>bone.quaternion.toArray()),baseline);
 assert.notEqual(skinA.material,skinB.material);
 skinA.skeleton.computeBoneTexture();const texture=skinA.skeleton.boneTexture!;let disposed=false;texture.addEventListener('dispose',()=>{disposed=true;});
 releaseVisual(first);assert.equal(disposed,true);releaseVisual(second);
});
test('all avatar models, previews, animation clips and texture references exist',()=>{
 for(const id of avatarIds){
  const dir=path.resolve('public/assets/avatars'),buffer=readFileSync(path.join(dir,id+'.glb'));
  assert.equal(buffer.toString('ascii',0,4),'glTF');
  const asset=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
  assert(existsSync(path.join(dir,id+'.png')));
  for(const entry of [...(asset.images??[]),...(asset.buffers??[])])if(entry.uri&&!entry.uri.startsWith('data:'))assert(existsSync(path.join(dir,entry.uri)));
  for(const clip of ['idle','walk','run'])assert(asset.animations.some((a:{name:string})=>a.name===clip));
 }
});
