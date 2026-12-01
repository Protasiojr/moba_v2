import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,makePlayer,fire,step} from '../src/server/game';
import {WEAPONS} from '../src/shared/config';

test('projectiles cannot hit beyond their remaining lifetime during a long tick',()=>{
 const state=createGame([makePlayer('a','A',0),makePlayer('b','B',1)]);
 for(const item of state.pickups)item.timer=1e9;
 Object.assign(state.players[0],{x:0,z:0});Object.assign(state.players[1],{x:1.2,z:0});
 state.projectiles.push({id:-1,owner:'a',team:0,x:0,z:0,vx:13,vz:0,life:.001,damage:35,radius:0,kind:'dagger'});
 step(state,1);assert.equal(state.players[1].hp,100);assert.equal(state.projectiles.length,0);
});
test('grenade splits into exactly three fragments with a three-unit range',()=>{
 const state=createGame([makePlayer('a','A',0)]),player=state.players[0];
 for(const item of state.pickups)item.timer=1e9;
 Object.assign(player,{x:0,z:0,weapon:'grenade',ammo:8});fire(state,player,{x:20,z:0});
 const spec=WEAPONS.grenade;assert.equal(state.projectiles[0].damage,spec.damage*spec.initialDamageFactor);
 step(state,spec.range/10+.001);
 assert.equal(state.projectiles.length,3);
 for(const fragment of state.projectiles){assert.equal(fragment.kind,'grenade-fragment');assert.equal(Math.hypot(fragment.vx,fragment.vz)*fragment.life,3);assert.equal(fragment.damage,spec.damage*spec.fragmentDamageFactor);}
});
