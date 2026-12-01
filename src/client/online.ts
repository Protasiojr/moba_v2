import './online.css';

interface OnlineStatus {url:string|null;busy:boolean;connected:boolean;configured:boolean;}
export function initOnlinePanel(){
 const panel=document.createElement('section');panel.className='modal-layer hidden';panel.id='onlineModal';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','onlineTitle');
 panel.innerHTML=`<div class="online-panel"><button type="button" id="closeOnline" class="icon-btn close" aria-label="Fechar servidor online">×</button><h2 id="onlineTitle">Servidor online</h2><div class="eyebrow">JOGAR COM AMIGOS</div><p id="onlineStatus" role="status">Consultando servidor online…</p><div class="online-actions"><button type="button" id="startOnline" class="btn secondary" disabled>Criar servidor online</button><button type="button" id="stopOnline" class="text-btn hidden">Encerrar acesso online</button></div><div id="onlineInvite" class="hidden"><a id="onlineUrl" target="_blank" rel="noopener noreferrer"></a><button type="button" id="copyOnline" class="text-btn">Copiar link</button><small>Compartilhe o link e o código da sala com os jogadores.</small></div><p id="onlineError" role="alert"></p></div>`;
 document.querySelector('#app')!.append(panel);
 const launcher=document.createElement('button');launcher.id='openOnline';launcher.type='button';launcher.className='btn secondary online-launcher';launcher.textContent='Criar servidor online';document.querySelector('#setup .card-heading')!.after(launcher);
 const find=<T extends HTMLElement>(id:string)=>panel.querySelector<T>('#'+id)!;
 const start=find<HTMLButtonElement>('startOnline'),stop=find<HTMLButtonElement>('stopOnline');
 let current:OnlineStatus|undefined,pending=false,authorized=false;
 const close=()=>{panel.classList.add('hidden');launcher.focus();};
 find('closeOnline').onclick=close;panel.onclick=event=>{if(event.target===panel)close();};
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();close();}if(event.key==='Tab'){const buttons=Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]')).filter(element=>element.getClientRects().length>0);const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}});
 launcher.onclick=()=>{panel.classList.remove('hidden');find('closeOnline').focus();void refresh();};
 function render(status:OnlineStatus){current=status;
  find('onlineStatus').textContent=status.url?(status.connected?'Servidor disponível na internet.':'Reconectando ao servidor online…'):status.configured?'Clique para criar o endereço público do jogo. O acesso é configurado automaticamente.':'O responsável pelo servidor precisa ativar o acesso online uma única vez. Os jogadores não precisam configurar nada.';
  start.classList.toggle('hidden',!!status.url);stop.classList.toggle('hidden',!status.url);find('onlineInvite').classList.toggle('hidden',!status.url);
  const link=find<HTMLAnchorElement>('onlineUrl');link.textContent=status.url??'';if(status.url)link.href=status.url;else link.removeAttribute('href');
  launcher.textContent=status.url?'Gerenciar servidor online':'Criar servidor online';
  start.disabled=pending||status.busy||!authorized||!status.configured;stop.disabled=pending||status.busy||!authorized;
 }
 async function request(method='GET'){
  const response=await fetch('/api/online',{method,credentials:'same-origin',cache:'no-store'});
  const data=await response.json();
  if(response.status===403){authorized=false;find('onlineInvite').classList.add('hidden');start.disabled=stop.disabled=true;find('onlineStatus').textContent='Este controle está disponível no computador que hospeda o game. Peça ao responsável para criar o servidor online e compartilhar o link.';}
  if(!response.ok)throw new Error(response.status===403?'':data.error??'Falha ao consultar o servidor online.');authorized=true;return data as OnlineStatus;
 }
 async function change(method:string){if(pending||!authorized)return;pending=true;start.disabled=stop.disabled=true;find('onlineError').textContent='';find('onlineStatus').textContent=method==='POST'?'Preparando acesso online automaticamente…':'Encerrando acesso online…';try{render(await request(method));}catch(error){find('onlineError').textContent=error instanceof Error?error.message:'Falha no servidor online.';}finally{pending=false;if(current)render(current);else start.disabled=stop.disabled=!authorized;}}
 start.onclick=()=>void change('POST');stop.onclick=()=>void change('DELETE');
 find('copyOnline').onclick=async()=>{if(!current?.url)return;try{await navigator.clipboard.writeText(current.url);find('copyOnline').textContent='Link copiado';}catch{find('onlineError').textContent='Selecione e copie o endereço exibido acima.';}};
 async function refresh(){if(pending||document.hidden)return;try{render(await request());find('onlineError').textContent='';}catch(error){find('onlineError').textContent=error instanceof Error?error.message:'Servidor indisponível.';}}
 setInterval(()=>{if(!panel.classList.contains('hidden'))void refresh();},10000);
}
