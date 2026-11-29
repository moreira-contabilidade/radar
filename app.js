/* Radar Moreira — app opcional: instalar, ativar avisos, novidades desde a última visita */
(function(){
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
const instalado=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let promptEvt=null;
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}
const box=document.createElement('section');box.className='appbox';box.id='appbox';
box.innerHTML=`<div class="appico"><img src="app/icon-192.png" alt=""></div>
<div class="apptxt"><b>Quer receber as novidades no celular?</b><p>É opcional. Você pode continuar acessando por este link normalmente. Se preferir, instale o aplicativo da Moreira e ative os avisos para saber quando sair uma novidade ou estiver chegando um prazo.</p>
<div class="row appbtns"><button class="pri" id="appInstall">Instalar o aplicativo</button><button id="appNotif">Ativar avisos no celular</button><button class="lnk2" id="appClose">Agora não</button><small class="appdepois">Se preferir, instale depois pelo botão “Baixar o app” no topo.</small></div>
<p class="appios" id="appIos" hidden>No iPhone: toque em <b>Compartilhar</b> (o quadrado com a seta) e depois em <b>Adicionar à Tela de Início</b>. Depois abra o app pela tela inicial e toque em “Ativar avisos”.</p>
<p class="appmsg" id="appMsg"></p></div>`;
function montar(){const ref=document.getElementById('capp')||document.getElementById('areaTabs');if(!ref){setTimeout(montar,300);return}ref.parentNode.insertBefore(box,ref);box.classList.add('apptopo');atualizar()}
function atualizar(){const fechado=LS.get('radar_app_fechado')==='1';const perm=('Notification' in window)?Notification.permission:'unsupported';
  const bi=document.getElementById('appInstall'),bn=document.getElementById('appNotif');
  bi.hidden=instalado;bn.hidden=perm==='granted'||perm==='unsupported';
  if(perm==='granted'){document.getElementById('appMsg').textContent='Avisos ativados neste aparelho.'}
  if(perm==='unsupported'&&ios&&!instalado){bn.hidden=true}
  box.hidden=(fechado&&!instalado)||(instalado&&perm==='granted');}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvt=e});
