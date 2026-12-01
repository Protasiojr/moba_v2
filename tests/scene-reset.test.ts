import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {Arena} from '../src/client/scene';

test('leaving a match releases actors, objects and effects without removing terrain',()=>{
 // Construct only the scene under test, without a browser renderer or asset downloads.
 const arena=Object.create(Arena.prototype) as Arena;
 const actor=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());actor.add(body);
 let geometryReleased=false;body.geometry.addEventListener('dispose',()=>{geometryReleased=true;});
 const pickup=new THREE.Group(),terrain=new THREE.Group(),effect=new THREE.Mesh(new THREE.RingGeometry(),new THREE.MeshBasicMaterial()),sprite=new THREE.Sprite(),material=sprite.material;
 arena.scene=new THREE.Scene();arena.scene.add(actor,pickup,terrain,effect,sprite);
 arena.actors=new Map([['player',actor]]);arena.objects=new Map([['pickup',pickup]]);arena.effects=[{mesh:effect,life:1,grow:true}];arena.smokeEffects=[{puffs:[{sprite,material,velocity:new THREE.Vector3()}],life:1,duration:1}];
 arena.marker=new THREE.Mesh();arena.marker.visible=true;arena.focus=new THREE.Vector3(8,0,0);arena.lastEvent=42;
 arena.setBlinkAim=()=>{};arena.setStunAim=()=>{};
 arena.resetMatch();
 assert.equal(arena.state,undefined);assert.equal(arena.lastEvent,0);assert.equal(arena.actors.size,0);assert.equal(arena.objects.size,0);assert.equal(arena.effects.length,0);assert.equal(arena.smokeEffects.length,0);assert.equal(arena.marker.visible,false);
 assert.equal(geometryReleased,true);assert.deepEqual(arena.scene.children,[terrain]);assert.equal(arena.focus.length(),0);
 arena.resetMatch();assert.deepEqual(arena.scene.children,[terrain]);
});
