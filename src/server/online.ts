import express, {type Request} from 'express';
import ngrok from '@ngrok/ngrok';
import {networkInterfaces} from 'node:os';
import {createNgrokCredentials,type NgrokCredentials} from './ngrok-credentials';

// Public visitors must never be able to manage the tunnel or submit credentials.
export function isLocalManager(req:Request){
 const normalize=(address:string)=>address.replace(/^::ffff:/,'').replace(/^\[|\]$/g,'');
 const localAddresses=['127.0.0.1','::1',...Object.values(networkInterfaces()).flatMap(entries=>(entries??[]).map(entry=>entry.address))];
 if(!localAddresses.includes(normalize(req.socket.remoteAddress??'')))return false;
 if(req.headers.forwarded||Object.keys(req.headers).some(key=>key.startsWith('x-forwarded-')))return false;
 const localHosts=['localhost',...localAddresses];
 try {
  const host=new URL(`http://${req.headers.host}`);
  if(!localHosts.includes(normalize(host.hostname)))return false;
  if(req.headers.origin){const origin=new URL(req.headers.origin);if(!['http:','https:'].includes(origin.protocol)||origin.host!==host.host)return false;}
  return true;
 }catch{return false;}
}

export function createOnlineRouter(port:number,forward=ngrok.forward,credentials:NgrokCredentials=createNgrokCredentials()){
 const router=express.Router();
 let listener:Awaited<ReturnType<typeof forward>>|undefined;
 let busy=false,connected=false;
 const status=async()=>({url:listener?.url()??null,busy,connected,configured:await credentials.configured()});
 router.use((req,res,next)=>{res.setHeader('Cache-Control','no-store');if(!isLocalManager(req)){res.status(403).json({error:'Abra http://localhost:7755 no computador servidor para gerenciar o acesso online.'});return;}next();});
 router.get('/',async(_req,res)=>res.json(await status()));
 router.post('/',async(_req,res)=>{
  if(busy){res.status(409).json({error:'Aguarde a operação atual do servidor online.'});return;}
  if(listener){res.json(await status());return;}
  busy=true;
  try {
   const token=await credentials.token();
   if(!token){res.status(503).json({error:'O responsável pelo servidor precisa ativar o acesso online uma única vez. Os jogadores não precisam de conta nem de token.'});return;}
   listener=await forward({addr:`127.0.0.1:${port}`,authtoken:token,...(process.env.NGROK_DOMAIN?{domain:process.env.NGROK_DOMAIN}:{}),onStatusChange:status=>{connected=status==='connected';}});
   connected=true;
   if(!listener.url()){await listener.close();listener=undefined;throw new Error('Missing URL');}
   busy=false;res.json(await status());
  }catch{res.status(502).json({error:'Não foi possível disponibilizar o servidor online. Tente novamente ou contate o responsável pelo servidor.'});}
  finally{busy=false;}
 });
 router.delete('/',async(_req,res)=>{
  if(busy){res.status(409).json({error:'Aguarde a operação atual do servidor online.'});return;}
  busy=true;
  try{await listener?.close();listener=undefined;connected=false;busy=false;res.json(await status());}
  catch{res.status(502).json({error:'Não foi possível encerrar o acesso online. Tente novamente.'});}
  finally{busy=false;}
 });
 return router;
}