window.addEventListener('appinstalled',()=>{document.getElementById('appMsg').textContent='Aplicativo instalado! Procure o ícone “Radar Moreira” na tela do celular.';document.getElementById('appInstall').hidden=true});
document.addEventListener('click',async e=>{
  if(e.target.id==='appInstall'){if(promptEvt){promptEvt.prompt();await promptEvt.userChoice;promptEvt=null}else if(ios){document.getElementById('appIos').hidden=false}else{document.getElementById('appMsg').textContent='No menu do navegador (⋮), toque em “Instalar app” ou “Adicionar à tela inicial”.'}}
  if(e.target.id==='appNotif'){if(!('Notification' in window)){document.getElementById('appIos').hidden=!ios;document.getElementById('appMsg').textContent=ios?'No iPhone, os avisos funcionam depois de instalar o app na tela de início.':'Este navegador não permite avisos.';return}
    const p=await Notification.requestPermission();
    if(p==='granted'){try{const reg=await navigator.serviceWorker.ready;if(reg.periodicSync){try{await reg.periodicSync.register('radar-novidades',{minInterval:6*60*60*1000})}catch(x){}}
      reg.active&&reg.active.postMessage('checar');reg.showNotification('Avisos da Moreira ativados',{body:'Você vai receber um aviso quando sair uma novidade para a sua empresa.',icon:'app/icon-192.png',badge:'app/badge-96.png'})}catch(x){}
      document.getElementById('appMsg').textContent='Avisos ativados neste aparelho.'}
    else document.getElementById('appMsg').textContent='Tudo bem! Você pode ativar depois, quando quiser.';atualizar()}
  if(e.target.id==='appClose'){LS.set('radar_app_fechado','1');box.hidden=true;const t=document.getElementById('appTopo');if(t){t.classList.add('pisca');setTimeout(()=>t.classList.remove('pisca'),2500)}}
});
/* novidades desde a última visita */
Promise.all([fetch('data.json?v='+Date.now(),{cache:'no-store'}).then(r=>r.json()),(async()=>{try{const cfg=await fetch('vis-config.json?v='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));const vj=cfg.script?await fetch(cfg.script+'?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({})):{};return vj}catch(e){return {}}})()]).then(([d,vj])=>{const vis=(vj&&vj.itens)||{};const ids=(d.atualizacoes||[]).filter(a=>{const x=vis[a.id];return x&&typeof x.cliente==='boolean'?x.cliente:a.cliente!==false}).map(x=>x.id);const old=LS.get('radar_vistos');
  if(old){const v=JSON.parse(old);const n=ids.filter(i=>!v.includes(i)).length;if(n){const c=document.createElement('div');c.className='novas';c.innerHTML=`<b>${n} ${n>1?'novidades':'novidade'}</b> desde a sua última visita`;const h=document.querySelector('.hero .wrap');h&&h.insertBefore(c,document.getElementById('status'))}}
  LS.set('radar_vistos',JSON.stringify(ids));if(navigator.clearAppBadge)navigator.clearAppBadge().catch(()=>{})}).catch(()=>{});
montar();
(function(){if(instalado)return;function por(){const tb=document.querySelector('.hero .topbar');if(!tb){setTimeout(por,300);return}if(document.getElementById('appTopo'))return;
  const b=document.createElement('button');b.type='button';b.id='appTopo';b.className='apptopobtn';b.innerHTML='<span aria-hidden="true">📲</span> Baixar o app';
  b.addEventListener('click',()=>{LS.set('radar_app_fechado','0');atualizar();abrirFolha()});
  tb.appendChild(b)}por()})();

window.radarApp={instalado:instalado,abrir:()=>abrirFolha()};
/* Janela "Baixe o aplicativo" ao abrir o link no navegador */
function abrirFolha(){if(instalado||document.getElementById('folhaApp'))return;
  const o=document.createElement('div');o.id='folhaApp';o.className='folha';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','folhaTit');
  o.innerHTML=`<div class="folhabox"><img src="app/icon-192.png" alt="" class="folhaico"><h2 id="folhaTit">Baixe o aplicativo da Moreira</h2>
  <p>Tenha as novidades e os prazos da sua empresa na tela do celular, como um aplicativo. É gratuito e ocupa pouco espaço.</p>
  <button class="folhabtn" id="folhaBaixar">Baixar o aplicativo</button>
  <div class="folhaios" id="folhaIos" hidden><b>No iPhone são 2 toques:</b><ol><li>Toque em <b>Compartilhar</b> <span class="ishare" aria-hidden="true">⬆︎</span> na barra do Safari.</li><li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li></ol><small>Se estiver no Chrome do iPhone, abra este link no Safari.</small></div>
  <div class="folhaios" id="folhaOutro" hidden><b>Para instalar:</b> no menu do navegador <b>(⋮)</b>, toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</div>
  <p class="folhaok" id="folhaOk" hidden>Pronto! Procure o ícone <b>Radar Moreira</b> na tela do celular.</p>
  <button class="folhanao" id="folhaNao">Continuar no navegador</button></div>`;
  document.body.appendChild(o);document.documentElement.classList.add('semrolar');setTimeout(()=>document.getElementById('folhaBaixar').focus(),50);
  const fechar=()=>{o.remove();document.documentElement.classList.remove('semrolar')};
  o.addEventListener('click',async e=>{if(e.target===o||e.target.id==='folhaNao'){LS.set('radar_folha_em',String(Date.now()));fechar();return}
    if(e.target.id==='folhaBaixar'){if(promptEvt){promptEvt.prompt();const r=await promptEvt.userChoice;promptEvt=null;if(r&&r.outcome==='accepted'){document.getElementById('folhaOk').hidden=false;e.target.hidden=true;setTimeout(fechar,2500)}}
      else if(ios){document.getElementById('folhaIos').hidden=false;e.target.hidden=true}else{document.getElementById('folhaOutro').hidden=false;e.target.hidden=true}}});
  document.addEventListener('keydown',function k(ev){if(ev.key==='Escape'&&document.getElementById('folhaApp')){LS.set('radar_folha_em',String(Date.now()));fechar();document.removeEventListener('keydown',k)}});}
(function(){if(instalado||!window.MODO_CLIENTE)return;const ult=+(LS.get('radar_folha_em')||0);if(Date.now()-ult<2*24*3600*1000)return;
  setTimeout(()=>{if(document.visibilityState==='visible')abrirFolha();else document.addEventListener('visibilitychange',function v(){if(document.visibilityState==='visible'){abrirFolha();document.removeEventListener('visibilitychange',v)}})},1200)})();
})();
