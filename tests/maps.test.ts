import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,MAP_OBSTACLES,BASES,walkable,dist} from '../src/shared/config';
import {createGame,makePlayer,findPath,step,command} from '../src/server/game';
import {seededRandom} from './random';

for(const map of MAPS){
 test(`${map}: repeated moves near obstacle edges do not strand the player`,()=>{
  const s=createGame([makePlayer('human','Human',0)],map),p=s.players[0];
  for(const item of s.pickups)item.timer=1e9;
  for(const flag of s.flags){flag.x=100;flag.z=100;}
  let seed=89;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const moves=map==='factory'?
   [{x:-27.303634651005268,z:19.143337276764214},{x:-.4334351737052202,z:20.94536559935659}]:
   [{x:27.48200605580368,z:-17.58032546155337},{x:24.560521818697453,z:12.056575578637421}];
  for(let n=0;n<150;n++){let end;do{end={x:random()*68-34,z:random()*44-22};}while(!walkable(end,.5,map));moves.push(end);}
  for(const end of moves){
   command(s,p,{type:'move',point:end});
   assert(p.path.length>0,`No path from ${JSON.stringify(p)} to ${JSON.stringify(end)}`);
   for(let tick=0;tick<750&&p.path.length;tick++){step(s);assert(walkable(p,.5,map));}
   assert(dist(p,end)<.01,`Player stopped at ${p.x},${p.z} instead of ${end.x},${end.z}`);
  }
 });
 test(`${map}: bases and pickups are reachable, obstacles block movement`,()=>{
  const s=createGame([makePlayer('a','A',0),makePlayer('b','B',1)],map);
  assert.equal(s.map,map);
  for(const destination of [...BASES,...s.pickups]){
   assert(walkable(destination,.5,map));
   const path=findPath(BASES[0],destination,map);assert(path.length>0);
   let previous=BASES[0];
   for(const point of path){const length=dist(previous,point);for(let t=0;t<=length;t+=.1){const k=length?t/length:0;assert(walkable({x:previous.x+(point.x-previous.x)*k,z:previous.z+(point.z-previous.z)*k},.5,map));}previous=point;}
  }
  for(const o of MAP_OBSTACLES[map]){assert(!walkable(o,.5,map));const p=s.players[0];command(s,p,{type:'move',point:o});assert.equal(p.target,null);}
 });
 test(`${map}: bots can complete a match`,()=>{
  const s=createGame([0,1,2,3].map(slot=>makePlayer(String(slot),'Bot',slot,true)),map,seededRandom(89));
  for(let i=0;i<30*60*15&&s.winner===null;i++)step(s);
  assert.notEqual(s.winner,null);assert.equal(Math.max(...s.scores),5);
 });
}
