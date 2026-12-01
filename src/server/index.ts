import {resolveAvatar,avatarIds} from '../shared/avatars';
import 'dotenv/config';
import {createOnlineRouter} from './online';
import express from 'express';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import path from 'node:path';
import {randomInt} from 'node:crypto';
import {isCommand,roomCode} from '../shared/commands';
import {createGame,makePlayer,step,command,visible} from './game';
import {MAPS,type MapId} from '../shared/config';
import type {RoomView,State} from '../shared/types';
const app=express(),http=createServer(app),io=new Server(http,{maxHttpBufferSize:8192});
interface Room {view:RoomView;state?:State;}
const rooms=new Map<string,Room>();
app.use('/api/online',createOnlineRouter(Number(process.env.NGROK_FORWARD_PORT)||Number(process.env.PORT)||7755));
app.get('/health',(_,res)=>res.json({ok:true}));app.use(express.static(path.resolve('dist/client')));
const broadcast=(r:Room)=>io.to(r.view.code).emit('room',r.view);
io.on('connection',socket=>{
 let room:Room|undefined;let rate=0;let windowStart=Date.now();
 const fail=(m:string)=>socket.emit('notice',m);
 const leave=()=>{if(!room)return;const r=room;socket.leave(r.view.code);if(r.state){const p=r.state.players.find(p=>p.id===socket.id);if(p)p.bot=true;const v=r.view.players.find(p=>p.id===socket.id);if(v){v.bot=true;}}else r.view.players=r.view.players.filter(p=>p.id!==socket.id);const humans=r.view.players.filter(p=>!p.bot);if(!humans.length)rooms.delete(r.view.code);else{if(r.view.host===socket.id)r.view.host=humans[0].id;broadcast(r);}room=undefined;};
 socket.on('create',(data)=>{if(rooms.size>=100)return fail('Limite de salas atingido.');leave();let code:string;do{code=randomInt(36**6).toString(36).padStart(6,'0').toUpperCase();}while(rooms.has(code));const map:MapId=MAPS.includes(data?.map)?data.map:'factory';room={view:{code,host:socket.id,mode:data?.mode===1?1:2,map,started:false,players:[{id:socket.id,name:clean(data?.name),avatar:resolveAvatar(data?.avatar),slot:0,bot:false,ready:true}]}};rooms.set(code,room);socket.join(code);broadcast(room);});
 socket.on('join',(data)=>{const code=roomCode(data?.code);if(!code)return fail('Código de sala inválido.');const r=rooms.get(code);if(r&&r===room){broadcast(r);return;}if(!r||r.view.started)return fail('Sala indisponível ou já iniciada.');if(r.view.players.length>=r.view.mode*2)return fail('Sala cheia.');leave();room=r;const slot=[0,1,2,3].find(n=>!r.view.players.some(p=>p.slot===n))!;r.view.players.push({id:socket.id,name:clean(data?.name),avatar:resolveAvatar(data?.avatar),slot,bot:false,ready:false});socket.join(r.view.code);broadcast(r);});
 socket.on('slot',(slot)=>{if(!room||room.view.started||!Number.isInteger(slot)||slot<0||slot>=room.view.mode*2||room.view.players.some(p=>p.slot===slot))return;room.view.players.find(p=>p.id===socket.id)!.slot=slot;broadcast(room);});
 socket.on('bot',(slot)=>{if(!room||room.view.started||room.view.host!==socket.id||!Number.isInteger(slot)||slot<0||slot>=room.view.mode*2)return;const p=room.view.players.find(p=>p.slot===slot);if(p?.bot)room.view.players=room.view.players.filter(v=>v!==p);else if(!p)room.view.players.push({id:`bot-${slot}`,slot,avatar:avatarIds[slot],name:['Brasa','Atlas','Sylva','Volt'][slot],bot:true,ready:true});broadcast(room);});
 socket.on('ready',()=>{const p=room?.view.players.find(p=>p.id===socket.id);if(p&&!room!.view.started){p.ready=!p.ready;broadcast(room!);}});
 socket.on('start',()=>{if(!room||room.view.host!==socket.id||room.view.started)return;if(room.view.players.length!==room.view.mode*2||room.view.players.some(p=>!p.ready))return fail('Preencha todas as vagas e aguarde todos ficarem prontos.');room.state=createGame(room.view.players.map(p=>makePlayer(p.id,p.name,p.slot,p.bot,p.avatar)),room.view.map);room.view.started=true;broadcast(room);});
 socket.on('rematch',()=>{if(!room||room.view.host!==socket.id||room.state?.winner==null)return;room.state=undefined;room.view.started=false;broadcast(room);});
 socket.on('command',(c:unknown)=>{if(Date.now()-windowStart>1000){rate=0;windowStart=Date.now();}if(++rate>90||!room?.state||!isCommand(c))return;const p=room.state.players.find(p=>p.id===socket.id);if(p&&!p.bot)command(room.state,p,c);});
 socket.on('leave',leave);socket.on('disconnect',leave);
});
function clean(v:unknown){return (typeof v==='string'?v:'Guardião').trim().slice(0,18)||'Guardião';}
let tick=0;setInterval(()=>{for(const r of rooms.values()){if(!r.state)continue;step(r.state);if(tick%2===0)for(const entry of r.view.players.filter(p=>!p.bot)){const p=r.state.players.find(p=>p.id===entry.id)!;io.to(entry.id).emit('state',{...r.state,playerStats:r.state.players.map(({id,kills,deaths})=>({id,kills,deaths})),players:r.state.players.filter(v=>visible(v,p)).map(({path,target,enemy,...v})=>({...v,path:[],target:null,enemy:null})),events:r.state.events.filter(e=>{const hidden=r.state!.players.some(v=>!visible(v,p)&&Math.hypot(v.x-e.x,v.z-e.z)<.1);return !hidden;})});}}tick++;},1000/30);
const port=Number(process.env.PORT)||7755;http.listen(port,'0.0.0.0',()=>console.log(`RIFT server: http://localhost:${port}`));
