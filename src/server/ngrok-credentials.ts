import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
import {parse} from 'yaml';

export interface NgrokCredentials {configured():Promise<boolean>;token():Promise<string|undefined>;}
interface Options {env?:NodeJS.ProcessEnv;configPaths?:string[];cachePath?:string;fetcher?:typeof fetch;}
const value=(input:unknown)=>typeof input==='string'&&input.trim()?input.trim():undefined;
export function createNgrokCredentials(options:Options={}):NgrokCredentials{
 const env=options.env??process.env,home=homedir();
 const configPaths=options.configPaths??[
  path.join(env.LOCALAPPDATA??path.join(home,'AppData','Local'),'ngrok','ngrok.yml'),
  path.join(env.XDG_CONFIG_HOME??path.join(home,'.config'),'ngrok','ngrok.yml'),
  path.join(home,'Library','Application Support','ngrok','ngrok.yml'),path.join(home,'.ngrok2','ngrok.yml')
 ];
 const cachePath=options.cachePath??path.resolve('.runtime/ngrok-auth.json');
 async function settings(){
  let token=value(env.NGROK_AUTHTOKEN),apiKey=value(env.NGROK_API_KEY);
  if(!token)try{token=value(JSON.parse(await readFile(cachePath,'utf8')).token);}catch{}
  for(const configPath of configPaths){
   try{const config=parse(await readFile(configPath,'utf8'));token??=value(config?.agent?.authtoken??config?.authtoken);apiKey??=value(config?.agent?.api_key??config?.api_key);}catch{}
   if(token)break;
  }
  return {token,apiKey};
 }
 let pending:Promise<string|undefined>|undefined;
 async function resolveToken(){
  const {token,apiKey}=await settings();if(token||!apiKey)return token;
  const response=await (options.fetcher??fetch)('https://api.ngrok.com/credentials',{
   method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Ngrok-Version':'2'},
   body:JSON.stringify({description:'RIFT Capture Arena - servidor online',...(env.NGROK_DOMAIN?{acl:[`bind:${env.NGROK_DOMAIN}`]}:{})}),signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw new Error('Falha ao preparar acesso online');
  const generated=value((await response.json()).token);if(!generated)throw new Error('Credencial indisponível');
  await mkdir(path.dirname(cachePath),{recursive:true,mode:0o700});
  const tempPath=cachePath+'.tmp';await writeFile(tempPath,JSON.stringify({token:generated}),{mode:0o600});await rename(tempPath,cachePath);
  return generated;
 }
 return {async configured(){const config=await settings();return !!(config.token||config.apiKey);},token(){if(!pending)pending=resolveToken().finally(()=>{pending=undefined;});return pending;}};
}
