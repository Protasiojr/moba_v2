import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createServer,request} from 'node:http';
import type {AddressInfo} from 'node:net';
import ngrok from '@ngrok/ngrok';
import {createOnlineRouter} from '../src/server/online';

test('ngrok management rejects public traffic and handles tunnel lifecycle without sharing credentials',async()=>{
 let starts=0,stops=0;
 const forward=(async(config:{addr:string;authtoken:string})=>{starts++;assert.equal(config.addr,'127.0.0.1:7755');assert.equal(config.authtoken,'test-private-token');return {url:()=> 'https://test.ngrok-free.app',close:async()=>{stops++;}};}) as unknown as typeof ngrok.forward;
 const app=express();app.use('/api/online',createOnlineRouter(7755,forward));const server=createServer(app);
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
  const start=()=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:`http://127.0.0.1:${port}`},body:JSON.stringify({token:'test-private-token'})});
  const response=await start();assert.equal(response.status,200);const data=await response.json();assert.equal(data.url,'https://test.ngrok-free.app');assert(!JSON.stringify(data).includes('test-private-token'));
  await start();assert.equal(starts,1);
  assert.equal((await (await fetch(url,{method:'DELETE'})).json()).url,null);assert.equal(stops,1);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
