import type {AvatarId} from './avatars';
import type {Vec,Skill,Weapon,Item,MapId} from './config';
export interface Player extends Vec {id:string;name:string;avatar:AvatarId;slot:number;team:number;bot:boolean;hp:number;mana:number;armor:number;shield:number;stun:number;boots:number;invisible:number;dead:number;cd:Record<Skill,number>;weapon:Weapon|null;ammo:number;fireCd:number;kills:number;deaths:number;target:Vec|null;enemy:string|null;facing:Vec;path:Vec[];think:number;}
export interface Flag extends Vec {team:number;carrier:string|null;dropped:boolean;timer:number;}
export interface Pickup extends Vec {id:number;type:Item;timer:number;}
export interface Projectile extends Vec {id:number;owner:string;team:number;vx:number;vz:number;life:number;damage:number;radius:number;targetId?:string;kind:'dagger'|'bazooka'|'grenade'|'grenade-fragment'|'shotgun';}
export interface GameEvent extends Vec {id:number;type:string;color?:string;message?:string;angle?:number;range?:number;halfAngle?:number;}
export interface PlayerStats {id:string;kills:number;deaths:number;}
export interface State {map:MapId;players:Player[];playerStats?:PlayerStats[];flags:Flag[];pickups:Pickup[];projectiles:Projectile[];scores:number[];time:number;winner:number|null;events:GameEvent[];}
export interface RoomView {code:string;host:string;mode:1|2;map:MapId;started:boolean;players:{id:string;name:string;avatar:AvatarId;slot:number;bot:boolean;ready:boolean}[];}
export type Command = {type:'move';point:Vec}|{type:'target';id:string}|{type:'skill';skill:Skill;point:Vec;target?:string}|{type:'fire';point:Vec}|{type:'stop'};
