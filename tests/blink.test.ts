import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blinkDestination,SKILLS,walkable,dist,MAPS} from '../src/shared/config';
import {createGame,makePlayer,skill} from '../src/server/game';

for(const map of MAPS)test(`${map}: blink preview and server agree on the tripled radius and obstacles`,()=>{
 assert.equal(SKILLS.blink.range,9);
 for(const [start,aim] of [[{x:0,z:0},{x:30,z:0}],[{x:0,z:0},{x:2,z:0}],[{x:-15,z:-7},{x:0,z:-7}],[{x:33,z:0},{x:50,z:0}]]){
  const p=makePlayer('p','Player',0);Object.assign(p,start);const s=createGame([p],map),preview=blinkDestination(p,aim,map),before=p.mana;
  skill(s,p,'blink',aim);
  if(preview){assert(dist(p,preview)<1e-8);assert.equal(p.mana,before-SKILLS.blink.mana);assert(walkable(p,.5,map));assert(dist(start,p)<=9.000001);}
  else{assert.equal(p.mana,before);assert.equal(p.cd.blink,0);}
 }
 const target=blinkDestination({x:0,z:0},{x:30,z:0},map)!;assert(Math.abs(target.x-9)<1e-8);
});
test('invalid or zero-distance blink does not spend mana or cooldown',()=>{
 const p=makePlayer('p','Player',0),s=createGame([p]);
 for(const point of [p,{x:NaN,z:0},{x:Infinity,z:0}]){skill(s,p,'blink',point);assert.equal(p.mana,100);assert.equal(p.cd.blink,0);}
});
