import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createNgrokCredentials} from '../src/server/ngrok-credentials';

test('server creates one ngrok token and reuses it across requests and restarts',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'rift-ngrok-'));let calls=0;
 try{
  const cachePath=path.join(directory,'auth.json');
  const fetcher=(async(url:unknown,init:RequestInit)=>{calls++;assert.equal(url,'https://api.ngrok.com/credentials');assert.equal((init.headers as Record<string,string>).Authorization,'Bearer admin-api-key');return new Response(JSON.stringify({token:'generated-private-token'}),{status:201});}) as typeof fetch;
  const options={env:{NGROK_API_KEY:'admin-api-key'},configPaths:[],cachePath,fetcher};
  const credentials=createNgrokCredentials(options);assert.equal(await credentials.configured(),true);assert.equal(calls,0);
  const tokens=await Promise.all([credentials.token(),credentials.token()]);assert.deepEqual(tokens,['generated-private-token','generated-private-token']);assert.equal(calls,1);
  assert.equal(await createNgrokCredentials({...options,env:{}}).token(),'generated-private-token');assert.equal(calls,1);
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('server discovers existing ngrok configuration and prioritizes environment credentials',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'rift-ngrok-'));
 try{
  const configPath=path.join(directory,'ngrok.yml'),cachePath=path.join(directory,'auth.json');
  const options={env:{},configPaths:[configPath],cachePath};
  const credentials=createNgrokCredentials(options);assert.equal(await credentials.configured(),false);assert.equal(await credentials.token(),undefined);
  await writeFile(configPath,'version: 3\nagent:\n  authtoken: existing-v3-token\n');assert.equal(await credentials.token(),'existing-v3-token');
  await writeFile(configPath,'version: 2\nauthtoken: existing-v2-token\n');assert.equal(await credentials.token(),'existing-v2-token');
  assert.equal(await createNgrokCredentials({...options,env:{NGROK_AUTHTOKEN:'env-token'}}).token(),'env-token');
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('failed provisioning does not save an invalid token and can be retried',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'rift-ngrok-'));let calls=0;
 try{
  const options={env:{NGROK_API_KEY:'admin-api-key'},configPaths:[],cachePath:path.join(directory,'auth.json'),fetcher:(async()=>{calls++;return new Response('{}',{status:calls===1?401:201});}) as typeof fetch};
  const credentials=createNgrokCredentials(options);await assert.rejects(credentials.token());await assert.rejects(credentials.token());assert.equal(calls,2);
  assert.equal(await createNgrokCredentials({...options,env:{}}).configured(),false);
 }finally{await rm(directory,{recursive:true,force:true});}
});
