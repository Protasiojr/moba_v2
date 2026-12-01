import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,makePlayer,command,fire,step} from '../src/server/game';
import {dist,PLAYER_SEPARATION,WEAPONS} from '../src/shared/config';

test('players moving toward each other cannot overlap or pass through each other',()=>{
 const state=createGame([makePlayer('a','A',0),makePlayer('b','B',1)]),[a,b]=state.players;
 for(const item of state.pickups)item.timer=1e9;
 Object.assign(a,{x:-2,z:0});Object.assign(b,{x:2,z:0});
 command(state,a,{type:'move',point:{x:2,z:0}});command(state,b,{type:'move',point:{x:-2,z:0}});
 for(let tick=0;tick<100;tick++){step(state);assert(dist(a,b)>=PLAYER_SEPARATION-1e-6);assert(a.x<b.x);}
});
test('a bot can get around a stationary teammate without overlapping it',()=>{
 const state=createGame([makePlayer('a','A',0,true),makePlayer('ally','Ally',2)]),[bot,ally]=state.players;
 for(const item of state.pickups)item.timer=1e9;
 Object.assign(bot,{x:-4,z:0,think:1e9});Object.assign(ally,{x:-1,z:0});
 command(state,bot,{type:'move',point:{x:4,z:0}});
 for(let tick=0;tick<250;tick++){step(state);assert(dist(bot,ally)>=PLAYER_SEPARATION-1e-6);}
 assert(dist(bot,{x:4,z:0})<.01,JSON.stringify({x:bot.x,z:bot.z}));
});
test('flamethrower respects the 30-degree cone, nine-unit range and friendly fire',()=>{
 const state=createGame([0,1,3,5,2].map(slot=>makePlayer(String(slot),'P',slot))),[a,inside,outside,distant,ally]=state.players;
 Object.assign(a,{x:0,z:0,weapon:'flame',ammo:32});Object.assign(inside,{x:8,z:0});Object.assign(outside,{x:8,z:3});Object.assign(distant,{x:10,z:0});Object.assign(ally,{x:4,z:0});
 fire(state,a,{x:20,z:0});assert.equal(inside.hp,100-WEAPONS.flame.damage);assert.equal(outside.hp,100);assert.equal(distant.hp,100);assert.equal(ally.hp,100);
});
test('industrial cover blocks flamethrower damage',()=>{
 const state=createGame([makePlayer('a','A',0),makePlayer('b','B',1)]),[a,b]=state.players;
 Object.assign(a,{x:-12.5,z:-7,weapon:'flame',ammo:32});Object.assign(b,{x:-5.5,z:-7});
 fire(state,a,b);assert.equal(b.hp,100);
});
