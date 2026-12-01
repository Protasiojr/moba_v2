import {pickupPosition} from './pickups';
import {DEFAULT_AVATAR,type AvatarId} from '../shared/avatars';
import {BASES,C,EFFECTS,MAP_OBSTACLES,PLAYER_RADIUS,PLAYER_SEPARATION,blinkDestination,dist,walkable,SKILLS,WEAPONS,teamOf,type Vec,type Skill,type Weapon,type Item,type MapId} from '../shared/config';
import type {Player,State,Command,Projectile,GameEvent} from '../shared/types';
let serial=1;
const pickupRandom=new WeakMap<State,()=>number>();
export const makePlayer=(id:string,name:string,slot:number,bot=false,avatar:AvatarId=DEFAULT_AVATAR):Player=>({id,name,avatar,slot,team:teamOf(slot),bot,...BASES[teamOf(slot)],z:(slot>1?2:-2),hp:100,mana:100,armor:0,shield:0,stun:0,boots:0,invisible:0,dead:0,cd:{shield:0,blink:0,dagger:0,stun:0,attack:0},weapon:null,ammo:0,fireCd:0,kills:0,deaths:0,target:null,enemy:null,facing:{x:teamOf(slot)===0?1:-1,z:0},path:[],think:0});
export function createGame(players:Player[],map:MapId='factory',random:()=>number=Math.random):State {
 const types:Item[]=['health','mana','boots','armor','invisible','bazooka','grenade','flame','shotgun','health','mana','health','health','mana','mana'];
 const points:Vec[]=[];for(let i=0;i<types.length;i++)points.push(pickupPosition(map,points,random,i%4));
 const state:State={map,players,flags:BASES.map((b,team)=>({...b,team,carrier:null,dropped:false,timer:0})),pickups:types.map((type,id)=>({...points[id],id,type,timer:0})),projectiles:[],scores:[0,0],time:0,winner:null,events:[]};
 pickupRandom.set(state,random);return state;
}
function event(s:State,type:string,p:Vec,message?:string,details:Partial<Pick<GameEvent,'angle'|'range'|'halfAngle'>>={}){s.events.push({x:p.x,z:p.z,...details,id:serial++,type,message});s.events=s.events.slice(-60);}
function positionClear(s:State,p:Player,position:Vec){return walkable(position,PLAYER_RADIUS,s.map)&&s.players.every(other=>other===p||other.dead>0||dist(position,other)>=PLAYER_SEPARATION-1e-6);}
function pathClearOfPlayers(s:State,p:Player,end:Vec){const dx=end.x-p.x,dz=end.z-p.z,lengthSq=dx*dx+dz*dz;if(lengthSq<1e-12)return true;return s.players.every(other=>{if(other===p||other.dead>0)return true;const t=Math.max(0,Math.min(1,((other.x-p.x)*dx+(other.z-p.z)*dz)/lengthSq)),closest={x:p.x+dx*t,z:p.z+dz*t};return dist(closest,other)>=PLAYER_SEPARATION-1e-6;});}
function findSpawnPosition(s:State,p:Player):Vec{const anchor={x:BASES[p.team].x,z:BASES[p.team].z+(p.slot>1?2:-2)},available=(candidate:Vec)=>walkable(candidate,PLAYER_RADIUS,s.map)&&s.players.every(other=>other===p||other.dead>0||dist(candidate,other)>=PLAYER_SEPARATION);if(available(anchor))return anchor;for(let radius=1.1;radius<=4.4;radius+=1.1)for(let i=0;i<16;i++){const angle=i*Math.PI/8,candidate={x:anchor.x+Math.cos(angle)*radius,z:anchor.z+Math.sin(angle)*radius};if(available(candidate))return candidate;}return anchor;}
function resetFlag(s:State,team:number){Object.assign(s.flags[team],BASES[team],{carrier:null,dropped:false,timer:0});}
export function visible(p:Player,to:Player){return p.team===to.team||p.invisible<=0||!!p.dead;}
export function damage(s:State,v:Player,amount:number,owner:string){
 if(v.dead||v.shield>0)return;
 v.invisible=0;if(v.armor>0){v.armor--;event(s,'armor',v);return;}
 v.hp=Math.max(0,v.hp-amount);event(s,'hit',v);
 if(v.hp===0){v.dead=C.respawn;v.boots=0;v.invisible=0;v.armor=0;v.deaths++;v.target=null;v.path=[];v.enemy=null;const killer=s.players.find(p=>p.id===owner);if(killer&&killer.team!==v.team)killer.kills++;
 for(const f of s.flags)if(f.carrier===v.id){f.carrier=null;f.dropped=true;f.timer=C.flagReturn;f.x=v.x;f.z=v.z;}
 event(s,'death',v,`${v.name} foi eliminado`);}
}
function nearestRocketTarget(s:State,origin:Vec,team:number,range:number){
 return s.players.filter(v=>v.team!==team&&!v.dead&&v.invisible<=0&&dist(v,origin)<=range).sort((a,b)=>dist(a,origin)-dist(b,origin))[0];
}
function shoot(s:State,p:Player,point:Vec,kind:Projectile['kind'],damage:number,range:number,radius=0,angle=0){
 const target=kind==='bazooka'?nearestRocketTarget(s,p,p.team,range):undefined;
 const aim=target??point,a=Math.atan2(aim.z-p.z,aim.x-p.x)+angle;const speed=kind==='grenade'?10:kind==='shotgun'?24:13;
 s.projectiles.push({id:serial++,owner:p.id,team:p.team,x:p.x,z:p.z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,life:range/speed,damage,radius,kind,targetId:target?.id});
}
function steerRocket(s:State,shot:Projectile,dt:number){
 const speed=Math.hypot(shot.vx,shot.vz);
 let target=s.players.find(v=>v.id===shot.targetId&&v.team!==shot.team&&!v.dead&&v.invisible<=0);
 if(!target)target=nearestRocketTarget(s,shot,shot.team,Math.max(0,shot.life)*speed);
 shot.targetId=target?.id;if(!target)return;
 const current=Math.atan2(shot.vz,shot.vx),desired=Math.atan2(target.z-shot.z,target.x-shot.x);
 const difference=Math.atan2(Math.sin(desired-current),Math.cos(desired-current));
 const angle=current+Math.max(-6*dt,Math.min(6*dt,difference));
 shot.vx=Math.cos(angle)*speed;shot.vz=Math.sin(angle)*speed;
}
export function skill(s:State,p:Player,key:Skill,point:Vec,target?:string){
 const spec=SKILLS[key];if(!spec||p.dead||p.stun>0||p.cd[key]>0||p.mana<spec.mana||s.winner!==null)return;
 const enemy=s.players.find(v=>v.id===target&&v.team!==p.team&&!v.dead&&visible(v,p));
 if(key==='stun'&&(!enemy||dist(p,enemy)>SKILLS.stun.range))return;
 if(key==='attack'&&(!enemy||dist(p,enemy)>1.8))return;
 if(key==='blink'){
 const best=blinkDestination(p,point,s.map,s.players.filter(other=>other!==p&&other.dead<=0));if(!best)return;event(s,'blink',p);p.x=best.x;p.z=best.z;p.path=p.target?findPath(p,p.target,s.map):[];
 }
 p.mana-=spec.mana;p.cd[key]=spec.cd;if(key==='dagger'||key==='stun'||key==='attack')p.invisible=0;
 if(key==='shield')p.shield=SKILLS.shield.duration;
 if(key==='dagger')shoot(s,p,point,'dagger',35,10);
 if(key==='stun'&&enemy&&enemy.shield<=0)enemy.stun=SKILLS.stun.duration;
 if(key==='attack'&&enemy)damage(s,enemy,20,p.id);
 event(s,key,p);
}
export function fire(s:State,p:Player,point:Vec){
 if(!p.weapon||p.ammo<=0||p.fireCd>0||p.dead||p.stun>0||s.winner!==null)return;
 const w=WEAPONS[p.weapon];p.fireCd=w.cd;p.ammo--;p.invisible=0;
 if(p.weapon==='flame'){const a=Math.atan2(point.z-p.z,point.x-p.x),halfAngle=Math.PI/12;for(const v of s.players)if(v.team!==p.team&&!v.dead&&dist(p,v)<=w.range){const diff=Math.atan2(Math.sin(Math.atan2(v.z-p.z,v.x-p.x)-a),Math.cos(Math.atan2(v.z-p.z,v.x-p.x)-a));if(Math.abs(diff)<=halfAngle&&lineClear(p,v,s.map))damage(s,v,w.damage,p.id);}event(s,'flame',p,undefined,{angle:a,range:w.range,halfAngle});}
 else if(p.weapon==='grenade')shoot(s,p,point,'grenade',w.damage*WEAPONS.grenade.initialDamageFactor,w.range,w.radius);
 else if(p.weapon==='shotgun')for(let i=0;i<6;i++)shoot(s,p,point,'shotgun',8,6,0,(i-2.5)*.09);
 else shoot(s,p,point,p.weapon,w.damage,w.range,w.radius);
 if(p.weapon!=='flame')event(s,p.weapon,p);
}
export function command(s:State,p:Player,c:Command){
 if(p.dead||p.stun>0||s.winner!==null)return;
 if(c.type==='move'){if(walkable(c.point,.5,s.map)){p.target=c.point;p.enemy=null;p.path=findPath(p,c.point,s.map);}}
 if(c.type==='target'){const v=s.players.find(v=>v.id===c.id&&v.team!==p.team&&!v.dead&&visible(v,p));if(v)p.enemy=v.id;}
 if(c.type==='stop'){p.target=null;p.path=[];p.enemy=null;}
 if(c.type==='skill')skill(s,p,c.skill,c.point,c.target);
 if(c.type==='fire')fire(s,p,c.point);
}
function lineClear(a:Vec,b:Vec,map:MapId='factory',radius=.1){
 if(!walkable(a,radius,map)||!walkable(b,radius,map))return false;
 // Intersect the whole segment with expanded obstacle rectangles, including corners.
 for(const o of MAP_OBSTACLES[map]){
  let enter=0,exit=1,intersects=true;
  for(const [start,delta,center,half] of [[a.x,b.x-a.x,o.x,o.w/2+radius],[a.z,b.z-a.z,o.z,o.h/2+radius]]){
   if(Math.abs(delta)<1e-10){if(Math.abs(start-center)>=half){intersects=false;break;}}
   else {let lo=(center-half-start)/delta,hi=(center+half-start)/delta;if(lo>hi)[lo,hi]=[hi,lo];enter=Math.max(enter,lo);exit=Math.min(exit,hi);if(enter>=exit-1e-9){intersects=false;break;}}
  }
  if(intersects)return false;
 }
 return true;
}
// Connect the actual position to a visible grid node; rounding can land inside a wall.
export function findPath(start:Vec,end:Vec,map:MapId='factory'):Vec[]{
 if(!walkable(start,.5,map)||!walkable(end,.5,map))return [];
 if(lineClear(start,end,map,.5))return [{...end}];
 const candidates:Vec[]=[];
 for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
  const v={x:Math.round(start.x)+dx,z:Math.round(start.z)+dz};
  if(walkable(v,.5,map)&&lineClear(start,v,map,.5))candidates.push(v);
 }
 candidates.sort((a,b)=>dist(start,a)-dist(start,b));const a=candidates[0];if(!a)return [];
 const key=(v:Vec)=>`${v.x},${v.z}`;
 type Entry={v:Vec;g:number;f:number};
 const open:Entry[]=[],cost=new Map([[key(a),0]]),from=new Map<string,Vec>(),closed=new Set<string>();
 const push=(e:Entry)=>{open.push(e);let i=open.length-1;while(i>0){const parent=(i-1)>>1;if(open[parent].f<=e.f)break;open[i]=open[parent];i=parent;}open[i]=e;};
 const pop=()=>{const first=open[0],last=open.pop()!;if(open.length){let i=0;while(i*2+1<open.length){let child=i*2+1;if(child+1<open.length&&open[child+1].f<open[child].f)child++;if(open[child].f>=last.f)break;open[i]=open[child];i=child;}open[i]=last;}return first;};
 push({v:a,g:0,f:dist(a,end)});
 while(open.length){
  const {v:cur,g}=pop(),curKey=key(cur);if(closed.has(curKey)||g!==cost.get(curKey))continue;closed.add(curKey);
  if(dist(cur,end)<=2&&lineClear(cur,end,map,.5)){
   const path:Vec[]=[{...end}];let n=cur;while(key(n)!==key(a)){path.unshift(n);n=from.get(key(n))!;}path.unshift(a);return path;
  }
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const n={x:cur.x+dx,z:cur.z+dz},k=key(n);if(closed.has(k)||!lineClear(cur,n,map,.5))continue;
   const next=g+Math.hypot(dx,dz);if(next<(cost.get(k)??Infinity)){cost.set(k,next);from.set(k,cur);push({v:n,g:next,f:next+dist(n,end)});}
  }
 }
 return [];
}
function bot(s:State,p:Player){
 const enemies=s.players.filter(v=>v.team!==p.team&&!v.dead&&visible(v,p)&&dist(v,p)<12).sort((a,b)=>dist(a,p)-dist(b,p));const e=enemies[0];
 const carried=s.flags.find(f=>f.carrier===p.id);let destination:Vec=carried?BASES[p.team]:s.flags[1-p.team];
 const own=s.flags[p.team];if(own.dropped)destination=own;else if(own.carrier){const thief=s.players.find(v=>v.id===own.carrier);if(thief&&visible(thief,p))destination=thief;}
 if(!carried&&p.hp<45){const heal=s.pickups.filter(i=>i.type==='health'&&i.timer===0).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(heal)destination=heal;}
 else if(!carried&&e&&dist(e,p)<7)destination=e;
 else if(!carried&&!p.weapon){const w=s.pickups.filter(i=>i.type in WEAPONS&&i.timer===0).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(w&&dist(p,w)<8)destination=w;}
 p.target={x:destination.x,z:destination.z};p.path=findPath(p,p.target,s.map);
 if(e){if(dist(p,e)<1.8)skill(s,p,'attack',e,e.id);if(dist(p,e)<6&&p.mana>=70)skill(s,p,'stun',e,e.id);if(lineClear(p,e,s.map)&&dist(p,e)<10)skill(s,p,'dagger',e,e.id);if(p.weapon&&lineClear(p,e,s.map))fire(s,p,e);if(p.hp<50)skill(s,p,'shield',p);}
 if(carried&&dist(p,BASES[p.team])>5)skill(s,p,'blink',BASES[p.team]);
}
export function step(s:State,dt=C.tick*C.gameSpeed){
 if(s.winner!==null)return;s.time+=dt;
 for(const p of s.players){
 if(p.dead>0){p.dead=Math.max(0,p.dead-dt);if(p.dead===0){const spawn=findSpawnPosition(s,p),fresh=makePlayer(p.id,p.name,p.slot,p.bot,p.avatar);Object.assign(p,fresh,{x:spawn.x,z:spawn.z,kills:p.kills,deaths:p.deaths});event(s,'respawn',p);}continue;}
 for(const k of ['shield','stun','boots','invisible','fireCd'] as const)p[k]=Math.max(0,p[k]-dt);
 for(const k of Object.keys(p.cd) as Skill[])p.cd[k]=Math.max(0,p.cd[k]-dt);
 p.mana=Math.min(100,p.mana+C.manaRegen*dt);if(p.stun>0)continue;
 if(p.bot){p.think-=dt;if(p.think<=0){p.think=.35;bot(s,p);}}
 if(p.enemy){const e=s.players.find(e=>e.id===p.enemy&&!e.dead&&visible(e,p));if(!e){p.enemy=null;p.path=[];}else if(dist(p,e)<=1.65){p.path=[];skill(s,p,'attack',e,e.id);}else {p.think-=dt;if(p.think<=0){p.think=.3;p.path=findPath(p,e,s.map);}}}
 const dest=p.path[0];if(dest){const d=dist(p,dest);const move=Math.min(d,C.speed*(p.boots>0?2:1)*dt);
 if(d<1e-6){p.path.shift();}else{
  const direction={x:(dest.x-p.x)/d,z:(dest.z-p.z)/d},next={x:p.x+direction.x*move,z:p.z+direction.z*move};
  const canMove=(candidate:Vec)=>dist(p,candidate)>1e-8&&lineClear(p,candidate,s.map,PLAYER_RADIUS)&&positionClear(s,p,candidate)&&pathClearOfPlayers(s,p,candidate);
  const candidates=[next,{x:next.x,z:p.z},{x:p.x,z:next.z}];let chosen=candidates.filter(canMove).sort((a,b)=>dist(p,b)-dist(p,a))[0];
  // Bots yield sideways when an actor blocks their static-map path.
  if(p.bot&&(!chosen||!positionClear(s,p,next)||!pathClearOfPlayers(s,p,next))){const side=p.slot<2?1:-1;chosen=[side,-side].map(sign=>({x:p.x-direction.z*move*sign,z:p.z+direction.x*move*sign})).find(canMove)??chosen;}
  if(chosen){p.facing={x:(chosen.x-p.x)/dist(p,chosen),z:(chosen.z-p.z)/dist(p,chosen)};p.x=chosen.x;p.z=chosen.z;if(chosen===next&&move>=d-1e-6)p.path.shift();}
  else if(!lineClear(p,next,s.map,PLAYER_RADIUS))p.path=p.target?findPath(p,p.target,s.map):[];
 }}
 }
 for(const shot of [...s.projectiles]){
 const timedGrenade=shot.kind==='grenade'||shot.kind==='grenade-fragment',travelTime=Math.max(0,Math.min(dt,shot.life));
 shot.life-=dt;const steps=Math.max(1,Math.ceil(Math.hypot(shot.vx,shot.vz)*travelTime/.2));let hit=false;
 for(let i=0;i<steps&&!hit;i++){if(shot.kind==='bazooka')steerRocket(s,shot,travelTime/steps);shot.x+=shot.vx*travelTime/steps;shot.z+=shot.vz*travelTime/steps;if(!walkable(shot,.05,s.map)){hit=true;break;}if(!timedGrenade){const v=s.players.find(p=>p.team!==shot.team&&!p.dead&&dist(p,shot)<.65);if(v){if(!shot.radius)damage(s,v,shot.damage,shot.owner);hit=true;}}}
 if(hit||shot.life<=0){if(shot.radius){for(const p of s.players)if(p.team!==shot.team&&!p.dead&&dist(p,shot)<=shot.radius)damage(s,p,shot.damage,shot.owner);event(s,'explosion',shot);if(shot.kind==='grenade'){const direction=Math.atan2(shot.vz,shot.vx),speed=10;for(const spread of [-Math.PI/3,0,Math.PI/3]){const angle=direction+spread;s.projectiles.push({id:serial++,owner:shot.owner,team:shot.team,x:shot.x,z:shot.z,vx:Math.cos(angle)*speed,vz:Math.sin(angle)*speed,life:WEAPONS.grenade.fragmentRange/speed,damage:WEAPONS.grenade.damage*WEAPONS.grenade.fragmentDamageFactor,radius:shot.radius,kind:'grenade-fragment'});}}}s.projectiles=s.projectiles.filter(v=>v.id!==shot.id);}
 }
 for(const i of s.pickups){const waiting=i.timer>0;i.timer=Math.max(0,i.timer-dt);if(i.timer>0)continue;if(waiting){Object.assign(i,pickupPosition(s.map,[...s.pickups.filter(v=>v.id!==i.id),...s.players.filter(p=>!p.dead)],pickupRandom.get(s)??Math.random));}const p=s.players.find(p=>!p.dead&&dist(p,i)<1);if(!p)continue;
 if(i.type==='mana')p.mana=Math.min(100,p.mana+50);else if(i.type==='health')p.hp=Math.min(100,p.hp+100);else if(i.type==='boots')p.boots=EFFECTS.bootsDuration;else if(i.type==='armor')p.armor=EFFECTS.armorHits;else if(i.type==='invisible'){if(!s.flags.some(f=>f.carrier===p.id))p.invisible=EFFECTS.invisibleDuration;}else{p.weapon=i.type as Weapon;p.ammo=WEAPONS[p.weapon].ammo;}
 i.timer=i.type in WEAPONS?C.weaponRespawn:C.itemRespawn;event(s,'pickup',p);
 }
 for(const f of s.flags){
 if(f.carrier){const p=s.players.find(p=>p.id===f.carrier)!;f.x=p.x;f.z=p.z;p.invisible=0;const home=s.flags[p.team];if(dist(p,BASES[p.team])<1.8&&!home.carrier&&!home.dropped){s.scores[p.team]++;resetFlag(s,f.team);event(s,'capture',p,`${p.name} capturou a bandeira!`);if(s.scores[p.team]>=C.win){s.winner=p.team;event(s,'victory',p);return;}}}
 else{if(f.dropped){f.timer-=dt;if(f.timer<=0){resetFlag(s,f.team);continue;}}for(const p of s.players){if(p.dead||dist(p,f)>1.2)continue;if(p.team===f.team){if(f.dropped){resetFlag(s,f.team);event(s,'return',p);}continue;}f.carrier=p.id;f.dropped=false;p.invisible=0;event(s,'flag',p,`${p.name} pegou a bandeira`);break;}}
 }
}
