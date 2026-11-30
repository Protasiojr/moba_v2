import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {avatarIds,resolveAvatar,DEFAULT_AVATAR} from '../src/shared/avatars';
import {makePlayer,createGame,damage,step} from '../src/server/game';

test('only known avatars are accepted',()=>{
 for(const id of avatarIds)assert.equal(resolveAvatar(id),id);
 for(const value of [null,{},undefined,'__proto__','../secret','not-an-animal'])assert.equal(resolveAvatar(value),DEFAULT_AVATAR);
});
test('avatar survives death, respawn and a new match',()=>{
 const p=makePlayer('human','Player',0,false,'animal-cat'),s=createGame([p]);damage(s,p,100,'enemy');
 for(let n=0;n<200;n++)step(s);
 assert.equal(p.dead,0);assert.equal(p.avatar,'animal-cat');
 const rematch=createGame([makePlayer(p.id,p.name,p.slot,p.bot,p.avatar)]);assert.equal(rematch.players[0].avatar,'animal-cat');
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
