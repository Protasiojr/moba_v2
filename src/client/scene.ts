import {statusBar,segmentedStatusBar,updateStatusBar,updateSegmentedStatusBar,shieldStatus,applyInvisibility} from './status';
import * as THREE from 'three/webgpu';
import {followPlayer} from './camera';
import {C,EFFECTS,SKILLS,blinkDestination,dist,BASES,COLORS,ITEMS} from '../shared/config';
import {avatarVisual,animateAvatar} from './avatars';
import {buildMap} from './maps';
import {pickupVisual,weaponVisual,releaseVisual} from './pickups';
import type {Vec,MapId} from '../shared/config';
import type {State,Player} from '../shared/types';
type FlamePuff={sprite:THREE.Sprite;material:THREE.SpriteMaterial;velocity:THREE.Vector3};
type FlameEffect={puffs:FlamePuff[];life:number;duration:number};
let orangeSmokeTexture:THREE.CanvasTexture|undefined;
function getOrangeSmokeTexture(){
 if(orangeSmokeTexture)return orangeSmokeTexture;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const context=canvas.getContext('2d')!;
 for(const [x,y,r,opacity] of [[45,55,38,.64],[82,47,34,.55],[69,80,42,.58],[38,86,27,.4],[95,87,25,.38]] as const){const gradient=context.createRadialGradient(x,y,1,x,y,r);gradient.addColorStop(0,`rgba(255,255,255,${opacity})`);gradient.addColorStop(.52,`rgba(255,255,255,${opacity*.58})`);gradient.addColorStop(1,'rgba(255,255,255,0)');context.fillStyle=gradient;context.beginPath();context.arc(x,y,r,0,Math.PI*2);context.fill();}
 orangeSmokeTexture=new THREE.CanvasTexture(canvas);orangeSmokeTexture.colorSpace=THREE.SRGBColorSpace;return orangeSmokeTexture;
}
function flameSmoke(x:number,z:number,angle:number,range:number,halfAngle:number):FlameEffect{
 const puffs:FlamePuff[]=[],texture=getOrangeSmokeTexture();
 for(let layer=0;layer<6;layer++)for(let side=0;side<3;side++){
  const direction=angle+(side-1)*halfAngle*.72+(Math.random()-.5)*halfAngle*.3,distance=range*(layer+.6+Math.random()*.3)/6,size=.9+Math.random()*.65+layer*.14;
  const material=new THREE.SpriteMaterial({map:texture,color:'#ff792c',transparent:true,opacity:.56,depthWrite:false});
  const sprite=new THREE.Sprite(material);sprite.position.set(x+Math.cos(direction)*distance,.7+Math.random()*1.2,z+Math.sin(direction)*distance);sprite.scale.set(size,size*1.35,1);
  const speed=.35+Math.random()*.5;puffs.push({sprite,material,velocity:new THREE.Vector3(Math.cos(direction)*speed,.35+Math.random()*.55,Math.sin(direction)*speed)});
 }
 return {puffs,life:.48,duration:.48};
}
export class Arena {
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,160);renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:new URLSearchParams(location.search).has('webgl')});
 mapId?:MapId;terrain?:ReturnType<typeof buildMap>;
 setMap(id:MapId){if(this.mapId===id)return;this.mapId=id;if(this.terrain){this.scene.remove(this.terrain.group);this.terrain.dispose();}this.terrain=buildMap(id);this.scene.add(this.terrain.group);this.scene.background=new THREE.Color(id==='space'?'#0b1528':'#1b2229');}
 blinkAiming=false;blinkPointer?:{x:number;y:number};blinkRange=new THREE.Group();blinkTarget=new THREE.Mesh(new THREE.RingGeometry(.38,.48,32),new THREE.MeshBasicMaterial({color:'#79efad',side:THREE.DoubleSide,depthWrite:false}));
 setBlinkAim(enabled:boolean){this.blinkAiming=enabled;this.blinkRange.visible=enabled;this.blinkTarget.visible=enabled;this.host.classList.toggle('blink-aiming',enabled);if(enabled&&!this.blinkPointer){const r=this.host.getBoundingClientRect();this.blinkPointer={x:r.left+r.width/2,y:r.top+r.height/2};}}
 stunAiming=false;stunRange=new THREE.Group();stunTarget=new THREE.Mesh(new THREE.RingGeometry(.38,.5,32),new THREE.MeshBasicMaterial({color:'#f36969',side:THREE.DoubleSide,depthWrite:false}));
 setStunAim(enabled:boolean){this.stunAiming=enabled;this.stunRange.visible=enabled;this.stunTarget.visible=enabled;this.host.classList.toggle('stun-aiming',enabled);if(enabled&&!this.blinkPointer){const r=this.host.getBoundingClientRect();this.blinkPointer={x:r.left+r.width/2,y:r.top+r.height/2};}}
 ready=false;plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);ray=new THREE.Raycaster();mouse=new THREE.Vector2();actors=new Map<string,THREE.Group>();objects=new Map<string,THREE.Object3D>();effects:{mesh:THREE.Mesh;life:number;grow:boolean}[]=[];smokeEffects:FlameEffect[]=[];marker:THREE.Mesh;focus=new THREE.Vector3();zoom=1;state?:State;self='';lastEvent=0;
 constructor(public host:HTMLElement){
 this.scene.background=new THREE.Color('#101c22');this.scene.fog=new THREE.FogExp2('#101c22',.012);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));this.renderer.shadowMap.enabled=true;host.append(this.renderer.domElement);
 this.scene.add(new THREE.HemisphereLight(0xbcdff6,0x263634,2.5));const sun=new THREE.DirectionalLight(0xffefce,3.5);sun.position.set(-12,25,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-C.width/2-8,right:C.width/2+8,top:C.height/2+12,bottom:-C.height/2-12});this.scene.add(sun);
 this.setMap('factory');
 BASES.forEach((b,t)=>{const color=t===0?'#ef7567':'#6bbcff';const base=new THREE.Mesh(new THREE.CylinderGeometry(2.7,2.9,.25,48),this.mat('#334a4b'));base.position.set(b.x,.1,b.z);base.receiveShadow=true;this.scene.add(base);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.5,.055,8,64),new THREE.MeshBasicMaterial({color}));ring.rotation.x=Math.PI/2;ring.position.set(b.x,.27,b.z);this.scene.add(ring);for(const z of [-3.3,3.3]){this.box(b.x,.65,z,.6,1.4,.6,'#667b78');const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.3),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2}));orb.position.set(b.x,1.5,z);this.scene.add(orb);}});
 const rangeEdge=new THREE.Mesh(new THREE.RingGeometry(SKILLS.blink.range-.06,SKILLS.blink.range+.06,96),new THREE.MeshBasicMaterial({color:'#76dfeb',transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false}));
 const rangeFill=new THREE.Mesh(new THREE.CircleGeometry(SKILLS.blink.range,96),new THREE.MeshBasicMaterial({color:'#76dfeb',transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false}));
 this.blinkRange.add(rangeFill,rangeEdge);this.blinkRange.rotation.x=-Math.PI/2;this.blinkTarget.rotation.x=-Math.PI/2;this.scene.add(this.blinkRange,this.blinkTarget);this.setBlinkAim(false);
 const stunEdge=new THREE.Mesh(new THREE.RingGeometry(SKILLS.stun.range-.06,SKILLS.stun.range+.06,96),new THREE.MeshBasicMaterial({color:'#f3a18f',transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
 const stunFill=new THREE.Mesh(new THREE.CircleGeometry(SKILLS.stun.range,96),new THREE.MeshBasicMaterial({color:'#f3a18f',transparent:true,opacity:.05,side:THREE.DoubleSide,depthWrite:false}));
 this.stunRange.add(stunFill,stunEdge);this.stunRange.rotation.x=-Math.PI/2;this.stunTarget.rotation.x=-Math.PI/2;this.scene.add(this.stunRange,this.stunTarget);this.setStunAim(false);
 this.marker=new THREE.Mesh(new THREE.RingGeometry(.45,.51,40),new THREE.MeshBasicMaterial({color:0xe9d28f,side:THREE.DoubleSide,transparent:true}));this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.scene.add(this.marker);
 window.addEventListener('resize',()=>this.resize());host.addEventListener('wheel',e=>{e.preventDefault();this.zoom=THREE.MathUtils.clamp(this.zoom+e.deltaY*.0005,.65,1.4);},{passive:false});this.resize();
 }
 mat(color:string){return new THREE.MeshStandardMaterial({color,roughness:.85});}
 label(text:string,color='#cbd8d2',width=2.4){const canvas=document.createElement('canvas');canvas.width=384;canvas.height=64;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#0d1c26cc';ctx.fillRect(0,0,384,64);ctx.fillStyle=color;ctx.font='500 28px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,32);const texture=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));sprite.scale.set(width,width/6,1);return sprite;}
 box(x:number,y:number,z:number,w:number,h:number,d:number,color:string){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.scene.add(m);return m;}
 resize(){this.camera.aspect=this.host.clientWidth/this.host.clientHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(this.host.clientWidth,this.host.clientHeight);}
 resetMatch(){
  this.state=undefined;this.lastEvent=0;this.setBlinkAim(false);this.setStunAim(false);this.blinkPointer=undefined;
  for(const object of [...this.actors.values(),...this.objects.values(),...this.effects.map(effect=>effect.mesh)]){this.scene.remove(object);releaseVisual(object);}
  for(const effect of this.smokeEffects)for(const puff of effect.puffs){this.scene.remove(puff.sprite);puff.material.dispose();}
  this.actors.clear();this.objects.clear();this.effects=[];this.smokeEffects=[];this.marker.visible=false;this.focus.set(0,0,0);
 }
 async init(){await this.renderer.init();this.ready=true;return (this.renderer.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2';}
 ground(clientX:number,clientY:number):Vec {const r=this.renderer.domElement.getBoundingClientRect();this.mouse.set((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.mouse,this.camera);const v=new THREE.Vector3();this.ray.ray.intersectPlane(this.plane,v);return{x:v.x,z:v.z};}
 mark(p:Vec){this.marker.position.set(p.x,.08,p.z);this.marker.visible=true;(this.marker.material as THREE.MeshBasicMaterial).opacity=1;}
 character(p:Player){const g=new THREE.Group(),color=COLORS[p.slot];
 const body=avatarVisual(p.avatar);body.name='cube-avatar';g.add(body);g.userData.avatar=p.avatar;
 const ring=new THREE.Mesh(new THREE.RingGeometry(.57,.65,40),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.04;g.add(ring);
 const shield=new THREE.Mesh(new THREE.SphereGeometry(1.1,24,16),new THREE.MeshBasicMaterial({color:'#a5adb8',transparent:true,opacity:.2,depthWrite:false}));shield.position.y=.9;shield.name='shield';g.add(shield);
 g.add(statusBar('hp',2.15,'#84e4ae'),statusBar('mana-bar',2.34,'#6b9acb'),segmentedStatusBar('shield-bar',2.53,EFFECTS.armorHits,'#b4bbc5'),statusBar('speed-bar',2.72,'#ed383f'));
 const name=this.label(p.name,COLORS[p.slot],2);name.position.y=2.96;g.add(name);
 g.position.set(p.x,0,p.z);this.scene.add(g);this.actors.set(p.id,g);return g;}
 render(dt:number){
 if(!this.ready)return;
 if(!this.state){for(const g of this.actors.values())g.visible=false;for(const g of this.objects.values())g.visible=false;}
 const s=this.state;
 const me=s?.players.find(p=>p.id===this.self);
 // Interpolate actors first, then lock the camera to the rendered local player.
 if(s)for(const p of s.players){if(p.dead)continue;const g=this.actors.get(p.id)||this.character(p);const target=new THREE.Vector3(p.x,0,p.z);g.userData.moving=g.position.distanceTo(target)>.015;if(g.position.distanceTo(target)>8)g.position.copy(target);else g.position.lerp(target,1-Math.exp(-dt*18));}
 const actor=me?this.actors.get(me.id):undefined;
 if(me)this.focus.copy(actor?.position??new THREE.Vector3(me.x,0,me.z));
 else this.focus.lerp(new THREE.Vector3(),1-Math.exp(-dt*5));
 if(me)followPlayer(this.camera,this.focus,me.team,this.zoom);
 else{this.camera.position.copy(this.focus).add(new THREE.Vector3(0,48,43.5).multiplyScalar(this.zoom));this.camera.lookAt(this.focus);}
 if(this.blinkAiming){
  if(!s||!me||me.dead||me.stun>0||me.cd.blink>0||me.mana<SKILLS.blink.mana||s?.winner!==null)this.setBlinkAim(false);
  else{
   this.blinkRange.position.set(this.focus.x,.045,this.focus.z);
   const pointer=this.blinkPointer!,aim=this.ground(pointer.x,pointer.y),destination=blinkDestination(me,aim,s.map,s.players.filter(other=>other.id!==me.id&&!other.dead));
   this.blinkTarget.position.set(destination?.x??me.x,.075,destination?.z??me.z);
   this.blinkTarget.material.color.set(!destination?'#f36969':dist(destination,aim)>.2?'#e9bf70':'#79efad');
  }
 }
 if(this.stunAiming){
  if(!s||!me||me.dead||me.stun>0||me.cd.stun>0||me.mana<SKILLS.stun.mana||s.winner!==null)this.setStunAim(false);
  else{this.stunRange.position.set(this.focus.x,.045,this.focus.z);const pointer=this.blinkPointer!,aim=this.ground(pointer.x,pointer.y),target=s.players.find(p=>p.team!==me.team&&!p.dead&&dist(p,aim)<1.2);this.stunTarget.position.set(aim.x,.075,aim.z);this.stunTarget.material.color.set(target&&dist(me,target)<=SKILLS.stun.range?'#79efad':'#f36969');}
 }
 if(s){const ids=new Set(s.players.filter(p=>!p.dead).map(p=>p.id));for(const [id,g] of this.actors)g.visible=ids.has(id);
 for(const p of s.players){if(p.dead)continue;const g=this.actors.get(p.id)||this.character(p);g.visible=true;if(g.userData.avatar!==p.avatar){const old=g.getObjectByName('cube-avatar');if(old){g.remove(old);releaseVisual(old);}const body=avatarVisual(p.avatar);body.name='cube-avatar';g.add(body);g.userData.avatar=p.avatar;}animateAvatar(g.getObjectByName('cube-avatar')!,dt,!!g.userData.moving&&p.stun<=0,p.boots>0);if(g.userData.weapon!==p.weapon){const old=g.getObjectByName('equipped');if(old){g.remove(old);releaseVisual(old);}if(p.weapon){const held=weaponVisual(p.weapon,1.35);held.name='equipped';held.position.set(.48,.95,.35);g.add(held);}g.userData.weapon=p.weapon;}g.rotation.y=Math.atan2(p.facing.x,p.facing.z);const protection=shieldStatus(p);g.getObjectByName('shield')!.visible=protection.remaining>0;const facing=this.camera.quaternion.clone().premultiply(g.quaternion.clone().invert());updateStatusBar(g.getObjectByName('hp')!,p.hp,100,facing);updateStatusBar(g.getObjectByName('mana-bar')!,p.mana,100,facing);updateSegmentedStatusBar(g.getObjectByName('shield-bar')!,protection.remaining,protection.duration,facing);updateStatusBar(g.getObjectByName('speed-bar')!,p.boots,EFFECTS.bootsDuration,facing);for(const part of ['cube-avatar','equipped'])applyInvisibility(g.getObjectByName(part),p.invisible>0);if(p.stun>0)g.rotation.z=Math.sin(performance.now()*.02)*.08;else g.rotation.z=0;}
 const wanted=new Set<string>();
 const put=(key:string,create:()=>THREE.Object3D,x:number,y:number,z:number)=>{wanted.add(key);let obj=this.objects.get(key);if(!obj){obj=create();this.objects.set(key,obj);this.scene.add(obj);}obj.visible=true;obj.position.set(x,y,z);return obj;};
 for(const i of s.pickups)if(i.timer===0){const obj=put('i'+i.id,()=>{const g=new THREE.Group();const visual=pickupVisual(i.type);visual.name='pickup-model';g.add(visual);const ring=new THREE.Mesh(new THREE.TorusGeometry(.72,.045,6,32),new THREE.MeshBasicMaterial({color:ITEMS[i.type].color}));ring.rotation.x=Math.PI/2;ring.position.y=-.6;g.add(ring);const name=this.label(ITEMS[i.type].label,ITEMS[i.type].color,3);name.position.y=.95;g.add(name);return g;},i.x,.95+Math.sin(performance.now()*.002+i.id)*.1,i.z);obj.getObjectByName('pickup-model')!.rotation.y+=dt*.6;}
 for(const f of s.flags){put('f'+f.team,()=>{const g=new THREE.Group();const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.8,8),this.mat('#d7d9ca'));pole.position.y=1.4;g.add(pole);const flag=new THREE.Mesh(new THREE.BoxGeometry(.95,.6,.04),this.mat(f.team===0?COLORS[0]:COLORS[1]));flag.position.set(.47,2.3,0);g.add(flag);return g;},f.x,f.carrier?1:0,f.z);}
 for(const p of s.projectiles){const size=p.kind==='bazooka'?.17:p.kind==='grenade'?.13:p.kind==='grenade-fragment'?.075:.09,color=p.kind==='dagger'?'#b5e9ff':p.kind==='grenade-fragment'?'#d8e47c':'#ffbb6d';put('p'+p.id,()=>new THREE.Mesh(new THREE.SphereGeometry(size,8,8),new THREE.MeshBasicMaterial({color})),p.x,.8,p.z);}
 for(const [k,o] of this.objects)if(!wanted.has(k)){if(k.startsWith('i')){o.visible=false;continue;}this.scene.remove(o);releaseVisual(o);this.objects.delete(k);}
 for(const e of s.events)if(e.id>this.lastEvent){this.lastEvent=e.id;if(e.type==='flame'&&e.angle!==undefined&&e.range!==undefined&&e.halfAngle!==undefined){const smoke=flameSmoke(e.x,e.z,e.angle,e.range,e.halfAngle);for(const puff of smoke.puffs)this.scene.add(puff.sprite);this.smokeEffects.push(smoke);continue;}const m=new THREE.Mesh(new THREE.RingGeometry(.15,.3,24),new THREE.MeshBasicMaterial({color:e.type==='hit'?'#ef7464':e.type==='explosion'?'#ffc379':'#a5e4dd',transparent:true,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(e.x,.15,e.z);this.scene.add(m);this.effects.push({mesh:m,life:.6,grow:true});}
 }
 for(const effect of this.effects){effect.life-=dt;if(effect.grow)effect.mesh.scale.addScalar(dt*4);(effect.mesh.material as THREE.MeshBasicMaterial).opacity=Math.max(0,effect.life);if(effect.life<=0){this.scene.remove(effect.mesh);effect.mesh.geometry.dispose();(effect.mesh.material as THREE.Material).dispose();}}this.effects=this.effects.filter(e=>e.life>0);
 for(const effect of this.smokeEffects){effect.life-=dt;const fade=Math.max(0,effect.life/effect.duration);for(const puff of effect.puffs){puff.sprite.position.addScaledVector(puff.velocity,dt);puff.sprite.scale.multiplyScalar(1+dt*.8);puff.material.opacity=.56*fade;}if(effect.life<=0){for(const puff of effect.puffs){this.scene.remove(puff.sprite);puff.material.dispose();}}}this.smokeEffects=this.smokeEffects.filter(effect=>effect.life>0);
 if(this.marker.visible){const m=this.marker.material as THREE.MeshBasicMaterial;m.opacity-=dt;if(m.opacity<=0)this.marker.visible=false;}
 this.renderer.render(this.scene,this.camera);
 }
}
