import './online.css';

interface OnlineStatus {url:string|null;busy:boolean;connected:boolean;configured:boolean;}
export function initOnlinePanel(){
 if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return;
 const panel=document.createElement('section');panel.className='online-panel';
 panel.innerHTML=`<div class="eyebrow">JOGAR ONLINE</div><p id="onlineStatus" role="status">Consultando servidor online…</p><div id="onlineCredentials"><label for="ngrokToken">Authtoken ngrok</label><input id="ngrokToken" type="password" class="form-control" autocomplete="off" placeholder="Token da sua conta ngrok"><a href="https://dashboard.ngrok.com/get-started/your-authtoken" target="_blank" rel="noopener noreferrer">Obter meu authtoken</a></div><div class="online-actions"><button type="button" id="startOnline" class="btn secondary">Criar servidor online</button><button type="button" id="stopOnline" class="text-btn hidden">Encerrar acesso online</button></div><div id="onlineInvite" class="hidden"><a id="onlineUrl" target="_blank" rel="noopener noreferrer"></a><button type="button" id="copyOnline" class="text-btn">Copiar link</button><small>Compartilhe o link e o código da sala com os jogadores.</small></div><p id="onlineError" role="alert"></p>`;
 document.querySelector('.intro')!.append(panel);
 const find=<T extends HTMLElement>(id:string)=>panel.querySelector<T>('#'+id)!;
 const start=find<HTMLButtonElement>('startOnline'),stop=find<HTMLButtonElement>('stopOnline'),token=find<HTMLInputElement>('ngrokToken');
 let current:OnlineStatus|undefined,pending=false;
 function render(status:OnlineStatus){current=status;
  find('onlineStatus').textContent=status.url?(status.connected?'Servidor disponível na internet.':'Reconectando ao ngrok…'):'Disponibilize este jogo na internet para convidar jogadores.';
  start.classList.toggle('hidden',!!status.url);stop.classList.toggle('hidden',!status.url);
  find('onlineCredentials').classList.toggle('hidden',!!status.url||status.configured);
  find('onlineInvite').classList.toggle('hidden',!status.url);
  const link=find<HTMLAnchorElement>('onlineUrl');link.textContent=status.url??'';if(status.url)link.href=status.url;else link.removeAttribute('href');
  start.disabled=stop.disabled=pending||status.busy;
 }
 async function request(method='GET'){
  const response=await fetch('/api/online',{method,credentials:'same-origin',cache:'no-store',...(method==='POST'?{headers:{'Content-Type':'application/json'},body:JSON.stringify(token.value.trim()?{token:token.value.trim()}:{})}:{})});
  const data=await response.json();if(!response.ok)throw new Error(data.error??'Falha ao consultar o servidor online.');return data as OnlineStatus;
 }
 async function change(method:string){pending=true;start.disabled=stop.disabled=true;find('onlineError').textContent='';find('onlineStatus').textContent=method==='POST'?'Criando endereço público…':'Encerrando acesso online…';try{render(await request(method));}catch(error){find('onlineError').textContent=error instanceof Error?error.message:'Falha no servidor online.';}finally{token.value='';pending=false;if(current)render(current);else start.disabled=stop.disabled=false;}}
 start.onclick=()=>void change('POST');stop.onclick=()=>void change('DELETE');
 find('copyOnline').onclick=async()=>{if(!current?.url)return;try{await navigator.clipboard.writeText(current.url);find('copyOnline').textContent='Link copiado';}catch{find('onlineError').textContent='Selecione e copie o endereço exibido acima.';}};
 async function refresh(){if(pending||document.hidden)return;try{render(await request());}catch(error){find('onlineError').textContent=error instanceof Error?error.message:'Servidor indisponível.';}}
 void refresh();setInterval(()=>void refresh(),10000);
}
