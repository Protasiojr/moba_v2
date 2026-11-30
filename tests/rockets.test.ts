import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,makePlayer,fire,step} from '../src/server/game';
import {WEAPONS} from '../src/shared/config';
const setup=()=>{
 const players=[makePlayer('self','Self',0),makePlayer('near','Near',1),makePlayer('ally','Ally',2),makePlayer('far','Far',3)];
 Object.assign(players[0],{x:0,z:0,weapon:'bazooka',ammo:6});Object.assign(players[1],{x:6,z:0});Object.assign(players[2],{x:2,z:0});Object.assign(players[3],{x:10,z:0});
 const s=createGame(players);for(const i of s.pickups)i.timer=1e9;return {s,p:players[0],near:players[1],ally:players[2],far:players[3]};
};
test('bazooka locks onto the closest living visible enemy regardless of mouse aim',()=>{
 const {s,p,near}=setup();fire(s,p,{x:-10,z:0});const rocket=s.projectiles[0];assert.equal(rocket.targetId,near.id);assert(rocket.vx>0);assert.equal(p.ammo,5);
 fire(s,p,{x:10,z:0});assert.equal(s.projectiles.length,1);
});
test('rocket bends toward a moving target without changing speed, then explodes',()=>{
 const {s,p,near,ally}=setup();fire(s,p,{x:-10,z:0});const rocket=s.projectiles[0];near.z=2;step(s);assert(rocket.vz>0);assert(Math.abs(Math.hypot(rocket.vx,rocket.vz)-13)<1e-6);
 for(let n=0;n<50&&s.projectiles.length;n++)step(s);assert.equal(s.projectiles.length,0);assert.equal(near.hp,100-WEAPONS.bazooka.damage);assert.equal(ally.hp,100);assert(s.events.some(e=>e.type==='explosion'));
});
test('rockets ignore invisible and dead enemies and reacquire after losing a target',()=>{
 const {s,p,near,far}=setup();near.invisible=8;fire(s,p,{x:0,z:5});assert.equal(s.projectiles[0].targetId,far.id);
 near.invisible=0;far.dead=5;step(s);assert.equal(s.projectiles[0].targetId,near.id);
 near.invisible=8;step(s);assert.equal(s.projectiles[0].targetId,undefined);
});
test('without a target in range, the shot follows mouse aim and expires',()=>{
 const {s,p,near,far}=setup();near.x=25;far.x=30;fire(s,p,{x:-10,z:0});const rocket=s.projectiles[0];assert.equal(rocket.targetId,undefined);assert(rocket.vx<0);
 for(let n=0;n<50;n++)step(s);assert.equal(s.projectiles.length,0);
});
test('guided rockets still collide with obstacles',()=>{
 const {s,p,near,far}=setup();Object.assign(p,{x:-15,z:-7});Object.assign(near,{x:-4,z:-7});far.dead=5;fire(s,p,near);
 for(let n=0;n<50&&s.projectiles.length;n++)step(s);assert.equal(s.projectiles.length,0);assert.equal(near.hp,100);assert(s.events.some(e=>e.type==='explosion'&&e.x<-10));
});
