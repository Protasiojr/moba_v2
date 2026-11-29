export type Vec = {x:number; z:number};
export const C = { width:48, height:32, speed:4, respawn:5, manaRegen:5, itemRespawn:15, weaponRespawn:20, flagReturn:15, win:5, tick:1/30 };
export const COLORS = ['#ef655b','#62b6ff','#63d69a','#f3cf65'];
export const BASES:Vec[] = [{x:-20,z:0},{x:20,z:0}];
export const OBSTACLES = [{x:-9,z:-7,w:5,h:3},{x:9,z:7,w:5,h:3},{x:-9,z:7,w:3,h:5},{x:9,z:-7,w:3,h:5},{x:0,z:-11,w:7,h:2},{x:0,z:11,w:7,h:2}];
export const SKILLS = {shield:{label:'Escudo',key:'Q',mana:20,cd:7,duration:3},blink:{label:'Blink',key:'W',mana:35,cd:5,duration:0},dagger:{label:'Adaga',key:'E',mana:50,cd:7,duration:0},stun:{label:'Stun',key:'R',mana:50,cd:7,duration:3},attack:{label:'Ataque',key:'A',mana:0,cd:1,duration:0}};
export type Skill = keyof typeof SKILLS;
export const WEAPONS = {bazooka:{label:'Bazuca',damage:50,range:14,cd:1.5,ammo:6,radius:2},grenade:{label:'Lança-granadas',damage:40,range:10,cd:1.2,ammo:8,radius:2.5},flame:{label:'Lança-chamas',damage:6,range:4,cd:.25,ammo:32,radius:0},shotgun:{label:'Escopeta',damage:8,range:6,cd:.8,ammo:10,radius:0}};
export type Weapon = keyof typeof WEAPONS;
export type Item = 'boots'|'mana'|'health'|'invisible'|'armor'|Weapon;
export const ITEMS:Record<Item,{label:string;icon:string;color:string}> = {boots:{label:'Botas',icon:'lightning-charge',color:'#ebc26c'},mana:{label:'Mana',icon:'droplet-fill',color:'#76aaff'},health:{label:'Vida',icon:'heart-fill',color:'#e87987'},invisible:{label:'Invisibilidade',icon:'eye-slash',color:'#c29bff'},armor:{label:'Colete',icon:'shield-fill',color:'#94d9dc'},bazooka:{label:'Bazuca',icon:'rocket-takeoff',color:'#f6a568'},grenade:{label:'Lança-granadas',icon:'record-circle',color:'#c2d96a'},flame:{label:'Lança-chamas',icon:'fire',color:'#ff7963'},shotgun:{label:'Escopeta',icon:'crosshair',color:'#e0cbaa'}};
export const dist=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.z-b.z);
export const teamOf=(slot:number)=>slot%2;
export function walkable(v:Vec,r=.5){return Math.abs(v.x)<=23-r&&Math.abs(v.z)<=15-r&&!OBSTACLES.some(o=>Math.abs(v.x-o.x)<o.w/2+r&&Math.abs(v.z-o.z)<o.h/2+r)}
