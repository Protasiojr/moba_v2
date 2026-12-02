import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {io,type Socket} from 'socket.io-client';
const once=(s:Socket,event:string,predicate:(v:any)=>boolean=()=>true)=>new Promise<any>((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,cb);reject(new Error(`Timeout: ${event}`));},7000);const cb=(v:any)=>{if(predicate(v)){clearTimeout(timer);s.off(event,cb);resolve(v);}};s.on(event,cb);});
test('four clients share a room, validate commands and replace disconnected humans',async()=>{
 const server=spawn(process.execPath,['--import','tsx','src/server/index.ts'],{env:{...process.env,PORT:'3099'},stdio:['ignore','pipe','pipe']});const sockets:Socket[]=[];
 try{await new Promise<void>((resolve,reject)=>{server.stdout.once('data',()=>resolve());server.once('error',reject);server.once('exit',c=>reject(new Error(`Server exit ${c}`)));});
 for(let i=0;i<4;i++){const s=io('http://localhost:3099',{autoConnect:false,transports:['websocket']});sockets.push(s);const ready=once(s,'connect');s.connect();await ready;}
 const host=sockets[0];let pending=once(host,'room');host.emit('create',{name:'Teste',mode:2,map:'space',avatar:'robot-green'});let room=await pending;assert.equal(room.map,'space');assert.equal(room.players[0].avatar,'robot-green');
 assert.match(room.code,/^[A-Z0-9]{6}$/);
 pending=once(host,'room');host.emit('join',{code:room.code});room=await pending;assert.equal(room.players.length,1);assert.equal(room.host,host.id);
 pending=once(host,'notice');host.emit('join',{code:{toString:null}});assert.match(await pending,/inválido/);
 for(let i=1;i<4;i++){pending=once(sockets[i],'room',r=>r.players.length===i+1);sockets[i].emit('join',{name:'Player '+i,code:room.code,avatar:i===1?'animal-fox':'__proto__'});room=await pending;assert.equal(room.players[i].avatar,i===1?'animal-fox':'animal-dog');sockets[i].emit('ready');}
 await new Promise(r=>setTimeout(r,100));pending=once(host,'room',r=>r.started);host.emit('start');await pending;
 let state=await once(host,'state');assert.equal(state.map,'space');assert.equal(state.players.length,4);assert.equal(state.players[0].avatar,'robot-green');assert.equal(state.players[1].avatar,'animal-fox');
 assert.equal(state.playerStats.length,4);assert(state.playerStats.every((p:any)=>typeof p.kills==='number'&&!Object.hasOwn(p,'x')));
 host.emit('command',{type:'skill',skill:{toString:null},point:{x:0,z:0}});
 host.emit('command',{type:'skill',skill:'__proto__',point:{x:0,z:0}});host.emit('command',{type:'move',point:{x:null,z:0}});host.emit('command',{type:'move',point:{x:-17,z:0}});state=await once(host,'state',s=>s.players[0].x>-19.8);assert(state.players[0].x>-20);
 pending=once(host,'room',r=>r.players.some((p:any)=>p.bot));sockets[1].disconnect();room=await pending;assert.equal(room.players.filter((p:any)=>p.bot).length,1);
 }finally{for(const s of sockets)s.disconnect();server.kill();}
});
