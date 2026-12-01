import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isCommand,roomCode} from '../src/shared/commands';

test('malformed command fields cannot throw or pass validation',()=>{
 const point={x:0,z:0};
 for(const value of [null,[],1,'stop',{type:'skill',skill:{toString:null},point},{type:'skill',skill:'__proto__',point},{type:'skill',skill:'shield',point,target:0},{type:'move',point:{x:null,z:0}},{type:'fire',point:{x:Infinity,z:0}}]){
  assert.doesNotThrow(()=>isCommand(value));assert.equal(isCommand(value),false);
 }
 assert.equal(isCommand({type:'skill',skill:'shield',point}),true);
 assert.equal(isCommand({type:'stop'}),true);
});
test('room codes accept only bounded strings without coercing untrusted objects',()=>{
 for(const value of [null,{},[],{toString:null},'ABC','ABCDEF1'])assert.equal(roomCode(value),undefined);
 assert.equal(roomCode(' ab12cd '),'AB12CD');
});
