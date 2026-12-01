import {SKILLS,type Vec} from './config';
import type {Command} from './types';

function isPoint(value:unknown):value is Vec{
 if(!value||typeof value!=='object')return false;
 const point=value as Vec;
 return Number.isFinite(point.x)&&Number.isFinite(point.z)&&Math.abs(point.x)<=100&&Math.abs(point.z)<=100;
}
export function isCommand(value:unknown):value is Command{
 if(!value||typeof value!=='object')return false;
 const command=value as Record<string,unknown>;
 switch(command.type){
  case 'stop':return true;
  case 'target':return typeof command.id==='string'&&command.id.length<=100;
  case 'move':case 'fire':return isPoint(command.point);
  case 'skill':return typeof command.skill==='string'&&Object.hasOwn(SKILLS,command.skill)&&isPoint(command.point)&&(command.target===undefined||typeof command.target==='string'&&command.target.length<=100);
  default:return false;
 }
}
export function roomCode(value:unknown):string|undefined{
 if(typeof value!=='string')return undefined;
 const code=value.trim().toUpperCase();return /^[A-Z0-9]{6}$/.test(code)?code:undefined;
}
