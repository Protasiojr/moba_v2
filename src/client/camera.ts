import * as THREE from 'three/webgpu';

// Rotate the view for team B so attacking always reads from left to right.
export const attackDirection=(team:number)=>team===0?1:-1;
export function followPlayer(camera:THREE.PerspectiveCamera,position:THREE.Vector3,team:number,zoom:number){
 const direction=attackDirection(team);
 const target=position.clone();target.x+=direction*Math.min(6,camera.aspect*4);
 camera.position.copy(target).add(new THREE.Vector3(0,24,22*direction).multiplyScalar(zoom));
 camera.lookAt(target);
 camera.updateMatrixWorld();
}
