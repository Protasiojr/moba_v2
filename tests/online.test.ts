import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createServer,request} from 'node:http';
import type {AddressInfo} from 'node:net';
import ngrok from '@ngrok/ngrok';
import {networkInterfaces} from 'node:os';
import type {Request} from 'express';
import {createOnlineRouter,isLocalManager} from '../src/server/online';

test('only the hosting computer can manage ngrok via its LAN address',()=>{
 const localAddress=Object.values(networkInterfaces()).flatMap(entries=>entries??[]).find(entry=>entry.family==='IPv4'&&!entry.internal)?.address;
 if(!localAddress)return;
 const req={socket:{remoteAddress:`::ffff:${localAddress}`},headers:{host:`${localAddress}:7755`,origin:`http://${localAddress}:7755`}} as Request;
 assert.equal(isLocalManager(req),true);
 assert.equal(isLocalManager({...req,socket:{remoteAddress:'203.0.113.15'}} as Request),false);
 assert.equal(isLocalManager({...req,headers:{...req.headers,'x-forwarded-for':'203.0.113.15'}} as unknown as Request),false);
});

test('ngrok management rejects public traffic and handles tunnel lifecycle without sharing credentials',async()=>{
 let starts=0,stops=0;
 const forward=(async(config:{addr:string;authtoken:string})=>{starts++;assert.equal(config.addr,'127.0.0.1:7755');assert.equal(config.authtoken,'test-private-token');return {url:()=> 'https://test.ngrok-free.app',close:async()=>{stops++;}};}) as unknown as typeof ngrok.forward;
 const credentials={configured:async()=>true,token:async()=>'test-private-token'};
 const app=express();app.use('/api/online',createOnlineRouter(7755,forward,credentials));const server=createServer(app);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as AddressInfo).port,url=`http://127.0.0.1:${port}/api/online`;
 try{
  const deniedHeaders:Record<string,string>[]=[{Host:'game.ngrok-free.app'},{'X-Forwarded-For':'1.2.3.4'},{Origin:'https://foreign.example'}];
  for(const headers of deniedHeaders){
   for(const method of ['GET','DELETE','POST']){
    const status=await new Promise<number|undefined>((resolve,reject)=>{const req=request(url,{method,headers},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);req.end();});
    assert.equal(status,403,JSON.stringify({method,headers}));
   }
  }
  assert.equal(starts,0);assert.equal(stops,0);
  assert.equal((await (await fetch(url)).json()).url,null);
  const start=()=>fetch(url,{method:'POST',headers:{Origin:`http://127.0.0.1:${port}`}});
  const response=await start();assert.equal(response.status,200);const data=await response.json();assert.equal(data.url,'https://test.ngrok-free.app');assert(!JSON.stringify(data).includes('test-private-token'));
  await start();assert.equal(starts,1);
  assert.equal((await (await fetch(url,{method:'DELETE'})).json()).url,null);assert.equal(stops,1);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

test('failed tunnel creation can be retried and retired callbacks cannot alter a new tunnel',async()=>{
 let calls=0;const callbacks:Array<(status:string)=>void>=[];
 const forward=(async(config:{onStatusChange:(status:string)=>void})=>{callbacks.push(config.onStatusChange);const invalid=++calls===1;return {url:()=>invalid?null:'https://retry.ngrok-free.app',close:async()=>{if(invalid)throw new Error('Already closed');}};}) as unknown as typeof ngrok.forward;
 const app=express();app.use('/api/online',createOnlineRouter(7755,forward,{configured:async()=>true,token:async()=>'private'}));
 const server=createServer(app);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/online`;
 try{
  assert.equal((await fetch(url,{method:'POST'})).status,502);
  let status=await(await fetch(url)).json();assert.equal(status.url,null);assert.equal(status.connected,false);assert.equal(status.busy,false);
  assert.equal((await fetch(url,{method:'POST'})).status,200);
  callbacks[0]('closed');status=await(await fetch(url)).json();assert.equal(status.connected,true);
  await fetch(url,{method:'DELETE'});await fetch(url,{method:'POST'});
  callbacks[1]('closed');status=await(await fetch(url)).json();assert.equal(status.connected,true);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
