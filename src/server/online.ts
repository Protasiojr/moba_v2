import express, {type Request} from 'express';
import ngrok from '@ngrok/ngrok';

// Public visitors must never be able to manage the tunnel or submit credentials.
export function isLocalManager(req:Request){
 const address=req.socket.remoteAddress;
 if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address??''))return false;
 if(req.headers.forwarded||Object.keys(req.headers).some(key=>key.startsWith('x-forwarded-')))return false;
 const localHosts=['localhost','127.0.0.1','[::1]'];
 try {
  const host=new URL(`http://${req.headers.host}`);
  if(!localHosts.includes(host.hostname))return false;
  if(req.headers.origin){const origin=new URL(req.headers.origin);if(!['http:','https:'].includes(origin.protocol)||origin.host!==host.host)return false;}
  return true;
 }catch{return false;}
}

export function createOnlineRouter(port:number,forward=ngrok.forward){
 const router=express.Router();
 let listener:Awaited<ReturnType<typeof forward>>|undefined;
 let busy=false,connected=false;
 const status=()=>({url:listener?.url()??null,busy,connected,configured:!!process.env.NGROK_AUTHTOKEN});
 router.use((req,res,next)=>{res.setHeader('Cache-Control','no-store');if(!isLocalManager(req)){res.status(403).json({error:'Abra http://localhost:7755 no computador servidor para gerenciar o acesso online.'});return;}next();});
 router.get('/',(_req,res)=>res.json(status()));
 router.post('/',express.json({limit:'4kb'}),async(req,res)=>{
  if(busy){res.status(409).json({error:'Aguarde a operação atual do servidor online.'});return;}
  if(listener){res.json(status());return;}
  const token=typeof req.body?.token==='string'?req.body.token.trim():process.env.NGROK_AUTHTOKEN;
  if(!token){res.status(400).json({error:'Informe o authtoken da sua conta ngrok para criar o servidor online.'});return;}
  busy=true;
  try {
   listener=await forward({addr:`127.0.0.1:${port}`,authtoken:token,...(process.env.NGROK_DOMAIN?{domain:process.env.NGROK_DOMAIN}:{}),onStatusChange:status=>{connected=status==='connected';}});
   connected=true;
   if(!listener.url()){await listener.close();listener=undefined;throw new Error('Missing URL');}
   busy=false;res.json(status());
  }catch{res.status(502).json({error:'Não foi possível abrir o ngrok. Confira o authtoken, a conexão e os limites da sua conta.'});}
  finally{busy=false;}
 });
 router.delete('/',async(_req,res)=>{
  if(busy){res.status(409).json({error:'Aguarde a operação atual do servidor online.'});return;}
  busy=true;
  try{await listener?.close();listener=undefined;connected=false;busy=false;res.json(status());}
  catch{res.status(502).json({error:'Não foi possível encerrar o acesso online. Tente novamente.'});}
  finally{busy=false;}
 });
 return router;
}
