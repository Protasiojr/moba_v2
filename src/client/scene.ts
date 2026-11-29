import * as THREE from 'three/webgpu';
import {BASES,COLORS,ITEMS,OBSTACLES} from '../shared/config';
import type {Vec} from '../shared/config';
import type {State,Player} from '../shared/types';
export class Arena {
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,160);renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:new URLSearchParams(location.search).has('webgl')});
 ready=false;plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);ray=new THREE.Raycaster();mouse=new THREE.Vector2();actors=new Map<string,THREE.Group>();objects=new Map<string,THREE.Object3D>();effects:{mesh:THREE.Mesh;life:number}[]=[];marker:THREE.Mesh;focus=new THREE.Vector3();zoom=1;state?:State;self='';lastEvent=0;
 constructor(public host:HTMLElement){
 this.scene.background=new THREE.Color('#101c22');this.scene.fog=new THREE.FogExp2('#101c22',.012);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));this.renderer.shadowMap.enabled=true;host.append(this.renderer.domElement);
 this.scene.add(new THREE.HemisphereLight(0xbcdff6,0x263634,2.5));const sun=new THREE.DirectionalLight(0xffefce,3.5);sun.position.set(-12,25,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-35,right:35,top:28,bottom:-28});this.scene.add(sun);
 this.box(0,-.7,0,49,1.2,33,'#1c3339');this.box(0,-.08,0,47,.15,31,'#314b4a');
 const grid=new THREE.GridHelper(46,46,0x60716b,0x425954);grid.position.y=.015;this.scene.add(grid);
 this.box(0,.025,0,40,.05,5,'#52645e');this.box(0,.03,0,6,.06,25,'#475b57');
 for(const side of [-1,1]){this.box(0,.1,side*15.7,49,.45,.5,'#627271');this.box(side*23.7,.1,0,.5,.45,31,'#627271');}
 for(const o of OBSTACLES){this.box(o.x,.6,o.z,o.w,1.3,o.h,'#435955');this.box(o.x,1.28,o.z,o.w+.1,.15,o.h+.1,'#73847a');for(let i=0;i<3;i++)this.box(o.x-o.w/3+i*o.w/3,1.6,o.z,.4,.6,.4,'#4c6d61');}
 BASES.forEach((b,t)=>{const color=t===0?'#ef7567':'#6bbcff';const base=new THREE.Mesh(new THREE.CylinderGeometry(2.7,2.9,.25,48),this.mat('#334a4b'));base.position.set(b.x,.1,b.z);base.receiveShadow=true;this.scene.add(base);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.5,.055,8,64),new THREE.MeshBasicMaterial({color}));ring.rotation.x=Math.PI/2;ring.position.set(b.x,.27,b.z);this.scene.add(ring);for(const z of [-3.3,3.3]){this.box(b.x,.65,z,.6,1.4,.6,'#667b78');const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.3),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2}));orb.position.set(b.x,1.5,z);this.scene.add(orb);}});
 // Stone fragments and low-poly trees frame the playable ground.
 for(let i=0;i<34;i++){const x=-23+(i*7.37)%46,z=(i%2?1:-1)*(13.9+(i%3)*.3);if(Math.abs(x)<5)continue;const tree=new THREE.Mesh(new THREE.ConeGeometry(.65+(i%3)*.15,2.2,5),this.mat(i%2?'#234f47':'#305c51'));tree.position.set(x,1.4,z);tree.castShadow=true;this.scene.add(tree);this.box(x,.35,z,.22,.8,.22,'#5e6251');}
 this.marker=new THREE.Mesh(new THREE.RingGeometry(.45,.51,40),new THREE.MeshBasicMaterial({color:0xe9d28f,side:THREE.DoubleSide,transparent:true}));this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.scene.add(this.marker);
 window.addEventListener('resize',()=>this.resize());host.addEventListener('wheel',e=>{e.preventDefault();this.zoom=THREE.MathUtils.clamp(this.zoom+e.deltaY*.0005,.65,1.4);},{passive:false});this.resize();
 }
 mat(color:string){return new THREE.MeshStandardMaterial({color,roughness:.85});}
 label(text:string,color='#cbd8d2',width=2.4){const canvas=document.createElement('canvas');canvas.width=384;canvas.height=64;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#0d1c26cc';ctx.fillRect(0,0,384,64);ctx.fillStyle=color;ctx.font='500 28px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,32);const texture=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));sprite.scale.set(width,width/6,1);return sprite;}
 box(x:number,y:number,z:number,w:number,h:number,d:number,color:string){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.scene.add(m);return m;}
 resize(){this.camera.aspect=this.host.clientWidth/this.host.clientHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(this.host.clientWidth,this.host.clientHeight);}
 async init(){await this.renderer.init();this.ready=true;return (this.renderer.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2';}
 ground(clientX:number,clientY:number):Vec {const r=this.renderer.domElement.getBoundingClientRect();this.mouse.set((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.mouse,this.camera);const v=new THREE.Vector3();this.ray.ray.intersectPlane(this.plane,v);return{x:v.x,z:v.z};}
 mark(p:Vec){this.marker.position.set(p.x,.08,p.z);this.marker.visible=true;(this.marker.material as THREE.MeshBasicMaterial).opacity=1;}
 character(p:Player){const g=new THREE.Group(),color=COLORS[p.slot];const torso=new THREE.Mesh(new THREE.CylinderGeometry(.34,.46,.9,6),this.mat(color));torso.position.y=.85;torso.castShadow=true;g.add(torso);const head=new THREE.Mesh(new THREE.IcosahedronGeometry(.3,1),this.mat('#e1d7b9'));head.position.y=1.5;head.castShadow=true;g.add(head);const hood=new THREE.Mesh(new THREE.BoxGeometry(.52,.18,.53),this.mat('#33414a'));hood.position.set(0,1.7,0);g.add(hood);
 for(const x of [-.22,.22]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.23,.35,.27),this.mat('#26353d'));leg.position.set(x,.22,0);g.add(leg);}
 const sword=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.9),this.mat('#d9e4dd'));sword.position.set(.5,.75,.35);g.add(sword);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.57,.65,40),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.04;g.add(ring);
 const shield=new THREE.Mesh(new THREE.SphereGeometry(.95,20,12),new THREE.MeshBasicMaterial({color:'#87cfff',transparent:true,opacity:.2,wireframe:true}));shield.position.y=.8;shield.name='shield';g.add(shield);
 const bar=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.09),new THREE.MeshBasicMaterial({color:'#84e4ae',depthTest:false}));bar.position.y=2.15;bar.name='hp';g.add(bar);
 const name=this.label(p.name,COLORS[p.slot],2);name.position.y=2.55;g.add(name);
 this.scene.add(g);this.actors.set(p.id,g);return g;}
 render(dt:number){
 if(!this.ready)return;
 if(!this.state){for(const g of this.actors.values())g.visible=false;for(const g of this.objects.values())g.visible=false;}
 const s=this.state;
 const me=s?.players.find(p=>p.id===this.self);
 // Follow the actual player position so the closer view stays centered near either base.
 const desired=me?new THREE.Vector3(me.x,0,me.z):new THREE.Vector3(0,0,0);
 this.focus.lerp(desired,1-Math.exp(-dt*5));
 const offset=me?new THREE.Vector3(19,25,23):new THREE.Vector3(24,32,29);
 this.camera.position.copy(this.focus).add(offset.multiplyScalar(this.zoom));
 this.camera.lookAt(this.focus);
 if(s){const ids=new Set(s.players.filter(p=>!p.dead).map(p=>p.id));for(const [id,g] of this.actors)g.visible=ids.has(id);
 for(const p of s.players){if(p.dead)continue;const g=this.actors.get(p.id)||this.character(p);g.visible=true;g.position.lerp(new THREE.Vector3(p.x,0,p.z),1-Math.exp(-dt*18));g.rotation.y=Math.atan2(p.facing.x,p.facing.z);g.getObjectByName('shield')!.visible=p.shield>0;const hp=g.getObjectByName('hp')!;hp.scale.x=p.hp/100;hp.quaternion.copy(this.camera.quaternion);hp.quaternion.premultiply(g.quaternion.clone().invert());g.traverse(obj=>{if(obj instanceof THREE.Mesh&&obj.name!=='shield'){const m=obj.material as THREE.MeshStandardMaterial;m.transparent=p.invisible>0;m.opacity=p.invisible>0?.35:1;}});if(p.stun>0)g.rotation.z=Math.sin(performance.now()*.02)*.08;else g.rotation.z=0;}
 const wanted=new Set<string>();
 const put=(key:string,create:()=>THREE.Object3D,x:number,y:number,z:number)=>{wanted.add(key);let obj=this.objects.get(key);if(!obj){obj=create();this.objects.set(key,obj);this.scene.add(obj);}obj.visible=true;obj.position.set(x,y,z);return obj;};
 for(const i of s.pickups)if(i.timer===0){const obj=put('i'+i.id,()=>{const g=new THREE.Group();const m=new THREE.Mesh(new THREE.OctahedronGeometry(.37),new THREE.MeshStandardMaterial({color:ITEMS[i.type].color,emissive:ITEMS[i.type].color,emissiveIntensity:.7,metalness:.4,roughness:.3}));g.add(m);const ring=new THREE.Mesh(new THREE.TorusGeometry(.6,.035,6,32),new THREE.MeshBasicMaterial({color:ITEMS[i.type].color}));ring.rotation.x=Math.PI/2;ring.position.y=-.5;g.add(ring);return g;},i.x,.8+Math.sin(performance.now()*.002+i.id)*.12,i.z);obj.rotation.y+=dt;}
 for(const f of s.flags){put('f'+f.team,()=>{const g=new THREE.Group();const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.8,8),this.mat('#d7d9ca'));pole.position.y=1.4;g.add(pole);const flag=new THREE.Mesh(new THREE.BoxGeometry(.95,.6,.04),this.mat(f.team===0?COLORS[0]:COLORS[1]));flag.position.set(.47,2.3,0);g.add(flag);return g;},f.x,f.carrier?1:0,f.z);}
 for(const p of s.projectiles)put('p'+p.id,()=>new THREE.Mesh(new THREE.SphereGeometry(p.kind==='bazooka'?.17:.09,8,8),new THREE.MeshBasicMaterial({color:p.kind==='dagger'?'#b5e9ff':'#ffbb6d'})),p.x,.8,p.z);
 for(const [k,o] of this.objects)if(!wanted.has(k)){this.scene.remove(o);o.traverse(c=>{if(c instanceof THREE.Mesh){c.geometry.dispose();(c.material as THREE.Material).dispose();}});this.objects.delete(k);}
 for(const e of s.events)if(e.id>this.lastEvent){this.lastEvent=e.id;const m=new THREE.Mesh(new THREE.RingGeometry(.15,.3,24),new THREE.MeshBasicMaterial({color:e.type==='hit'?'#ef7464':e.type==='explosion'?'#ffc379':'#a5e4dd',transparent:true,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(e.x,.15,e.z);this.scene.add(m);this.effects.push({mesh:m,life:.6});}
 }
 for(const effect of this.effects){effect.life-=dt;effect.mesh.scale.addScalar(dt*4);(effect.mesh.material as THREE.MeshBasicMaterial).opacity=Math.max(0,effect.life);if(effect.life<=0){this.scene.remove(effect.mesh);effect.mesh.geometry.dispose();(effect.mesh.material as THREE.Material).dispose();}}this.effects=this.effects.filter(e=>e.life>0);
 if(this.marker.visible){const m=this.marker.material as THREE.MeshBasicMaterial;m.opacity-=dt;if(m.opacity<=0)this.marker.visible=false;}
 this.renderer.render(this.scene,this.camera);
 }
}
