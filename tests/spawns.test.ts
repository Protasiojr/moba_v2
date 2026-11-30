import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,MAPS,dist,walkable,WEAPONS,type MapId} from '../src/shared/config';
import {createGame,makePlayer,findPath,step} from '../src/server/game';
import {pickupPosition} from '../src/server/pickups';
const seeded=(seed:number)=>()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const quadrant=(p:{x:number;z:number})=>(p.x>=0?1:0)+(p.z>=0?2:0);
for(const map of MAPS){
 test(`${map}: random drops cover the map, stay accessible and do not overlap`,()=>{
  const layouts=new Set<string>();
  for(let seed=1;seed<=20;seed++){
   const s=createGame([makePlayer('p','Player',0)],map,seeded(seed));layouts.add(JSON.stringify(s.pickups.map(p=>[p.x,p.z])));
   assert.equal(new Set(s.pickups.map(quadrant)).size,4);
   assert.equal(new Set(s.pickups.filter(p=>p.type in WEAPONS).map(quadrant)).size,4);
   for(const p of s.pickups){assert(walkable(p,1.4,map));assert(BASES.every(b=>dist(b,p)>=5.5));assert(s.pickups.every(q=>q.id===p.id||dist(q,p)>=4));assert(findPath(BASES[0],p,map).length>0);assert(findPath(BASES[1],p,map).length>0);}
  }
  assert.equal(layouts.size,20);
 });
 test(`${map}: respawning changes position and avoids living players`,()=>{
  const s=createGame([makePlayer('p','Player',0)],map,seeded(55)),p=s.pickups[0];
  for(let n=0;n<10;n++){
   const previous={x:p.x,z:p.z};p.timer=.01;step(s,.02);
   assert(dist(p,previous)>.01);assert(walkable(p,1.4,map));assert(s.pickups.every(q=>q===p||dist(q,p)>=4));assert(dist(s.players[0],p)>=4);assert.equal(p.timer,0);
  }
 });
 test(`${map}: unlucky random draws use a safe bounded fallback`,()=>{
  const position=pickupPosition(map,[{x:0,z:0}],()=>.5);assert(walkable(position,1.4,map));assert(dist(position,{x:0,z:0})>=4);
 });
}
