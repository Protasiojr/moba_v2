import {BASES,C,dist,walkable,SKILLS,WEAPONS,teamOf,type Vec,type Skill,type Weapon,type Item} from '../shared/config';
import type {Player,State,Command,Projectile} from '../shared/types';
let serial=1;
export const makePlayer=(id:string,name:string,slot:number,bot=false):Player=>({id,name,slot,team:teamOf(slot),bot,...BASES[teamOf(slot)],z:(slot>1?2:-2),hp:100,mana:100,armor:0,shield:0,stun:0,boots:0,invisible:0,dead:0,cd:{shield:0,blink:0,dagger:0,stun:0,attack:0},weapon:null,ammo:0,fireCd:0,kills:0,deaths:0,target:null,enemy:null,facing:{x:1,z:0},path:[],think:0});
export function createGame(players:Player[]):State {
 const types:Item[]=['health','mana','boots','armor','invisible','bazooka','grenade','flame','shotgun','health','mana'];
 const points:Vec[]=[{x:-14,z:-11},{x:14,z:11},{x:0,z:0},{x:-14,z:11},{x:14,z:-11},{x:-5,z:-3},{x:5,z:3},{x:-5,z:3},{x:5,z:-3},{x:-16,z:5},{x:16,z:-5}];
 return {players,flags:BASES.map((b,team)=>({...b,team,carrier:null,dropped:false,timer:0})),pickups:types.map((type,id)=>({...points[id],id,type,timer:0})),projectiles:[],scores:[0,0],time:0,winner:null,events:[]};
}
function event(s:State,type:string,p:Vec,message?:string){s.events.push({...p,id:serial++,type,message});s.events=s.events.slice(-60);}
function resetFlag(s:State,team:number){Object.assign(s.flags[team],BASES[team],{carrier:null,dropped:false,timer:0});}
export function visible(p:Player,to:Player){return p.team===to.team||p.invisible<=0||!!p.dead;}
export function damage(s:State,v:Player,amount:number,owner:string){
 if(v.dead||v.shield>0)return;
 v.invisible=0;if(v.armor>0){v.armor--;event(s,'armor',v);return;}
 v.hp=Math.max(0,v.hp-amount);event(s,'hit',v);
 if(v.hp===0){v.dead=C.respawn;v.deaths++;v.target=null;v.path=[];v.enemy=null;const killer=s.players.find(p=>p.id===owner);if(killer&&killer.team!==v.team)killer.kills++;
 for(const f of s.flags)if(f.carrier===v.id){f.carrier=null;f.dropped=true;f.timer=C.flagReturn;f.x=v.x;f.z=v.z;}
 event(s,'death',v,`${v.name} foi eliminado`);}
}
function shoot(s:State,p:Player,point:Vec,kind:Projectile['kind'],damage:number,range:number,radius=0,angle=0){
 const a=Math.atan2(point.z-p.z,point.x-p.x)+angle;const speed=kind==='grenade'?Math.min(range,dist(p,point)):kind==='shotgun'?24:13;
 s.projectiles.push({id:serial++,owner:p.id,team:p.team,x:p.x,z:p.z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,life:kind==='grenade'?1:range/speed,damage,radius,kind});
}
export function skill(s:State,p:Player,key:Skill,point:Vec,target?:string){
 const spec=SKILLS[key];if(!spec||p.dead||p.stun>0||p.cd[key]>0||p.mana<spec.mana||s.winner!==null)return;
 const enemy=s.players.find(v=>v.id===target&&v.team!==p.team&&!v.dead&&visible(v,p));
 if(key==='stun'&&(!enemy||dist(p,enemy)>6))return;
 if(key==='attack'&&(!enemy||dist(p,enemy)>1.8))return;
 if(key==='blink'){
 const d=dist(p,point);if(d<.01)return;let best:Vec={x:p.x,z:p.z};for(let i=.15;i<=Math.min(3,d);i+=.15){const v={x:p.x+(point.x-p.x)/d*i,z:p.z+(point.z-p.z)/d*i};if(!walkable(v))break;best=v;}if(dist(best,p)<.1)return;event(s,'blink',p);p.x=best.x;p.z=best.z;p.target=null;p.path=[];
 }
 p.mana-=spec.mana;p.cd[key]=spec.cd;p.invisible=0;
 if(key==='shield')p.shield=3;
 if(key==='dagger')shoot(s,p,point,'dagger',35,10);
 if(key==='stun'&&enemy&&enemy.shield<=0)enemy.stun=3;
 if(key==='attack'&&enemy)damage(s,enemy,20,p.id);
 event(s,key,p);
}
export function fire(s:State,p:Player,point:Vec){
 if(!p.weapon||p.ammo<=0||p.fireCd>0||p.dead||p.stun>0||s.winner!==null)return;
 const w=WEAPONS[p.weapon];p.fireCd=w.cd;p.ammo--;p.invisible=0;
 if(p.weapon==='flame'){const a=Math.atan2(point.z-p.z,point.x-p.x);for(const v of s.players)if(v.team!==p.team&&!v.dead&&dist(p,v)<=4){const diff=Math.atan2(Math.sin(Math.atan2(v.z-p.z,v.x-p.x)-a),Math.cos(Math.atan2(v.z-p.z,v.x-p.x)-a));if(Math.abs(diff)<.55&&lineClear(p,v))damage(s,v,6,p.id);}}
 else if(p.weapon==='shotgun')for(let i=0;i<6;i++)shoot(s,p,point,'shotgun',8,6,0,(i-2.5)*.09);
 else shoot(s,p,point,p.weapon,w.damage,w.range,w.radius);
 event(s,p.weapon,p);
}
export function command(s:State,p:Player,c:Command){
 if(p.dead||p.stun>0||s.winner!==null)return;
 if(c.type==='move'){if(walkable(c.point)){p.target=c.point;p.enemy=null;p.path=findPath(p,c.point);}}
 if(c.type==='target'){const v=s.players.find(v=>v.id===c.id&&v.team!==p.team&&!v.dead&&visible(v,p));if(v)p.enemy=v.id;}
 if(c.type==='stop'){p.target=null;p.path=[];p.enemy=null;}
 if(c.type==='skill')skill(s,p,c.skill,c.point,c.target);
 if(c.type==='fire')fire(s,p,c.point);
}
function lineClear(a:Vec,b:Vec){const d=dist(a,b);for(let t=0;t<d;t+=.3)if(!walkable({x:a.x+(b.x-a.x)*t/d,z:a.z+(b.z-a.z)*t/d},.1))return false;return true;}
// A* on a one-unit grid; shared obstacle footprint keeps bots and humans on valid paths.
export function findPath(start:Vec,end:Vec):Vec[]{
 if(lineClear(start,end))return [end];
 const key=(v:Vec)=>`${v.x},${v.z}`;const a={x:Math.round(start.x),z:Math.round(start.z)},b={x:Math.round(end.x),z:Math.round(end.z)};
 const open=[a],cost=new Map([[key(a),0]]),from=new Map<string,Vec>();let count=0;
 while(open.length&&count++<1800){open.sort((u,v)=>(cost.get(key(u))!+dist(u,b))-(cost.get(key(v))!+dist(v,b)));const cur=open.shift()!;
 if(dist(cur,b)<1.1){const path:Vec[]=[end];let n=cur;while(key(n)!==key(a)){path.unshift(n);n=from.get(key(n))!;}return path;}
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const n={x:cur.x+dx,z:cur.z+dz};if(!walkable(n,.65)||!lineClear(cur,n))continue;const g=cost.get(key(cur))!+Math.hypot(dx,dz);if(g<(cost.get(key(n))??Infinity)){cost.set(key(n),g);from.set(key(n),cur);if(!open.some(v=>key(v)===key(n)))open.push(n);}}
 }return [];
}
function bot(s:State,p:Player){
 const enemies=s.players.filter(v=>v.team!==p.team&&!v.dead&&visible(v,p)&&dist(v,p)<12).sort((a,b)=>dist(a,p)-dist(b,p));const e=enemies[0];
 const carried=s.flags.find(f=>f.carrier===p.id);let destination:Vec=carried?BASES[p.team]:s.flags[1-p.team];
 const own=s.flags[p.team];if(own.dropped)destination=own;else if(own.carrier){const thief=s.players.find(v=>v.id===own.carrier);if(thief&&visible(thief,p))destination=thief;}
 if(!carried&&p.hp<45){const heal=s.pickups.filter(i=>i.type==='health'&&i.timer===0).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(heal)destination=heal;}
 else if(!carried&&e&&dist(e,p)<7)destination=e;
 else if(!carried&&!p.weapon){const w=s.pickups.filter(i=>i.type in WEAPONS&&i.timer===0).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(w&&dist(p,w)<8)destination=w;}
 p.target={x:destination.x,z:destination.z};p.path=findPath(p,p.target);
 if(e){if(dist(p,e)<1.8)skill(s,p,'attack',e,e.id);if(dist(p,e)<6&&p.mana>=70)skill(s,p,'stun',e,e.id);if(lineClear(p,e)&&dist(p,e)<10)skill(s,p,'dagger',e,e.id);if(p.weapon&&lineClear(p,e))fire(s,p,e);if(p.hp<50)skill(s,p,'shield',p);}
 if(carried&&dist(p,BASES[p.team])>5)skill(s,p,'blink',BASES[p.team]);
}
export function step(s:State,dt=C.tick){
 if(s.winner!==null)return;s.time+=dt;
 for(const p of s.players){
 if(p.dead>0){p.dead=Math.max(0,p.dead-dt);if(p.dead===0){const fresh=makePlayer(p.id,p.name,p.slot,p.bot);Object.assign(p,fresh,{kills:p.kills,deaths:p.deaths});event(s,'respawn',p);}continue;}
 for(const k of ['shield','stun','boots','invisible','fireCd'] as const)p[k]=Math.max(0,p[k]-dt);
 for(const k of Object.keys(p.cd) as Skill[])p.cd[k]=Math.max(0,p.cd[k]-dt);
 p.mana=Math.min(100,p.mana+C.manaRegen*dt);if(p.stun>0)continue;
 if(p.bot){p.think-=dt;if(p.think<=0){p.think=.35;bot(s,p);}}
 if(p.enemy){const e=s.players.find(e=>e.id===p.enemy&&!e.dead&&visible(e,p));if(!e){p.enemy=null;p.path=[];}else if(dist(p,e)<=1.65){p.path=[];skill(s,p,'attack',e,e.id);}else {p.think-=dt;if(p.think<=0){p.think=.3;p.path=findPath(p,e);}}}
 const dest=p.path[0];if(dest){const d=dist(p,dest);const move=Math.min(d,C.speed*(p.boots>0?2:1)*dt);if(d>.01){p.facing={x:(dest.x-p.x)/d,z:(dest.z-p.z)/d};const nx=p.x+p.facing.x*move,nz=p.z+p.facing.z*move;if(walkable({x:nx,z:nz})){p.x=nx;p.z=nz;}else p.path=[];}if(d<.2)p.path.shift();}
 }
 for(const shot of [...s.projectiles]){
 shot.life-=dt;const steps=Math.max(1,Math.ceil(Math.hypot(shot.vx,shot.vz)*dt/.2));let hit=false;
 for(let i=0;i<steps&&!hit;i++){shot.x+=shot.vx*dt/steps;shot.z+=shot.vz*dt/steps;if(!walkable(shot,.05)){hit=true;break;}if(shot.kind!=='grenade'){const v=s.players.find(p=>p.team!==shot.team&&!p.dead&&dist(p,shot)<.65);if(v){if(!shot.radius)damage(s,v,shot.damage,shot.owner);hit=true;}}}
 if(hit||shot.life<=0){if(shot.radius){for(const p of s.players)if(p.team!==shot.team&&!p.dead&&dist(p,shot)<=shot.radius)damage(s,p,shot.damage,shot.owner);event(s,'explosion',shot);}s.projectiles=s.projectiles.filter(v=>v.id!==shot.id);}
 }
 for(const i of s.pickups){i.timer=Math.max(0,i.timer-dt);if(i.timer>0)continue;const p=s.players.find(p=>!p.dead&&dist(p,i)<1);if(!p)continue;
 if(i.type==='mana')p.mana=Math.min(100,p.mana+50);else if(i.type==='health')p.hp=Math.min(100,p.hp+100);else if(i.type==='boots')p.boots=10;else if(i.type==='armor')p.armor=4;else if(i.type==='invisible'){if(!s.flags.some(f=>f.carrier===p.id))p.invisible=8;}else{p.weapon=i.type as Weapon;p.ammo=WEAPONS[p.weapon].ammo;}
 i.timer=i.type in WEAPONS?C.weaponRespawn:C.itemRespawn;event(s,'pickup',p);
 }
 for(const f of s.flags){
 if(f.carrier){const p=s.players.find(p=>p.id===f.carrier)!;f.x=p.x;f.z=p.z;p.invisible=0;const home=s.flags[p.team];if(dist(p,BASES[p.team])<1.8&&!home.carrier&&!home.dropped){s.scores[p.team]++;resetFlag(s,f.team);event(s,'capture',p,`${p.name} capturou a bandeira!`);if(s.scores[p.team]>=C.win){s.winner=p.team;event(s,'victory',p);return;}}}
 else{if(f.dropped){f.timer-=dt;if(f.timer<=0){resetFlag(s,f.team);continue;}}for(const p of s.players){if(p.dead||dist(p,f)>1.2)continue;if(p.team===f.team){if(f.dropped){resetFlag(s,f.team);event(s,'return',p);}continue;}f.carrier=p.id;f.dropped=false;p.invisible=0;event(s,'flag',p,`${p.name} pegou a bandeira`);break;}}
 }
}
