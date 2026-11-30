import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {followPlayer,attackDirection} from '../src/client/camera';
import {BASES} from '../src/shared/config';

for(const team of [0,1])test(`team ${team}: own base stays left, enemy base right and camera follows horizontally`,()=>{
 const direction=attackDirection(team);
 for(const aspect of [1,16/9,21/9])for(const zoom of [.65,1,1.4])for(const x of [-30,0,30]){
  const camera=new THREE.PerspectiveCamera(42,aspect,.1,160),player=new THREE.Vector3(x,0,0);
  followPlayer(camera,player,team,zoom);
  const own=new THREE.Vector3(BASES[team].x,0,0).project(camera),enemy=new THREE.Vector3(BASES[1-team].x,0,0).project(camera);
  assert(own.x<enemy.x);assert(Math.abs(own.y-enemy.y)<1e-6);
  const onScreen=player.clone().project(camera);assert(onScreen.x<0&&onScreen.x>-1);
  const next=player.clone().add(new THREE.Vector3(10*direction,0,0));
  const previousCamera=camera.position.clone();followPlayer(camera,next,team,zoom);
  assert(Math.abs(camera.position.x-previousCamera.x-10*direction)<1e-6);
  assert(Math.abs(next.clone().project(camera).x-onScreen.x)<1e-6);
 }
});
