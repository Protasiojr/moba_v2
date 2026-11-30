export type Vec = {x:number; z:number};
export const MAPS = ['factory','space'] as const;
export type MapId = typeof MAPS[number];
export type ObstacleAsset = 'box-wide'|'box-large'|'cog-a'|'conveyor-long';
export interface MapObstacle extends Vec {w:number;h:number;asset?:ObstacleAsset;modelHeight?:number;}
export const MAP_INFO:Record<MapId,{name:string;description:string;preview:string}> = {
 factory:{name:'Complexo industrial',description:'Esteiras, engrenagens, depósitos e rotas entre máquinas.',preview:'/assets/maps/factory/box-large.png'},
 space:{name:'Estação orbital',description:'Módulos espaciais, corredores e portas.',preview:'/assets/maps/space/room-large.png'}
};
export const C = { width:72, height:48, speed:4, gameSpeed:1.25, respawn:5, manaRegen:5, itemRespawn:15, weaponRespawn:20, flagReturn:15, win:5, tick:1/30 };
export const EFFECTS={armorHits:4,bootsDuration:10,invisibleDuration:8};
export const COLORS = ['#ef655b','#62b6ff','#63d69a','#f3cf65'];
export const BASES:Vec[] = [{x:-30,z:0},{x:30,z:0}];
export const PLAYER_RADIUS=.5,PLAYER_SEPARATION=PLAYER_RADIUS*2;
export const OBSTACLES:MapObstacle[] = [{x:-9,z:-7,w:5,h:3},{x:9,z:7,w:5,h:3},{x:-9,z:7,w:3,h:5},{x:9,z:-7,w:3,h:5},{x:0,z:-11,w:7,h:2},{x:0,z:11,w:7,h:2}];
const EXTRA_OBSTACLES:MapObstacle[] = [-1,1].flatMap(x=>[-1,1].flatMap(z=>[
 {x:x*22,z:z*9,w:4,h:5},{x:x*24,z:z*18,w:5,h:3},{x:x*8,z:z*19,w:5,h:2}
]));
const FACTORY_ADDITIONAL:MapObstacle[] = [
 // Four gear stations occupy matched pockets on each side of the map.
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({x:x*15,z:z*14,w:3.5,h:3.5,asset:'cog-a' as const,modelHeight:1.25}))),
 // Low conveyor runs add cover along the upper and lower service routes.
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({x:x*4,z:z*16,w:5,h:1.8,asset:'conveyor-long' as const,modelHeight:.8}))),
 // Storage stacks frame the outside approaches while leaving both bases open.
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({x:x*28,z:z*12,w:3.5,h:4,asset:'box-large' as const,modelHeight:2})))
];
const factoryCore:MapObstacle[] = [
 {x:-9,z:-7,w:5,h:3,asset:'box-large',modelHeight:1.9},{x:9,z:7,w:5,h:3,asset:'box-large',modelHeight:1.9},
 {x:-9,z:7,w:3,h:5,asset:'box-wide',modelHeight:1.7},{x:9,z:-7,w:3,h:5,asset:'box-wide',modelHeight:1.7},
 {x:0,z:-11,w:7,h:2,asset:'conveyor-long',modelHeight:.85},{x:0,z:11,w:7,h:2,asset:'conveyor-long',modelHeight:.85}
];
const factoryExtras=EXTRA_OBSTACLES.map(o=>({...o,asset:(o.w===4?'box-wide':o.h===2?'conveyor-long':'box-large') as ObstacleAsset,modelHeight:o.w===4?1.65:o.h===2?.8:1.9}));
// The industrial compound adds mirrored machine bays without closing the central lane.
export const MAP_OBSTACLES:Record<MapId,MapObstacle[]> = {
 factory:[...factoryCore,...factoryExtras,...FACTORY_ADDITIONAL],
 space:[{x:-12,z:-7,w:4,h:4},{x:12,z:7,w:4,h:4},{x:-12,z:7,w:4,h:4},{x:12,z:-7,w:4,h:4},{x:-4,z:-11,w:3,h:2},{x:4,z:11,w:3,h:2},{x:-4,z:11,w:3,h:2},{x:4,z:-11,w:3,h:2},...EXTRA_OBSTACLES]
};
export const SKILLS = {shield:{label:'Escudo',key:'Q',mana:20,cd:7,duration:3},blink:{label:'Blink',key:'W',mana:35,cd:5,duration:0,range:9},dagger:{label:'Adaga',key:'E',mana:50,cd:7,duration:0},stun:{label:'Stun',key:'R',mana:50,cd:7,duration:3,range:6},attack:{label:'Ataque',key:'A',mana:0,cd:1,duration:0}};
export type Skill = keyof typeof SKILLS;
export const WEAPONS = {bazooka:{label:'Bazuca',damage:50,range:14,cd:1.5,ammo:6,radius:2},grenade:{label:'Lança-granadas',damage:40,range:6,cd:1.2,ammo:8,radius:2.5},flame:{label:'Lança-chamas',damage:6,range:9,cd:.25,ammo:32,radius:0},shotgun:{label:'Escopeta',damage:8,range:6,cd:.8,ammo:10,radius:0}};
export type Weapon = keyof typeof WEAPONS;
export type Item = 'boots'|'mana'|'health'|'invisible'|'armor'|Weapon;
export const ITEMS:Record<Item,{label:string;icon:string;color:string}> = {boots:{label:'Velocidade',icon:'lightning-charge',color:'#ed383f'},mana:{label:'Mana',icon:'circle-fill',color:'#268aff'},health:{label:'Vida',icon:'plus-lg',color:'#40ee77'},invisible:{label:'Invisibilidade',icon:'eye-slash',color:'#c29bff'},armor:{label:'Escudo',icon:'shield-fill',color:'#a5adb8'},bazooka:{label:'Bazuca',icon:'rocket-takeoff',color:'#f6a568'},grenade:{label:'Lança-granadas',icon:'record-circle',color:'#c2d96a'},flame:{label:'Lança-chamas',icon:'fire',color:'#ff7963'},shotgun:{label:'Escopeta',icon:'crosshair',color:'#e0cbaa'}};
export const dist=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.z-b.z);
export const teamOf=(slot:number)=>slot%2;
export function walkable(v:Vec,r=PLAYER_RADIUS,map:MapId='factory'){return Math.abs(v.x)<=C.width/2-1-r&&Math.abs(v.z)<=C.height/2-1-r&&!MAP_OBSTACLES[map].some(o=>Math.abs(v.x-o.x)<o.w/2+r&&Math.abs(v.z-o.z)<o.h/2+r)}
// Shared by the targeting preview and the authoritative server.
export function blinkDestination(start:Vec,point:Vec,map:MapId,blocked:Vec[]=[]):Vec|null{
 if(!Number.isFinite(point.x)||!Number.isFinite(point.z))return null;
 const distance=dist(start,point);if(distance<.1)return null;
 const length=Math.min(SKILLS.blink.range,distance),steps=Math.ceil(length/.1);let best:Vec={...start};
 for(let i=1;i<=steps;i++){
  const fraction=(length*i/steps)/distance,v={x:start.x+(point.x-start.x)*fraction,z:start.z+(point.z-start.z)*fraction};
  if(!walkable(v,PLAYER_RADIUS,map)||blocked.some(other=>dist(v,other)<PLAYER_SEPARATION))break;best=v;
 }
 return dist(start,best)>=.1?best:null;
}
