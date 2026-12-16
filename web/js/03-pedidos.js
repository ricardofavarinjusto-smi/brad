/* Lista de pedidos, redespacho, retorno, cópia sem valores, avisos, formulário e leitura da foto */
/* ---------- LISTA (MASTER) ---------- */
function visiveis(){
  const loja=$('#loja').value,q=$('#q').value.trim().toLowerCase();
  return pedidos.filter(p=>(!loja||p.loja===loja)&&(!q||[p.numero,p.cliente,p.cidade,p.endereco,p.itens,p.telhas,p.vendedor,p.nota,p.telefone,p.obs].join(' ').toLowerCase().includes(q)));
}
function acoes(p){
  const b=[],s=p.status;
  if(s==='rota')b.push(`<button class="btn ok" data-st="entregue" data-id="${p.id}">${rdE(p)===1?'✓ Entregue no redespacho (1ª etapa)':rdE(p)===2?'✓ Entregue ao cliente (2ª etapa)':'✓ Entregue'}</button>`,`<button class="btn" data-st="tirar" data-id="${p.id}">Tirar da rota</button>`);
  else if(!['entregue','cancelado'].includes(s)){
    if(s!=='corte')b.push(`<button class="btn ${s==='novo'?'pri':''}" data-st="corte" data-id="${p.id}">Enviar pra corte</button>`);
    if(s!=='colagem')b.push(`<button class="btn ${s==='cortado'?'pri':''}" data-st="colagem" data-id="${p.id}">Enviar pra colagem</button>`);
    if(s==='separacao')b.push(`<button class="btn ok" data-st="separado" data-id="${p.id}">✓ Separação pronta</button>`);
    if(!['separacao','separado'].includes(s))b.push(`<button class="btn ${['colado','cortado'].includes(s)?'pri':''}" data-st="separacao" data-id="${p.id}">Enviar pra separação</button>`);
    b.push(`<button class="btn ${['separado'].includes(s)?'pri':''}" data-st="rota" data-id="${p.id}">Incluir na rota</button>`);
  }
  if(s==='entregue'&&!soProprios()&&!soLeitura())b.push(`<button class="btn retb" data-ret="${p.id}">↩ Voltou para correção</button>`);
  if(!['entregue','cancelado'].includes(s)&&!soProprios()&&!soLeitura())b.push(`<button class="btn rdb" data-rd="${p.id}">${rdE(p)===2?'↪ Editar 2ª etapa':rdE(p)===1?'↪ Editar redespacho':'↪ Redespacho'}</button>`);
  return b.join('');
}
const ETAPAS=[['novo','Logística'],['corte','Corte'],['colagem','Colagem'],['separacao','Separação'],['rota','Na rota'],['entregue','Entregue']];
const FEITO={corte:['cortado'],colagem:['colado']};
function etapasFeitas(p){
  const idx=k=>ETAPAS.findIndex(e=>e[0]===k),done=new Set(['novo']),ok=new Set();
  const PR={cortado:'corte',colado:'colagem',separado:'separacao'};
  const deTxt=t=>{if(/^Pedido (lançado|com a logística)/.test(t))return 'novo';if(t.startsWith('Retirado da rota'))return 'tirar';
    for(const st of ST)if(t.startsWith(st.n))return st.k;return null};
  const H=p.hist||[];let ini=0;H.forEach((h,i)=>{if((h.txt||'').startsWith('Voltou para correção'))ini=i+1});
  for(const h of H.slice(ini)){
    let k=deTxt(h.txt||'');if(!k||k==='cancelado')continue;
    if(k==='tirar'){done.delete('rota');done.delete('entregue');continue}
    const pronto=PR[k];if(pronto)k=pronto;
    const i=idx(k);if(i<0)continue;
    for(const [e] of ETAPAS)if(idx(e)>i){done.delete(e);ok.delete(e)}
    done.add(k);if(pronto)ok.add(k);else ok.delete(k);
  }
  done.ok=ok;return done;
}
const PR_LAB={corte:'pronto',colagem:'pronta',separacao:'pronta'};
function stepper(p){
  if(p.status==='cancelado')return '<div class="steps cancel"><span>Pedido cancelado</span></div>';
  const feitas=etapasFeitas(p),ok=feitas.ok;
  const atual={cortado:'corte',colado:'colagem',separado:'separacao'}[p.status]||p.status;
  if(['cortado','colado','separado'].includes(p.status))ok.add(atual);
  const ia=ETAPAS.findIndex(e=>e[0]===atual);
  for(const [k] of ETAPAS)if(ETAPAS.findIndex(e=>e[0]===k)>ia){feitas.delete(k);ok.delete(k)}
  // na colagem (aguardando ou colado): o corte conta como feito e pronto; separação/rota/entregue não presumem corte nem colagem
  if(atual==='colagem'){feitas.add('corte');ok.add('corte')}
  if(p.redesp){
    const E=[...ETAPAS.slice(0,4),['rota1','Na rota','1ª etapa'],['redesp','Redespacho'],['rota2','Na rota','2ª etapa'],['entregue','Entregue']];
    const e2=rdE(p)===2||p.redesp.fim;
    const at=e2?(p.status==='entregue'?'entregue':p.status==='rota'?'rota2':'redesp'):(p.status==='rota'?'rota1':atual);
    const ib=E.findIndex(e=>e[0]===at);
    return `<ol class="steps rdst" aria-label="Etapas do pedido (redespacho)">${E.map(([k,n,sub],i)=>{
      let cls;
      if(i<4){const pulou=k!==at&&!feitas.has(k)&&i<ib;cls=k===at?(ok.has(k)?'done cur':'cur'):(feitas.has(k)||i<ib&&e2)?'done':pulou?'skip':''}
      else cls=k===at?(k==='redesp'||k==='entregue'?'done cur':'cur'):i<ib?'done':'';
      const pr=i<4&&PR_LAB[k]?`<div class="br ${ok.has(k)||(e2&&i<ib)?'ok':(k===at?'wait':'')}"><b class="ln"></b><i class="sd"></i><span>${n}<strong>${ok.has(k)||(e2&&i<ib)?'✓ ':''}${PR_LAB[k]}</strong></span></div>`:'';
      return `<li class="${cls}"><i></i><span>${n}${sub?`<em class="et">${sub}</em>`:''}</span>${pr}</li>`}).join('')}</ol>`;
  }
  return `<ol class="steps" aria-label="Etapas do pedido">${ETAPAS.map(([k,n],i)=>{
    const pulou=k!==atual&&!feitas.has(k)&&i<ia;
    const cls=k===atual?(ok.has(k)||k==='entregue'?'done cur':'cur'):feitas.has(k)?'done':pulou?'skip':'';
    const pr=PR_LAB[k]?`<div class="br ${pulou?'skip':ok.has(k)?'ok':(k===atual?'wait':'')}"><b class="ln"></b><i class="sd"></i><span>${n}<strong>${ok.has(k)?'✓ ':''}${PR_LAB[k]}</strong></span></div>`:'';
    return `<li class="${cls}"><i></i><span>${n}</span>${pr}</li>`}).join('')}</ol>`;
}
// índices refeitos só quando os pedidos mudam (antes: cada cartão varria todos os pedidos — lento com muitos pedidos)
let idxCache={v:-1};
function idxPed(){if(idxCache.v===idxVer&&idxCache.base===todosPedidos)return idxCache;
  const porNota=new Map(),ativosNota=new Map(),citam=new Map();
  for(const q of todosPedidos){const nt=String(q.nota||'').trim();if(nt&&!porNota.has(nt))porNota.set(nt,q);
    const n=notaN(q.nota);if(n&&ATIVO(q)){if(!ativosNota.has(n))ativosNota.set(n,[]);ativosNota.get(n).push(q)}
    if(q.status!=='cancelado'&&q.obs)for(const m of String(q.obs).matchAll(/pedido\s*(?:n[º°o.]*\s*)?(\d+)/gi)){if(!citam.has(m[1]))citam.set(m[1],[]);const l=citam.get(m[1]);if(!l.includes(q))l.push(q)}}
  return idxCache={v:idxVer,base:todosPedidos,porNota,ativosNota,citam}}
function ligados(p){
  const out=[],nt=String(p.nota||'').trim(),base=todosPedidos,ix=idxPed();
  for(const m of String(p.obs||'').matchAll(/pedido\s*(?:n[º°o.]*\s*)?(\d{5,})/gi)){let q=ix.porNota.get(m[1]);if(q&&q.id===p.id)q=base.find(x=>x.id!==p.id&&String(x.nota||'').trim()===m[1]);if(q&&!out.some(o=>o.q===q))out.push({q,t:'Complemento do pedido'})}
  if(nt){const cand=/^\d+$/.test(nt)?(ix.citam.get(nt)||[]):base;
    for(const q of cand)if(q.id!==p.id&&q.status!=='cancelado'&&new RegExp('pedido\\s*(?:n[º°o.]*\\s*)?'+nt.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(q.obs||'')&&!out.some(o=>o.q===q))out.push({q,t:'Tem complemento'})}
  return out.length?`<div class="meta lig">${out.map(({q,t})=>`${t} <button type="button" class="linkb" data-ped="${q.id}">Nº ${esc(q.nota||'')} · #${q.numero}</button> — <span class="st" style="--c:${stOf(q.status).c}">${stOf(q.status).n}</span>`).join('<br>')}</div>`:'';
}
const c0side=(p,m)=>p.fotoId||(m&&p.valor)?`<div class="c0side">${p.fotoId?(emSetor()?fotoSetorHtml(p):`<span class="thumbw" data-z="${esc(p.fotoId)}"><img class="thumb" src="${imgOf(p.fotoId)}" alt="Foto do pedido" loading="lazy"></span>`):''}${m&&p.valor?`<b class="c0val">${money(p.valor)}</b>`:''}</div>`:'';
function card(p,modo){
  const s=stOf(p.status),wa=waOf(p.telefone),lst=modo==='lista',m=modo==='master'||lst;
  const corpo=card0(p,modo,s,wa,lst,m);
  return lst?`<article class="card cmc" style="--c:${s.c}"><div class="cmain">${corpo}</div>${cmHtml(p)}</article>`:`<article class="card" style="--c:${s.c}">${corpo}</article>`;
}
function cardSetor(p,btn){
  const s=stOf(p.status);
  return `<article class="card cset" style="--c:${s.c}">
    ${stepper(p)}
    <div class="cset-body"><div class="cset-info">
      <div class="row cset-chips"><span class="st">${s.n}</span>${p.rota?`<span class="st" style="--c:var(--amber)">Rota ${esc(p.rota)}</span>`:''}</div>
      <div class="cset-num"><small>#${p.numero} ·</small> ${p.nota?'Nº '+esc(p.nota):'#'+p.numero}</div>
      <div class="cli">${esc(p.cliente)}</div>
      <div class="meta">Entrega ${esc(fdata(p.data))||'sem data'}${p.cidade?' · '+esc(p.cidade):''}</div>
      ${seloParcial(p)}
    </div><div class="cset-copia">${p.fotoId?fotoSetorHtml(p):''}${btn?`<div class="acts"><button class="btn pri" data-fz="${p.id}">${esc(btn)}</button></div>`:''}</div></div>
  </article>`;
}
function card0(p,modo,s,wa,lst,m){
  return `
    ${stepper(p)}
    ${c0side(p,m)}
    <div class="cset-num nbig"><small>#${p.numero} ·</small> ${p.nota?'Nº '+esc(p.nota):'#'+p.numero}</div>
    <div class="cli c0cli">${esc(p.cliente)}</div>
    <div class="row"><span class="st">${s.n}</span>${p.rota?`<span class="st" style="--c:var(--amber)">Rota ${esc(p.rota)}</span>`:(m?'<span class="warn">Sem rota</span>':'')}</div>
    ${seloParcial(p)}${seloEntParcial(p)}${seloRet(p)}${seloDup(p)}${seloRedesp(p)}${ligados(p)}${entregaAntesEnvio(p)?`<div class="meta warn">⚠ Entrega (${esc(dBRc(p.data))}) anterior ao envio do pedido (${esc(dBRc(dataEnvio(p)))}) — confira a data.</div>`:''}
    <div class="meta"><span>Entrega ${esc(fdata(p.data))||'sem data'}</span> · <span>${esc(p.cidade)}</span> · <span>${esc(p.loja)}</span>${p.vendedor?` · <span>${esc(p.vendedor)}</span>`:''}</div>
    ${m&&endEntrega(p)&&!(usaGps(p)&&rdE(p)!==1)?`<div class="meta c0end">${esc(endEntrega(p))}</div>`:''}
    ${m&&usaGps(p)&&rdE(p)!==1?(coordsDe(p.localGps)?`<span class="gpsok c0gps">GPS: ${esc(coordsDe(p.localGps))}</span>`:p.localGps?'<span class="warn">Localização colada não tem coordenadas — veja como colar</span>':'<span class="warn">GPS/Mapa: cole a localização do grupo "mapas BR Ferro e Aço"</span>'):''}
    ${lst?'':`${p.confTelhas?`<div style="margin-top:6px"><span class="${p.confTelhas.ok===false?'warn':p.confTelhas.ok?'gpsok':'num'}" style="white-space:normal">${esc(p.confTelhas.texto)}</span></div>`:''}
    ${p.telhas?`<p class="itens"><b>Telhas:</b> ${esc(p.telhas)}</p>`:''}
    ${p.itens?`<p class="itens">${p.telhas?'<b>Materiais:</b> ':''}${esc(p.itens)}</p>`:''}
    ${p.obs?`<p class="itens" style="color:var(--mut)">Obs.: ${esc(p.obs)}</p>`:''}`}
    ${galeria(p.midias,'p:'+p.id)}
    <div class="acts">${m?acoes(p)+(wa?`<a class="btn" href="${CRM}" target="_blank" rel="noopener" data-tel="${esc(p.telefone||'')}">WhatsApp</a>`:'')+(endEntrega(p)||coordsDe(p.localGps)?`<a class="btn" href="${esc(mapOf(p))}" target="_blank" rel="noopener">Mapa</a>`:'')+`<button class="btn" data-mid="p:${p.id}">Foto/vídeo do pedido</button><button class="btn" data-ed="${p.id}">Editar</button>`
      :modo?`<button class="btn pri" data-fz="${p.id}">${esc(modo)}</button>`:''}</div>`;
}
function render(){
  const base=visiveis(),h=hoje();
  const ativos=base.filter(p=>!['entregue','cancelado'].includes(p.status));
  const doDia=base.filter(p=>p.data===h&&p.status!=='cancelado');
  const tabs=[['ativos','Em aberto',ativos.length],['hoje','Entrega hoje',doDia.length],...ST.map(s=>[s.k,s.n,base.filter(p=>p.status===s.k).length]),['todos','Todos',base.length]];
  $('#tabs').innerHTML=tabs.map(([k,n,c])=>`<button data-tab="${k}" aria-pressed="${k===tab}">${n}<i>${c}</i></button>`).join('');
  let ls=tab==='ativos'?ativos:tab==='hoje'?doDia:tab==='todos'?base:base.filter(p=>p.status===tab);
  ls=ls.slice().sort((a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||(b.numero-a.numero));
  $('#list').innerHTML=!ls.length?`<p class="empty">${pedidos.length?'Nenhum pedido neste filtro.':'Nenhum pedido ainda. Toque em <b>Foto do pedido</b> para lançar o primeiro.'}</p>`:ls.map(p=>card(p,'lista')).join('');
  cmObservar();
}
const ICO={
  lista:'<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 11h7M9 15h7M9 7h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  industria:'<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="7" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 8.5 20 17M8.5 15.5 20 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  colagem:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="15" width="18" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 9v6M12 9v6M17 9v6" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/></svg>',
  separacao:'<svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 8l8 4 8-4M12 12v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  entregue:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  rota:'<svg viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7" cy="18" r="2" fill="currentColor"/><circle cx="17" cy="18" r="2" fill="currentColor"/></svg>'};
ICO.ger='<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function renderSum(){
  const base=pedidos,v=document.body.dataset.v,h=hoje();
  const atual=v==='setor'?setorAtual:v==='lista'?(['separacao','entregue'].includes(tab)?tab:'lista'):v;
  const ct=(...k)=>base.filter(p=>k.includes(p.status)).length;
  const ent=base.filter(p=>p.status==='entregue'&&dataEntrega(p)===h).length;
  const t=[['lista','Pedidos na logística',ct('novo'),'lista'],
    ['industria','Pedidos no corte',ct('corte','cortado'),'industria'],
    ['colagem','Pedidos na colagem',ct('colagem','colado'),'colagem'],
    ['separacao','Pedidos na separação',ct('separacao','separado'),'lista'],
    ['rota','Pedidos na rota',ct('rota'),'rota'],
    ['entregue','Entregues hoje',ent,'lista']];
  $('#sum').dataset.n=t.length;
  $('#sum').innerHTML=t.map(([k,n,c])=>`<button class="tile" data-go="${k}" data-mod="${t.find(x=>x[0]===k)[3]}" aria-pressed="${k===atual}"><span class="ico">${ICO[k]}</span><span class="tt"><b>${c}</b><strong>${n}</strong></span></button>`).join('');
  if(document.body.dataset.v==='setor'&&PAIN[setorAtual]){$('#sum').insertAdjacentHTML('beforeend',kpisSetor(setorAtual));$('#sum').querySelectorAll('[data-ir]').forEach(b=>b.onclick=()=>{const el=b.dataset.ir==='corte'?$('#slist'):$('#sx-'+b.dataset.ir);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})})}
}
let pedAberto=null;
function abrirPedido(id){pedAberto=id;renderPedD();if(!$('#pedD').open)$('#pedD').showModal()}
function renderPedD(){const p=pedidos.find(x=>x.id===pedAberto)||todosPedidos.find(x=>x.id===pedAberto);if(!p){if($('#pedD').open)$('#pedD').close();return}$('#pedBody').innerHTML=card(p,'master')}
$('#pedD').addEventListener('close',()=>{pedAberto=null});
document.addEventListener('click',e=>{const b=e.target.closest?.('.linkb[data-ped]');if(!b)return;e.preventDefault();e.stopPropagation();abrirPedido(b.dataset.ped)},true);
$('#pedFechar').onclick=()=>$('#pedD').close();
$('#pedBody').onclick=async e=>{
  const ed=e.target.closest('[data-ed]');if(ed){$('#pedD').close();return abrir(ed.dataset.ed)}
  const b=e.target.closest('[data-st]');if(!b)return;
  const o=todosPedidos.find(x=>x.id===b.dataset.id);if(o){await mudar(o,b.dataset.st);renderPedD()}
};
function refresh(){
  if(pedAberto&&$('#pedD').open)renderPedD();
  if(mapa&&$('#mapaD').open){for(const gr of mapa.g)gr.ps=gr.ids.map(id=>pedidos.find(x=>x.id===id)||gr.ps.find(x=>x.id===id));renderMapa()}
  const v=document.body.dataset.v;if(liberado&&v!=='login')renderSum();
  if(v==='modulos')renderModulos();else if(v==='entregas')renderEntregas();else if(v==='lista')render();else if(v==='rota'){render();renderRota()}else if(v==='setor')renderSetor();else if(v==='consulta')renderConsulta();else if(v==='relatorio')renderRel();else if(v==='cadastro')renderCad();else if(v==='processos')renderProc();
}

let pedUnsub=null,ultSnap=0,pedRetry=null;
function ouvirPedidos(){
  if(!col)return;clearTimeout(pedRetry);
  try{if(typeof pedUnsub==='function')pedUnsub()}catch(e){}
  pedUnsub=col.onSnapshot(snap=>{clearTimeout(timer);ultSnap=Date.now();todosPedidos=typeof aplicarFila==='function'?aplicarFila(toRows(snap)):toRows(snap);aplicarFiltro();$('#mode').textContent='Dados compartilhados com a equipe — atualiza sozinho.';refresh();if(typeof enviarFila==='function')setTimeout(enviarFila,2000)},
    ()=>{$('#mode').textContent='Sem conexão com os pedidos — tentando de novo…';pedRetry=setTimeout(ouvirPedidos,5000)});
}
// só os campos alterados vão para o servidor: duas pessoas mexendo no mesmo pedido não apagam o que a outra fez.
// devolve null quando é preciso regravar o pedido inteiro (um campo-objeto perdeu chaves; o update mescla objetos)
const ehObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
function difPedido(a,b){const d={};
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(k==='id')continue;const va=a[k],vb=b[k];
    if(JSON.stringify(va)===JSON.stringify(vb))continue;
    d[k]=vb===undefined?null:vb}
  return d}
let manterOrdem=false;
async function salvar(p){
  if(bloqueado())return false;
  const i=todosPedidos.findIndex(x=>x.id===p.id),antes=i<0?null:todosPedidos[i];
  // pedido marcado "Colado" direto pelo status (sem o botão Confirmar colagem): registra a colagem para o relatório
  if(p.status==='colado'&&(!antes||antes.status!=='colado')&&!p.colagem?.t){const n=eu.nome||'Dono';p={...p,colagem:{t:new Date().toISOString(),por:[n],tipo:'total',usuario:String(n).toUpperCase(),manual:true}}}
  if(ATIVO(p)&&normNota(p.nota)){const outro=todosPedidos.find(x=>x.id!==p.id&&ATIVO(x)&&normNota(x.nota)===normNota(p.nota));
    if(outro&&(!antes||!ATIVO(antes)||normNota(antes.nota)!==normNota(p.nota)||(p.rota&&p.rota!==antes.rota))){toast(`Pedido nº ${p.nota} já está lançado em #${outro.numero}${outro.rota?' (rota '+outro.rota+')':''}. Um pedido só pode estar em uma rota — cancele a cópia que sobrou.`);return false}}
  // pedido que entra numa rota (nova ou outra saída/dia) vai para o fim da ordem de entrega
  if(!manterOrdem&&p.rota&&p.data&&p.status!=='cancelado'&&(!antes||antes.rota!==p.rota||antes.data!==p.data||sOf(antes)!==sOf(p))){
    const na=todosPedidos.filter(q=>q.id!==p.id&&q.rota===p.rota&&q.data===p.data&&sOf(q)===sOf(p)&&q.status!=='cancelado'),os=na.map(q=>q.rotaOrdem??-1);
    const mesmo=na.filter(q=>chaveEnd(q)===chaveEnd(p)&&q.rotaOrdem!=null).sort((a,b)=>a.rotaOrdem-b.rotaOrdem)[0]; // mesmo endereço: mesma entrega
    p={...p,rotaOrdem:mesmo?mesmo.rotaOrdem:os.length?Math.max(-1,...os)+1:0}}
  const aplicar=v=>{const j=todosPedidos.findIndex(x=>x.id===p.id);if(v)j<0?todosPedidos.push(v):todosPedidos[j]=v;else if(j>=0)todosPedidos.splice(j,1);aplicarFiltro();refresh()};
  aplicar(p); // atualiza todas as telas na hora, sem esperar o servidor
  if(col){const ent=typeof entregaDeRota==='function'&&entregaDeRota(antes,p);
    if(ent&&!navigator.onLine){enfileirar(antes,p);toast('Sem internet: entrega guardada no aparelho. Será enviada sozinha quando o sinal voltar.');return true}
    try{const d=antes&&difPedido(antes,p),w=d===null||!antes?col.doc(p.id).set(p):Object.keys(d).length?col.doc(p.id).update(d):null;if(w)await(ent?comTempo(w):w)}catch(e){
    if(ent&&erroRede(e)){enfileirar(antes,p);toast('Sem internet: entrega guardada no aparelho. Será enviada sozinha quando o sinal voltar.');return true}
    aplicar(antes);toast('Não foi possível salvar: sem permissão ou sem conexão');ouvirPedidos();return false}}
  regProc(antes,p,procCtx);
  return true;
}
// reserva o próximo número no servidor (config/contador) com uma trava curta, para dois aparelhos não pegarem o mesmo número
async function proximoNumero(){
  if(window.sbAuth)return sbAuth.proximoNumero();
  const local=()=>todosPedidos.reduce((m,x)=>Math.max(m,+x.numero||0),1000)+1;
  if(!db)return local();
  const ref=db.doc('config/contador'),quem=(eu.login||'dono')+':'+Math.random().toString(36).slice(2,8);
  for(let t=0;t<14;t++){
    try{const r=await ref.acquire({holder:quem,ttlMs:2000});
      if(r&&r.acquired){const s=await ref.get(),ult=s.exists?(+(s.data()||{}).ultimo||0):0,n=Math.max(ult+1,local());
        await ref.set({ultimo:n,t:new Date().toISOString()});return n}}
    catch(e){if(['capability_removed','capability_disabled','invalid_argument','not_granted','transform_error'].includes(e?.code))break}
    await new Promise(r=>setTimeout(r,250+Math.random()*300));
  }
  return local();
}
function log(p,txt){p.hist=(p.hist||[]).concat({t:new Date().toISOString(),txt,por:eu?.nome||''}).slice(-30)}

/* ---------- REDESPACHO (troca de veículo) ---------- */
const CID_LOJA={Matriz:'São Miguel do Iguaçu',Medianeira:'Medianeira',Foz:'Foz do Iguaçu'};
const nomeRedesp=r=>r.loja?'loja '+(r.loja==='Matriz'?'Matriz':r.loja):(r.ponto||'endereço da 1ª rota');
async function chegouRedesp(o){
  const r=o.redesp,p={...o,atualizado:new Date().toISOString()};
  p.redesp={...r,etapa:2,chegou:new Date().toISOString(),rota1:{rota:o.rota||'',data:o.data||'',saida:sOf(o)}};
  if(coordsDe(o.localGps))p.redesp.gpsPonto=coordsDe(o.localGps);
  if(r.gpsFinal!=null)p.localGps=r.gpsFinal;
  if(!coordsDe(p.localGps)&&coordsDe(r.final||''))p.localGps=coordsDe(r.final);
  if(r.cidadeFinal&&r.cidadeFinal!==o.cidade){p.redesp.cidadeOrig=o.cidade;p.cidade=r.cidadeFinal}
  p.status='separado';p.naRota=false;delete p.rotaOrdem;delete p.saida;
  // 2ª etapa: rota AGUARDANDO ROTA, hoje, uma saída por ponto de partida
  const RA='AGUARDANDO ROTA',dia=hoje(),gp=p.redesp.gpsPonto||'',mesmoPonto=q=>rdE(q)===2&&normN(q.redesp.ponto||'')===normN(r.ponto||'')&&(q.redesp.gpsPonto||'')===gp;
  const ja=pedidos.filter(q=>q.id!==o.id&&q.rota===RA&&q.data===dia&&q.status!=='entregue'&&q.status!=='cancelado');
  const par=ja.find(mesmoPonto);let sd;
  if(par)sd=sOf(par);else{const usadas=new Set(ja.map(sOf));Object.values(rotasInfo).forEach(x=>{if(x.nome===RA&&x.data===dia&&!x.removida)usadas.add(+x.saida||1)});sd=1;while(usadas.has(sd))sd++}
  p.rota=RA;p.data=dia;if(sd>1)p.saida=sd;
  try{if(!listaCad('rotas').includes(RA))addCad('rotas',RA)}catch(e){}
  log(p,`Chegou ao redespacho (${nomeRedesp(r)}) — 2ª etapa na rota ${RA}${sd>1?' ('+sd+'ª saída)':''}, saindo de lá`);
  if(await salvar(p)){toast(`#${p.numero} chegou ao redespacho — 2ª etapa criada em ${RA}${sd>1?' ('+sd+'ª saída)':''}, saindo de ${nomeRedesp(r)}`);return p}
}
function abrirRedesp(id){
  const p0=pedidos.find(x=>x.id===id)||todosPedidos.find(x=>x.id===id);if(!p0)return;
  let d=document.getElementById('rdD');if(!d){d=document.createElement('dialog');d.id='rdD';document.body.appendChild(d)}
  const e2=rdE(p0)===2,ls0=rSel&&document.body.dataset.v==='rota'?paradasSel():[],ls=ls0.some(x=>x.id===p0.id)?ls0:[p0],k=chaveEnd(p0),mesmo=ls.filter(p=>chaveEnd(p)===k&&p.status!=='entregue'),r=p0.redesp&&!p0.redesp.fim?p0.redesp:null;
  const lojaG=r?r.loja:(LOJAS.find(l=>l!=='Matriz'&&normN(endEntrega0(p0)).includes(normN(l)))||(/br ferro/.test(normN(endEntrega0(p0)))?'Matriz':''));
  const finalG=r?(r.final||''):(p0.endereco&&normN(p0.endereco)!==normN(endEntrega0(p0))?p0.endereco:'');
  d.innerHTML=`<form method="dialog" style="padding:16px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;width:min(460px,90vw)">
    <h2 style="margin:0">Redespacho (troca de veículo)</h2>
    <p class="meta" style="margin:0">A 1ª rota leva o pedido até o endereço da 1ª rota. Quando for marcado <b>Entregue</b> lá, ele volta para a lista de pedidos para rota, e a 2ª rota sai desse endereço até o cliente.</p>
    <fieldset class="rdfs"><legend>1ª rota — onde o 1º veículo entrega${e2?' ✓ concluída':''}</legend>
      <label>Endereço<input id="rdPonto" value="${esc(r?r.ponto:endEntrega0(p0))}" placeholder="Rua, número, bairro" ${e2?'readonly':''}></label>
      <label>Cidade<select id="rdCid" ${e2?'disabled':''}>${CIDADES.map(c=>`<option ${c===(r&&r.cidade||p0.cidade)?'selected':''}>${esc(c)}</option>`).join('')}</select></label></fieldset>
    <fieldset class="rdfs"><legend>2ª rota — cliente (sai de onde a 1ª rota entregou)</legend>
      <label>Endereço<input id="rdFinal" value="${esc(finalG)}" placeholder="Rua, número, bairro"></label>
      <label>Cidade<select id="rdCid2">${CIDADES.map(c=>`<option ${c===(r&&r.cidadeFinal||p0.cidade)?'selected':''}>${esc(c)}</option>`).join('')}</select></label></fieldset>
    ${coordsDe(p0.localGps)||(r&&coordsDe(r.gpsFinal))?'<p class="meta" style="margin:0">O GPS do cliente fica guardado para a 2ª rota.</p>':''}
    ${mesmo.length>1?`<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="rdTodos" style="width:auto"> Aplicar aos ${mesmo.length} pedidos desta parada</label>`:''}
    <div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap">${r&&!e2?'<button type="button" class="btn del" id="rdTirar">Tirar redespacho</button>':''}<button type="button" class="btn" id="rdCanc">Cancelar</button><button type="button" class="btn pri" id="rdOk">Salvar</button></div></form>`;
  d.querySelector('#rdCanc').onclick=()=>d.close();
  const alvo=()=>d.querySelector('#rdTodos')?.checked?mesmo:[p0];
  if(r&&!e2)d.querySelector('#rdTirar').onclick=async()=>{for(const p of alvo()){if(!rdE(p))continue;const q={...p};if(q.redesp.gpsFinal!=null&&rdE(q)===1)q.localGps=q.redesp.gpsFinal;delete q.redesp;log(q,'Redespacho retirado');await salvar(q)}d.close();toast('Redespacho retirado');if(rSel)renderRota()};
  d.querySelector('#rdOk').onclick=async()=>{
    const l='',ponto=d.querySelector('#rdPonto').value.trim(),cid=d.querySelector('#rdCid').value,fin=d.querySelector('#rdFinal').value.trim(),cid2=d.querySelector('#rdCid2').value;
    if(!ponto)return toast('Informe o endereço da 1ª rota');if(!fin)return toast('Informe o endereço da 2ª rota');
    for(const p of alvo()){const q={...p},ant=rdE(p)===1?p.redesp:null;
      if(rdE(p)===2){q.redesp={...p.redesp,final:fin,cidadeFinal:cid2};q.cidade=cid2;if(coordsDe(fin))q.localGps=coordsDe(fin);log(q,`Redespacho — endereço da 2ª etapa: ${fin} · ${cid2}`);await salvar(q);continue}
      q.redesp={etapa:1,loja:l,ponto,cidade:cid,cidadeFinal:cid2,final:fin||(p.endereco&&normN(p.endereco)!==normN(ponto)?p.endereco:''),gpsFinal:ant?ant.gpsFinal:(p.localGps||''),marcado:new Date().toISOString()};
      q.localGps='';log(q,`Redespacho: vai até ${nomeRedesp(q.redesp)} e troca de veículo`);await salvar(q)}
    d.close();toast('Redespacho salvo');if(rSel)renderRota()};
  d.showModal();
}
document.addEventListener('click',e=>{const rb=e.target.closest?.('[data-rd]');if(!rb)return;e.preventDefault();e.stopPropagation();abrirRedesp(rb.dataset.rd)},true);
const seloRedesp=p=>{const e=rdE(p);if(!e)return '';const r=p.redesp;
  const l1=[r.ponto,r.cidade].filter(Boolean).join(' · '),l2=[r.final,e===2?p.cidade:(r.cidadeFinal||p.cidade)].filter(Boolean).join(' · ');
  return `<div class="rdsel ${e===2?'rd2':''}"><b>↪ Redespacho</b><span class="${e===1?'rdat':'rdok'}">1ª rota: ${esc(l1||'—')}${e===2?' ✓':''}</span><span class="${e===2?'rdat':''}">2ª rota: ${l2?esc(l2):'<span class="warn">falta o endereço final</span>'}</span></div>`};

/* ---------- um pedido (nº da nota) só pode estar ativo uma vez / em uma rota ---------- */
const ATIVO=p=>p&&!['cancelado','entregue'].includes(p.status);
const notaN=n=>String(n||'').replace(/\D/g,'');
const dupsDe=p=>{const n=notaN(p?.nota);if(!n||!ATIVO(p))return[];return (idxPed().ativosNota.get(n)||[]).filter(x=>x.id!==p.id)};
const ondeEsta=x=>`#${x.numero} · ${stOf(x.status).n}${x.rota?` · rota ${x.rota}${rotSaida(x.rota,x.data,sOf(x))} ${dBRc(x.data)||''}`:' · sem rota'}`;
const seloDup=p=>{const d=dupsDe(p);return d.length?`<div class="dupsel">⚠ Pedido nº ${esc(p.nota)} repetido no app — também ativo em ${d.map(x=>esc(ondeEsta(x))).join(' e ')}. Um pedido só pode estar em uma rota: cancele a cópia que sobrou.${!soProprios()&&!soLeitura()?` <button type="button" class="btn del" data-dupcanc="${p.id}">Cancelar esta cópia (#${p.numero})</button>`:''}</div>`:''};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dupcanc]');if(!b)return;e.preventDefault();e.stopPropagation();
  const p=todosPedidos.find(x=>x.id===b.dataset.dupcanc);if(!p||bloqueado())return;
  if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent=`Confirmar: cancelar #${p.numero}`;return}
  const q={...p,status:'cancelado',naRota:false,rota:'',atualizado:new Date().toISOString()};delete q.rotaOrdem;delete q.saida;
  log(q,`Cancelado — cópia repetida do pedido nº ${p.nota} (mantido ${dupsDe(p).map(x=>'#'+x.numero).join(', ')})`);
  if(await salvar(q))toast(`#${p.numero} cancelado (cópia repetida)`);if(document.body.dataset.v==='rota')renderRota()},true);
async function mesclarDup(nova,dup){
  const CAMPOS=['cliente','codCliente','telefone','cidade','endereco','endManual','localGps','fonte','obs','itens','telhas','telhasPed','valor','vendedor','emitente','fotoId','confTelhas','periodo'];
  const q={...dup,atualizado:new Date().toISOString()};
  for(const k of CAMPOS)if(nova[k]!==undefined&&nova[k]!==''&&nova[k]!==null)q[k]=nova[k];
  if(!q.rota&&nova.rota){q.rota=nova.rota;q.data=nova.data;q.saida=nova.saida}
  log(q,'Atualizado com novo envio do mesmo pedido (nº '+(nova.nota||'')+')');
  return salvar(q);
}

/* ---------- RETORNO: pedido entregue que voltou para correção ---------- */
const seloRet=p=>p.retorno&&p.status!=='entregue'&&p.status!=='cancelado'?`<div class="retsel">↩ Voltou para correção${p.retorno.n>1?` (${p.retorno.n}ª vez)`:''} em ${esc(dBRc(p.retorno.t.slice(0,10))||'')}${p.retorno.motivo?': '+esc(p.retorno.motivo):''} · vai para nova entrega</div>`:'';
function abrirRetorno(id){
  const p=todosPedidos.find(x=>x.id===id);if(!p||bloqueado())return;
  let d=document.getElementById('retD');if(!d){d=document.createElement('dialog');d.id='retD';document.body.appendChild(d)}
  const opts=ST.filter(s=>!['rota','entregue','cancelado'].includes(s.k));
  d.innerHTML=`<form method="dialog" style="padding:18px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;width:min(460px,90vw)">
    <h2 style="margin:0">↩ Pedido voltou para correção</h2>
    <p class="meta" style="margin:0">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''} — ${esc(p.cliente)}. O mesmo pedido é reaberto (sem criar cópia), sai da rota em que foi entregue e segue de novo o fluxo até a nova entrega.</p>
    <label>O que aconteceu<textarea id="retMot" rows="2" placeholder="Ex.: telha amassada, medida errada, faltou peça…"></textarea></label>
    <label>Voltar para<select id="retSt">${opts.map(s=>`<option value="${s.k}" ${s.k===(p.telhas?'colagem':'separacao')?'selected':''}>${esc(s.n)}</option>`).join('')}</select></label>
    <label>Nova data de entrega<input type="date" id="retData" value="${hoje()}"></label>
    <div class="row" style="gap:8px;justify-content:flex-end"><button type="button" class="btn" id="retNao">Cancelar</button><button type="button" class="btn pri" id="retOk">Reabrir pedido</button></div></form>`;
  d.querySelector('#retNao').onclick=()=>d.close();
  d.querySelector('#retOk').onclick=async()=>{
    const mot=d.querySelector('#retMot').value.trim(),st=d.querySelector('#retSt').value,dt=d.querySelector('#retData').value||hoje();
    if(!mot){d.querySelector('#retMot').focus();return toast('Escreva o que aconteceu')}
    const atual=todosPedidos.find(x=>x.id===id)||p,q={...atual,atualizado:new Date().toISOString()};
    q.retorno={n:(atual.retorno?.n||0)+1,motivo:mot,t:new Date().toISOString(),entregaAnterior:atual.data||'',rotaAnterior:(atual.rota||'')+(atual.rota?rotSaida(atual.rota,atual.data,sOf(atual)):'')};
    q.status=st;q.naRota=false;q.rota='';q.data=dt;delete q.rotaOrdem;delete q.saida;delete q.antesRota;
    if(q.redesp)q.redesp={...q.redesp,fim:true};
    log(q,`Voltou para correção: ${mot} → ${stOf(st).n}, nova entrega ${dBRc(dt)}`);
    if(await salvar(q)){d.close();try{if(dlg.open)dlg.close()}catch(e){}toast(`#${q.numero} reaberto para correção — ${stOf(st).n}`)}
  };
  d.showModal();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ret]');if(!b)return;e.preventDefault();e.stopPropagation();abrirRetorno(b.dataset.ret)},true);

/* ---------- cópia do pedido SEM VALORES (módulos Corte e Colagem) ---------- */
var fcUrl={},fcFila=[],fcAtivo=false,fcFalhou={};
const emSetor=()=>['corte','colagem'].includes(document.body.dataset.modulo);
function fotoSetorHtml(p){
  if(fcUrl[p.id])return `<span class="thumbw" data-zc="${p.id}"><img class="thumb" src="${fcUrl[p.id]}" alt="Cópia do pedido (sem valores)"></span>`;
  if(fcFalhou[p.id])return `<span class="thumbw fcwait">Cópia sem valores indisponível</span>`;
  if(!fcFila.includes(p.id)){fcFila.push(p.id);setTimeout(fcProx,0)}
  return `<span class="thumbw fcwait"><span class="spin"></span>Preparando cópia sem valores…</span>`;
}
async function fcRecortar(p){
  const img=new Image();img.src=imgOf(p.fotoId);await img.decode();
  const W=img.naturalWidth,H=img.naturalHeight,fc=p.fotoCorte,xf=Math.min(1,Math.max(.3,+fc.x_fim||1));
  const bandas=(fc.faixas||[]).map(b=>[Math.max(0,+b[0]||0),Math.min(1,+b[1]||0)]).filter(b=>b[1]-b[0]>.01);
  if(!bandas.length)throw new Error('sem faixas');
  const gap=6,cw=Math.round(W*xf),ch=bandas.reduce((a,b)=>a+Math.round((b[1]-b[0])*H),0)+gap*(bandas.length-1);
  const c=document.createElement('canvas');c.width=cw;c.height=ch;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cw,ch);
  let y=0;for(const [a,b] of bandas){const sy=Math.round(a*H),sh=Math.round((b-a)*H);g.drawImage(img,0,sy,cw,sh,0,y,cw,sh);y+=sh;if(y<ch){g.fillStyle='#d0d5dd';g.fillRect(0,y+gap/2-1,cw,2);y+=gap}}
  marcaCopia(c);
  return c.toDataURL('image/jpeg',.9);
}
async function fcProx(){
  if(fcAtivo||!fcFila.length)return;fcAtivo=true;const id=fcFila.shift();
  try{
    let p=pedidos.find(x=>x.id===id);if(!p||!p.fotoId)throw 0;
    if(!p.fotoCorte){
      if(!sample)throw 0;
      const b=await (await fetch(imgOf(p.fotoId))).blob();
      const r=await sample.json(`Esta é a foto/print de um pedido de venda (pré-venda) da BR Ferro e Aço. Vou mostrar ao setor de corte e colagem uma cópia SEM NENHUM VALOR EM DINHEIRO.
Diga quais faixas horizontais manter e até onde cortar na largura, em frações da imagem (0 = topo/esquerda, 1 = base/direita):
- MANTER: cabeçalho com nº da pré-venda, CLIENTE, ENDEREÇO, CIDADE, FUNCIONÁRIO; a tabela de produtos com CÓDIGO, PRODUTO, UND e QTDE; e o texto de OBS/MEDIDA (medidas das telhas, data de entrega, localização).
- TIRAR: qualquer valor em R$ — colunas de preço unitário/total à direita da QTDE, subtotal, desconto, total, e linhas de pagamento/parcelas (NÚMERO, VALOR, VENCIMENTO, PORTADOR).
Responda em JSON: {"x_fim":0.0,"faixas":[[y_inicio,y_fim],...]} — x_fim logo depois da coluna QTDE (antes de qualquer coluna de valor; use 1 se não houver coluna de valor à direita); faixas em ordem de cima para baixo, sem incluir nenhuma linha com valor em dinheiro. Deixe uma pequena margem para não cortar letras.`,{images:[b],modelTier:'default'});
      if(!r||!Array.isArray(r.faixas)||!r.faixas.length)throw 0;
      const fc={x_fim:+r.x_fim||1,faixas:r.faixas.slice(0,6)};
      const atual=pedidos.find(x=>x.id===id)||p;p={...atual,fotoCorte:fc};
      try{await salvar({...atual,fotoCorte:fc})}catch(e){}
    }
    fcUrl[id]=await fcRecortar(p);
  }catch(e){fcFalhou[id]=true}
  fcAtivo=false;if(emSetor()&&document.body.dataset.v==='setor')renderSetor();else if(document.body.dataset.v==='entregas'&&!fcFila.length)renderEntregas();if($('#drv').open&&typeof rSel!=='undefined'&&rSel)abrirDrive();fcProx();
}
document.addEventListener('click',e=>{const z=e.target.closest('[data-zc]');if(!z)return;e.preventDefault();e.stopPropagation();if(fcUrl[z.dataset.zc])ampliar(fcUrl[z.dataset.zc],true)},true);

function faltaVM(p){if(!p.rota)return ['a rota'];const i=infoRota(p.rota,p.data||hoje(),sOf(p)),f=[];if(!i.veiculo)f.push('veículo');if(!i.motorista)f.push('motorista');return f}
function alertaVM(p,f){
  let d=document.getElementById('vmD');if(!d){d=document.createElement('dialog');d.id='vmD';document.body.appendChild(d)}
  const nome=p.rota?`${p.rota}${rotSaida(p.rota,p.data||hoje(),sOf(p))} · ${fdata(p.data||hoje())}`:'';
  d.innerHTML=`<div style="padding:18px;display:grid;gap:10px;width:min(440px,90vw)">
    <h2 style="margin:0">⚠️ Preencha veículo e motorista</h2>
    <p style="margin:0">Não dá para mudar para <b>Na rota</b>${p.numero?` o pedido #${p.numero}`:''}: ${p.rota?`a rota <b>${esc(nome)}</b> está sem <b>${f.join(' e ')}</b>.`:'o pedido ainda não tem <b>rota</b>.'}</p>
    <p class="meta" style="margin:0">Abra a rota, escolha o veículo e o motorista e depois mude o status para Na rota.</p>
    <div class="row" style="gap:8px;justify-content:flex-end">${p.rota&&!eu.perms?'<button type="button" class="btn" id="vmAbrir">Abrir a rota</button>':''}<button type="button" class="btn pri" id="vmOk">OK</button></div></div>`;
  d.querySelector('#vmOk').onclick=()=>d.close();
  const ab=d.querySelector('#vmAbrir');if(ab)ab.onclick=()=>{d.close();try{$('#dlg').open&&$('#dlg').close()}catch(e){}setView('rota');rTab='rotas';rSel={nome:p.rota,data:p.data||hoje(),saida:sOf(p)};rStat=null;renderRota();scrollTo({top:0,behavior:'smooth'})};
  d.showModal();
}
async function mudar(o,st){
  if(st==='rota'&&o.status!=='rota'){const f=faltaVM(o);if(f.length){alertaVM(o,f);return null}}
  if(st==='entregue'&&rdE(o)===1)return chegouRedesp(o);
  if(st==='entregue'&&rdE(o)===2){o={...o,redesp:{...o.redesp,fim:true}}}
  const p={...o,atualizado:new Date().toISOString()};
  if(st==='tirar'){p.status=o.antesRota||'novo';p.naRota=false;delete p.rotaOrdem;log(p,'Retirado da rota')}
  else{if(st==='rota'){p.antesRota=o.status;p.naRota=true;if(!p.data)p.data=hoje()}if(st!=='rota'&&st!=='entregue')p.naRota=false;p.status=st;log(p,stOf(st).n)}
  if(await salvar(p)){if(st==='rota'&&o.status!=='rota')criarAviso(p);toast(typeof naFila==='function'&&naFila(p.id)?`#${p.numero} → Entregue (sem internet: guardado no aparelho, envia sozinho quando o sinal voltar)`:`#${p.numero} → ${st==='tirar'?'retirado da rota':stOf(p.status).n}`);return p}
}
/* ---------- AVISOS AOS VENDEDORES ---------- */
let avisos=[],avisosVistos=null;
const codCli=c=>{const m=String(c||'').match(/^\s*(\d+)\s*-\s*(.+)$/);return m?{cod:m[1],nome:m[2].trim()}:{cod:'',nome:String(c||'')}};
// número grande do pedido; parada avulsa mostra o que fazer no lugar do número
const numHtml=p=>p.avulsa?`<div class="cset-num nbig">📍 Parada avulsa</div><div class="msg" style="margin:4px 0;white-space:pre-wrap"><b>O que fazer:</b> ${esc(p.obs||'')}</div>`:`<div class="cset-num nbig"><small>#${p.numero} ·</small> ${p.nota?'Nº '+esc(p.nota):'#'+p.numero}</div>`;
async function criarAviso(p){
  if(p.avulsa)return;
  const cc=codCli(p.cliente),id='a'+Date.now()+Math.random().toString(36).slice(2,6);
  const a={tipo:'rota',t:new Date().toISOString(),pedidoId:p.id,numero:p.numero,nota:p.nota||'',codCliente:cc.cod,cliente:cc.nome,vendedor:p.vendedor||'',rota:(p.rota||'')+(p.rota?rotSaida(p.rota,p.data,sOf(p)):''),data:p.data||'',por:eu.nome||''};
  if(rdE(p)){const r=p.redesp;a.redesp={etapa:rdE(p),ponto:[r.ponto,r.cidade].filter(Boolean).join(' · '),final:[r.final,rdE(p)===2?p.cidade:(r.cidadeFinal||p.cidade)].filter(Boolean).join(' · ')}}
  if(db){try{await db.collection('avisos').doc(id).set(a)}catch(e){}}else{avisos=[{...a,id},...avisos];renderAvisos()}
}
const avisoMeu=a=>{if(a.tipo==='acesso')return !eu.perms;if(!eu.perms)return true;const v=normN(eu.vendedor||eu.nome);return !!v&&normN(a.vendedor)===v};
const chaveLidos=()=>'bf_lidos_'+(eu.login||'dono');
function lidos(){try{return new Set(JSON.parse(localStorage.getItem(chaveLidos())||'[]'))}catch(e){return new Set()}}
function marcarLidos(ids){const l=lidos();ids.forEach(i=>l.add(i));try{localStorage.setItem(chaveLidos(),JSON.stringify([...l].slice(-500)))}catch(e){}}
function meusAvisos(){const lim=new Date(Date.now()-7*864e5).toISOString();return avisos.filter(a=>a.t>=lim&&avisoMeu(a)).sort((a,b)=>b.t.localeCompare(a.t)).slice(0,60)}
const htmlAviso=a=>a.tipo==='acesso'?`<div><b>${esc(a.nome||a.login)}</b> entrou por um aparelho novo:</div><div>${esc(a.aparelho||'aparelho desconhecido')}</div><div class="meta">Se não foi ele, troque a senha em Usuários e liberações.</div>`:`<div>Cliente ${a.codCliente?'cód. '+esc(a.codCliente)+' · ':''}${esc(a.cliente)}</div><div>Pedido ${a.nota?'nº '+esc(a.nota):'#'+a.numero} — ${a.redesp?(a.redesp.etapa===1?'saiu para a <b>1ª etapa (REDESPACHO / troca de veículo)</b>':'saiu para a <b>2ª etapa do redespacho</b> (entrega ao cliente)'):'saiu para entrega'}</div>${a.redesp?(a.redesp.etapa===1?`<div class="avrd">1ª etapa até: ${esc(a.redesp.ponto||'—')}<br>Depois segue em outro veículo até o cliente: ${esc(a.redesp.final||'—')}<br><b>Ainda NÃO vai direto ao cliente</b></div>`:`<div class="avrd">Saindo de: ${esc(a.redesp.ponto||'—')}<br>Até o cliente: ${esc(a.redesp.final||'—')}</div>`):''}<div>rota ${esc(a.rota)} · ${esc(a.data?dBRc(a.data):new Date(a.t).toLocaleDateString('pt-BR'))} às ${new Date(a.t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</div><div><b>AVISAR O CLIENTE</b></div>`;
function renderAvisos(){
  if(!liberado){$('#sino').hidden=true;return}
  const ms=meusAvisos(),l=lidos(),nl=ms.filter(a=>!l.has(a.id)).length;
  $('#sino').hidden=false;$('#sinoN').textContent=nl;$('#sinoN').hidden=!nl;
  document.title=(nl?`(${nl}) `:'')+'Pedidos e Entregas';
  if($('#avD').open)$('#avBody').innerHTML=ms.length?ms.map(a=>`<div class="aviso ${l.has(a.id)?'':'novo'}"><b>${a.tipo==='acesso'?'🔐 Aparelho novo':'Pedido em rota'+(a.redesp?' — REDESPACHO '+a.redesp.etapa+'ª etapa':'')}</b> · <span class="num">${dh(a.t)}</span>${htmlAviso(a)}</div>`).join(''):'<p class="meta">Nenhum aviso nos últimos 7 dias.</p>';
  if(avisosVistos){const novos=ms.filter(a=>!avisosVistos.has(a.id)&&!l.has(a.id));if(novos.length&&(eu.perms||novos[0].tipo==='acesso'))mostrarBanner(novos[0],novos.length)}
  avisosVistos=new Set(avisos.map(a=>a.id));
}
function mostrarBanner(a,n){const b=$('#avBanner');b.innerHTML=`<b>${a.tipo==='acesso'?'🔐 Aparelho novo':'Pedido em rota'+(a.redesp?' — REDESPACHO '+a.redesp.etapa+'ª etapa':'')}${n>1?` (+${n-1})`:''}</b>${htmlAviso(a)}<button type="button" class="btn" id="avOk">Ok</button>`;b.hidden=false}
$('#avBanner').onclick=e=>{if(e.target.id==='avOk'){$('#avBanner').hidden=true;marcarLidos(meusAvisos().map(a=>a.id));renderAvisos()}};
$('#sino').onclick=()=>{$('#avD').showModal();renderAvisos();setTimeout(()=>{marcarLidos(meusAvisos().map(a=>a.id));$('#avBanner').hidden=true;renderAvisosCount()},1500)};
function renderAvisosCount(){const ms=meusAvisos(),l=lidos(),nl=ms.filter(a=>!l.has(a.id)).length;$('#sinoN').textContent=nl;$('#sinoN').hidden=!nl;document.title=(nl?`(${nl}) `:'')+'Pedidos e Entregas'}
$('#avFechar').onclick=()=>{$('#avD').close();renderAvisos()};

function abrir(id){
  if(!id&&!podeIncluir()){toast('Seu usuário não tem liberação para incluir pedidos');return}
  {const av=id&&todosPedidos.find(x=>x.id===id);if(av?.avulsa&&typeof abrirAvulsa==='function'){if($('#pedD').open)$('#pedD').close();return abrirAvulsa(av)}}
  editId=id||null;const p=pedidos.find(x=>x.id===id);f.reset();
  $('#ftit').textContent=p?`Pedido #${p.numero}`:'Novo pedido';$('#del').hidden=!p;
  fillRota(p?.rota);
  try{epMsg('')}catch(e){}
  {const lb=f.endereco.closest('label');if(lb&&lb.firstChild&&lb.firstChild.nodeType===3)lb.firstChild.textContent=p&&rdE(p)===1?'Endereço da 1ª etapa do redespacho (ponto de troca de veículo)':p&&rdE(p)===2?'Endereço da 2ª etapa do redespacho (cliente)':'Endereço de entrega (usado na rota)'}
  f.status.innerHTML=ST.map(s=>`<option value="${s.k}">${s.n}</option>`).join('')+(p&&rdE(p)===1?'<option value="redespacho">Redespacho — entregue na 1ª etapa</option>':'');
  fillVend(p?.vendedor||'');avisoVend(null);avisoData(null);$('#dataAviso').dataset.ok='';
  mostrarConf(p?.confTelhas||null);
  if(p&&entregaAntesEnvio(p))queueMicrotask(()=>avisoData(f.data.value));
  if(p){for(const k of ['cliente','codCliente','telefone','cidade','endereco','fonte','localGps','loja','vendedor','telhas','itens','valor','nota','data','status','veiculo','obs'])if(f[k])f[k].value=p[k]??'';f.endereco.value=endEntrega(p)}
  else{f.data.value=hoje();f.status.value='novo';f.loja.value=$('#loja').value||'Matriz'}
  fillSaida(p?sOf(p):1);
  const fid=p?.fotoId;
  $('#fbox').hidden=!(fid||pend);
  if(pend&&!p){$('#fimg').src=pend.url}else if(fid){$('#fimg').src=imgOf(fid);$('#fmsg').textContent='Foto do pedido. Toque para ampliar.'}
  $('#hist').innerHTML=p?(p.hist||[]).slice().reverse().map(h=>`<li>${dh(h.t)} — ${esc(h.txt)}${h.por?' · '+esc(h.por):''}</li>`).join(''):'';
  if(!dlg.open)dlg.showModal();
}
dlg.addEventListener('close',()=>{if(pend)URL.revokeObjectURL(pend.url);pend=null;dupOk=false;dupMerge=null;$('#dupBox').hidden=true});
let dupOk=false,dupMerge=null;
const normF=x=>normN(x).replace(/ph/g,'f').replace(/z/g,'s').replace(/y/g,'i').replace(/w/g,'v').replace(/(.)\1+/g,'$1').replace(/[^a-z ]/g,'');
const normNota=x=>String(x||'').replace(/\D/g,'').replace(/^0+/,'');
function acharDuplicado(v){
  const n=normNota(v.nota);
  if(n)return todosPedidos.find(p=>normNota(p.nota)===n&&ATIVO(p))||todosPedidos.find(p=>normNota(p.nota)===n);
  const c=normN(v.cliente);if(!c)return null;
  return todosPedidos.find(p=>normN(p.cliente)===c&&(p.data||'')===(v.data||'')&&String(p.valor||'')===String(v.valor||'')&&String(p.valor||'')!=='');
}
function mostrarDup(d){
  const box=$('#dupBox');box.hidden=false;
  box.innerHTML=`<b>Atenção: este pedido já está no app.</b><div style="margin:6px 0 10px">#${d.numero}${d.nota?' · Nº '+esc(d.nota):''} — ${esc(d.cliente)}<br>Situação: <b>${esc(stOf(d.status).n)}</b> · Entrega ${esc(dBRc(d.data)||'sem data')}${d.rota?' · Rota '+esc(d.rota):''}<br>Lançado em ${(d.criado?dh(d.criado):'—')}</div>
  ${ATIVO(d)?`<p style="margin:0 0 8px"><b>Um pedido só pode estar em uma rota.</b> Atualize o pedido que já existe com os dados deste envio (foto, telhas, itens, endereço, observação) — ele continua no mesmo status e na mesma rota.</p>
  <div class="fa" style="justify-content:flex-start"><button type="button" class="btn ok" id="dupAtual">Atualizar o pedido #${d.numero} com este envio</button><button type="button" class="btn" id="dupNao">Cancelar inclusão</button></div>`
  :`<p class="meta" style="margin:0 0 8px">Esse pedido já foi ${esc(stOf(d.status).n.toLowerCase())}. Inclua de novo só se for uma nova entrega.</p><div class="fa" style="justify-content:flex-start">${d.status==='entregue'&&!soProprios()?`<button type="button" class="btn pri" data-ret="${d.id}">↩ Voltou para correção: reabrir o #${d.numero}</button>`:''}<button type="button" class="btn ok" id="dupSim">Aceitar e incluir como novo</button><button type="button" class="btn" id="dupNao">Cancelar inclusão</button></div>`}`;
  box.scrollIntoView({block:'center'});
}
$('#dupBox').addEventListener('click',e=>{
  if(e.target.id==='dupSim'){dupOk=true;$('#dupBox').hidden=true;f.requestSubmit()}
  if(e.target.id==='dupAtual'){dupMerge=acharDuplicado(Object.fromEntries(new FormData(f)));dupOk=true;$('#dupBox').hidden=true;f.requestSubmit()}
  if(e.target.id==='dupNao'){dlg.close();toast('Inclusão cancelada — pedido já estava no app')}
});

f.obs.addEventListener('input',()=>{clearTimeout(f._ct);f._ct=setTimeout(confForm,300)});
f.data.addEventListener('change',()=>{fillSaida(f.saida.value);if(!$('#dataAviso').hidden||f.data.value<envioAtual()){$('#dataAviso').dataset.ok='';avisoData(f.data.value)}});
f.rota.onchange=()=>{fillSaida(1);const n=f.rota.value==='__nova';$('#nrL').hidden=!n;$('#nrota').required=n;if(n)$('#nrota').focus()};
f.addEventListener('change',e=>{if(e.target.id==='vavSel'&&e.target.value){fillVend(e.target.value);avisoVend(null);toast('Vendedor: '+e.target.value)}else if(e.target.name==='vendedor'&&e.target.value)avisoVend(null)});
f.addEventListener('click',async e=>{
  if(['davOk','davHoje','davAm'].includes(e.target.id)){
    let d=e.target.id==='davHoje'?hoje():e.target.id==='davAm'?(()=>{const x=new Date();x.setDate(x.getDate()+1);return isoD(x)})():$('#davData').value;
    if(!d||d<envioAtual())return toast('Escolha uma data a partir do envio do pedido ('+dBRc(envioAtual())+')');
    f.data.value=d;f.data.dispatchEvent(new Event('change',{bubbles:true}));avisoData(null);return toast('Entrega: '+dBRc(d))}
  if(e.target.id==='davMan'){$('#dataAviso').hidden=true;$('#dataAviso').dataset.ok='1';return}
  if(e.target.id==='vavSem'){$('#vendAviso').dataset.ok='1';avisoVend(null);return}
  if(e.target.id==='vavAdd'){const n=tituloN(($('#vavNovo').value||'').trim().replace(/\s+/g,' '));if(!n)return $('#vavNovo').focus();
    const ja=vendCasado(n);if(ja&&normF(ja)===normF(n)){fillVend(ja);avisoVend(null);return toast(ja+' já estava cadastrado')}
    await addCad('vendedores',n);fillVend(n);avisoVend(null);toast('Vendedor '+n+' adicionado')}
});
f.addEventListener('submit',async e=>{
  e.preventDefault();
  if(f.data.value&&f.data.value<envioAtual()&&$('#dataAviso').dataset.ok!=='1'&&!['entregue','cancelado'].includes(f.status.value)){avisoData(f.data.value);$('#dataAviso').scrollIntoView({block:'center',behavior:'smooth'});return toast('A data de entrega é anterior à data de envio do pedido — escolha a data correta')}
  if(!$('#dataAviso').hidden){$('#dataAviso').scrollIntoView({block:'center',behavior:'smooth'});return toast('Confirme a data de entrega')}
  if(!$('#vendAviso').hidden&&!f.vendedor.value){$('#vendAviso').scrollIntoView({block:'center',behavior:'smooth'});return toast('Selecione ou adicione o vendedor (ou toque em “Seguir sem vendedor”)')}
  const v=Object.fromEntries(new FormData(f));
  // regra: todo pedido precisa do número do pedido, e o mesmo número só pode existir uma vez em aberto
  {const old0=pedidos.find(x=>x.id===editId);
   if(!normNota(v.nota)&&(!old0||normNota(old0.nota))&&!['cancelado'].includes(v.status)){f.nota.focus();f.nota.scrollIntoView({block:'center',behavior:'smooth'});return toast('Informe o número do pedido (Nº). Sem ele o pedido não pode ser lançado.')}
   const outro=normNota(v.nota)&&v.status!=='cancelado'&&todosPedidos.find(x=>x.id!==editId&&ATIVO(x)&&normNota(x.nota)===normNota(v.nota));
   if(outro&&!(dupMerge&&dupMerge.id===outro.id)){if(editId)return toast(`O pedido nº ${v.nota} já está lançado (#${outro.numero}${outro.rota?' · rota '+outro.rota:''}). Um pedido só pode estar lançado uma vez.`);if(!dupOk)return mostrarDup(outro)}}
  if(!editId&&!dupOk){const d=acharDuplicado(v);if(d)return mostrarDup(d)}
  if(v.rota==='__nova'){
    const n=$('#nrota').value.trim().toUpperCase().replace(/\s+/g,' ');if(!n)return $('#nrota').focus();
    v.rota=n;
    if(!rotasLista().includes(n))await addCad('rotas',n);
  }
  const old=pedidos.find(x=>x.id===editId);
  const fazRd=old&&rdE(old)===1&&(v.status==='redespacho'||v.status==='entregue');if(fazRd)v.status=old.status;
  let rdNovo=null;
  if(old&&rdE(old)&&v.endereco!=null){const mudou=normN(v.endereco)!==normN(endEntrega(old));
    if(rdE(old)===1){if(mudou)rdNovo={...old.redesp,ponto:v.endereco.trim()};v.endereco=old.endereco} // 1ª etapa: o campo é o ponto; mantém o endereço do cliente
    else if(mudou)rdNovo={...old.redesp,final:v.endereco.trim(),cidadeFinal:v.cidade||old.cidade}} // 2ª etapa: o campo é o endereço do cliente
  const p=old?{...old,...v}:{...v,id:'p'+Date.now()+Math.random().toString(36).slice(2,6),numero:todosPedidos.reduce((m,x)=>Math.max(m,+x.numero||0),1000)+1,criadoPor:eu.login||'',criado:new Date().toISOString(),hist:[]};
  if(rdNovo)p.redesp=rdNovo;
  p.saida=Math.max(1,parseInt(p.saida)||1);
  if(old&&(old.data!==p.data||old.rota!==p.rota||sOf(old)!==p.saida))delete p.rotaOrdem;
  p.endManual=true;
  if(old&&old.obs!==p.obs&&p.telhasPed?.length){const c=conferirTelhas(p.telhasPed,telhasDaObs(p.obs));if(c)p.confTelhas=c}
  p.naRota=p.status==='rota'||(p.status==='entregue'&&!!old?.naRota);
  if(!old&&pend){
    if(pend.upload){$('#fmsg').innerHTML='<span class="spin"></span>Enviando foto…';try{await pend.upload}catch(e){}}
    if(pend.fotoId)p.fotoId=pend.fotoId;
    if(pend.conf)p.confTelhas=pend.conf;
    if(pend.emitente)p.emitente=pend.emitente;
    if(pend.tped?.length)p.telhasPed=pend.tped;
  }
  if(!old)log(p,'Pedido com a logística'+(pend?' (enviado pela foto)':''));else if(old.status!==p.status)log(p,stOf(p.status).n);else log(p,'Editado');
  if(!old&&dupMerge){const dup=todosPedidos.find(x=>x.id===dupMerge.id)||dupMerge;if(await mesclarDup(p,dup)){dlg.close();toast(`Pedido #${dup.numero} atualizado com o novo envio`)}return}
  if(!old&&notaN(p.nota)){const dup=todosPedidos.find(x=>ATIVO(x)&&notaN(x.nota)===notaN(p.nota));if(dup){dupOk=false;return mostrarDup(dup)}}
  if(old&&notaN(p.nota)&&ATIVO(p)&&p.rota&&old.rota!==p.rota){const d2=dupsDe(p).find(x=>x.rota);if(d2){toast(`Nº ${p.nota} já está na rota ${d2.rota} como #${d2.numero}. Um pedido só pode estar em uma rota.`);return}}
  if(!old&&!podeIncluir()){toast('Seu usuário não tem liberação para incluir pedidos');return}
  if(!old){const sb=f.querySelector('[type=submit]');if(sb)sb.disabled=true;try{p.numero=await proximoNumero()}finally{if(sb)sb.disabled=false}}
  const virouRota=p.status==='rota'&&(!old||old.status!=='rota');
  if(virouRota){const fv=faltaVM(p);if(fv.length)return alertaVM(p,fv)}
  p.atualizado=new Date().toISOString();
  if(await salvar(p)){guardarCliente(p);if(virouRota)criarAviso(p);if(fazRd)await chegouRedesp(pedidos.find(x=>x.id===p.id)||p);dlg.close();toast(old?'Pedido atualizado':`Pedido #${p.numero} agendado para ${fdata(p.data)||'sem data'}`)}
});
$('#cancel').onclick=()=>dlg.close();
$('#del').onclick=async()=>{
  if(bloqueado())return;
  const b=$('#del');
  if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Toque de novo para excluir';setTimeout(()=>{b.dataset.c='';b.textContent='Excluir'},3000);return}
  b.dataset.c='';b.textContent='Excluir';
  const antesDel=todosPedidos.find(x=>x.id===editId);
  if(col){try{await col.doc(editId).delete()}catch(e){toast('Sem permissão para excluir');return}}
  else{todosPedidos=todosPedidos.filter(x=>x.id!==editId);aplicarFiltro();refresh()}
  if(antesDel)regProc(antesDel,null);
  dlg.close();toast('Pedido excluído');
};

/* ---------- FOTO DO PEDIDO ---------- */
async function reduzir(file){
  try{
    const bmp=await createImageBitmap(file);const k=Math.min(1,1800/Math.max(bmp.width,bmp.height));
    const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.85));
  }catch(e){return file}
}
// lê na observação "8X3,00 + 4X2,80" = 8 telhas de 3,00 m + 4 telhas de 2,80 m
function telhasDaObs(t){
  const out=[];const re=/(\d{1,4})\s*(?:x|X|×|\*)\s*(\d{1,2}(?:[.,]\d{1,3})?)(?![\d.,]*\d\s*(?:x|X|×))(?!\d)/g;let m;
  const txt=String(t||'').replace(/(\d)\s+de\s+(\d)/gi,'$1x$2');
  while((m=re.exec(txt))){const q=+m[1],c=parseFloat(m[2].replace(',','.'));if(q>0&&c>=0.2&&c<=15)out.push({qtd:q,comprimento:c})}
  return out;
}
function conferirTelhas(ped,obs){
  ped=Array.isArray(ped)?ped:[];obs=Array.isArray(obs)?obs:[];
  const num=x=>{const n=parseFloat(String(x??'').replace(',','.'));return isNaN(n)?0:n};
  const fm=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
  if(!ped.length)return null;
  if(!obs.length)return {ok:null,texto:'A observação não lista as telhas — não deu para conferir.'};
  const oPc=obs.reduce((s,o)=>s+num(o.qtd),0),oM=obs.reduce((s,o)=>s+num(o.qtd)*num(o.comprimento),0);
  const m2=ped.some(p=>p.unidade==='m2');
  let pPc=0,pM=0,temPc=false,temM=false,mSemComp=false;
  for(const p of ped){const q=num(p.qtd),c=num(p.comprimento);
    if(p.unidade==='m'){pM+=q;temM=true}
    else if(p.unidade==='pc'){pPc+=q;temPc=true;if(c)pM+=q*c;else mSemComp=true}}
  const f2=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const det=obs.map(o=>`${fm(num(o.qtd))} × ${f2(num(o.comprimento))} m`).join(' + ')+` = ${fm(oPc)} telha(s), ${f2(oM)} m`;
  if(m2&&!temM&&!temPc)return {ok:null,texto:`Pedido em m² — confira à mão. Observação: ${det} = ${fm(oPc)} pç / ${fm(oM)} m.`};
  const res=[];let ok=true;
  if(temM){const b=Math.abs(pM-oM)<0.05;ok=ok&&b;res.push(`metros: pedido ${f2(pM)} m × observação ${f2(oM)} m`)}
  if(temPc&&!temM){const b=pPc===oPc;ok=ok&&b;res.push(`peças: pedido ${fm(pPc)} pç × observação ${fm(oPc)} pç`);
    if(!mSemComp&&pM){const b2=Math.abs(pM-oM)<0.05;ok=ok&&b2;res.push(`metros: pedido ${f2(pM)} m × observação ${f2(oM)} m`)}}
  return {ok,texto:`${ok?'Telhas conferem':'Telhas NÃO conferem'} — ${res.join('; ')}. Observação: ${det}.`};
}
// Loja de saída pelo cabeçalho da nota: BR FERRO E AÇO = Matriz (São Miguel), BR FERRO E AÇO II G = Medianeira, PARISFER = Foz
function lojaDoEmitente(t,cid){
  const x=String(t||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/PARIS\s*FER/.test(x))return 'Foz';
  if(/BR\s*FERRO/.test(x)&&/\bII\s*-?\s*G\b|\bIIG\b/.test(x))return 'Medianeira';
  if(/BR\s*FERRO/.test(x))return 'Matriz';
  const c=String(cid||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/MEDIANEIRA/.test(c))return 'Medianeira';if(/FOZ/.test(c))return 'Foz';if(/SAO MIGUEL/.test(c))return 'Matriz';
  return '';
}
const PROMPT=()=>`Você lê fotos ou prints de tela de pedidos de venda da BR Ferro e Aço, loja de ferro, aço e telhas no oeste do Paraná.
Hoje é ${hoje()} (formato AAAA-MM-DD).
Leia a imagem e responda SOMENTE com um JSON neste formato:
{"cliente":"","codCliente":"","telefone":"","enderecoCabecalho":"","cidadeCabecalho":"","enderecoObservacao":"","cidadeObservacao":"","gps":false,"telhas":"","telhasPedido":[],"telhasObs":[],"itens":"","valor":"","nota":"","data":"","vendedor":"","emitente":"","cidadeEmitente":"","loja":"","obs":""}
Regras:
- obs: copie o texto do campo de OBSERVAÇÃO do pedido, completo.
- codCliente: o código do cliente impresso junto do nome (ex.: "Cliente: 4521 - JOÃO" → "4521"). Só os números. Se não houver código, "". Em cliente coloque só o nome, sem o código.
- enderecoCabecalho / cidadeCabecalho: endereço de entrega que está no cabeçalho do pedido (rua, número, bairro) e a cidade.
- enderecoObservacao / cidadeObservacao: se a observação trouxer um endereço de entrega diferente, preencha aqui (rua, número, bairro, referência) e a cidade. Senão "".
- gps: true se a observação tiver a palavra GPS ou MAPA.
- cidades: use exatamente uma destas: ${CIDADES.join(', ')}. Se for outra, "Outra".
- telhas: só as telhas, uma linha por tipo, com quantidade e medida, ex. "20 telhas galvalume 0,43 x 6,00 m".
- telhasPedido: cada linha de TELHA dos itens do pedido (corpo do pedido, não a observação), como {"descricao":"","qtd":número,"unidade":"pc" ou "m" ou "m2","comprimento":número em metros ou 0}. "unidade" é a unidade da quantidade vendida: "m" se vendida em metros lineares (ML, MT, M), "m2" se em metros quadrados, "pc" se em peças/unidades. Se a descrição tiver o comprimento da peça, coloque em comprimento.
- telhasObs: a lista de telhas (cortes/medidas) escrita na OBSERVAÇÃO, uma entrada por medida, como {"qtd":número de peças,"comprimento":número em metros}. "8X3,00 + 4X2,80" significa 8 telhas de 3,00 m + 4 telhas de 2,80 m (= 35,20 m), vira [{"qtd":8,"comprimento":3},{"qtd":4,"comprimento":2.8}]. "10 de 6,00 + 5 de 4,50" vira [{"qtd":10,"comprimento":6},{"qtd":5,"comprimento":4.5}]. Se a observação não listar telhas, [].
- Números com ponto decimal (4.5), nunca vírgula.
- itens: os demais materiais, um por linha, com quantidade e unidade, ex. "10 br ferro 3/8".
- telefone: só dígitos, com DDD.
- valor: total do pedido em reais, ex. "1234,50".
- nota: número do pedido.
- data: DATA DE ENTREGA em AAAA-MM-DD. Ela costuma estar na OBSERVAÇÃO ("entrega dia 25/11", "entregar 25/11", "previsão"). Se estiver sem ano, use a próxima ocorrência a partir de hoje. "Hoje"/"amanhã" contam. Não use a data de emissão. Se não houver, "".
- vendedor: o nome do vendedor — na nota da BR Ferro e Aço fica no campo "FUNCIONARIO:" (abaixo da CIDADE); também pode aparecer como Vendedor/Vend. Se for igual ou parecido com um destes, escreva exatamente assim: ${vendList().join(', ')}. Se for outro nome, escreva como aparece. Se não houver, "".
- emitente: o nome da EMPRESA que emitiu o pedido, escrito no topo/cabeçalho da nota (ex.: "BR FERRO E ACO", "BR FERRO E AÇO II G", "PARISFER"), copiado exatamente como está, com "II G" se houver.
- cidadeEmitente: a cidade que aparece logo abaixo do nome da empresa emitente (endereço da loja, não do cliente).
- enderecoCabecalho e cidadeCabecalho são do CLIENTE — nunca use o endereço ou a cidade da loja emitente para eles.
- loja: "Matriz", "Medianeira" ou "Foz" se der para saber. Senão "".
Campos que não aparecem ficam "". Não invente dados.`;
$('#foto').onclick=()=>$('#ffoto').click();
$('#ffoto').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)lerFoto(file)};
const podeFoto=()=>podeIncluir()&&!dlg.open&&['lista','rota'].includes(document.body.dataset.v);
document.addEventListener('paste',e=>{if(!podeFoto())return;const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it){e.preventDefault();lerFoto(it.getAsFile())}});
let dc=0;
document.addEventListener('dragenter',e=>{if(podeFoto()&&[...(e.dataTransfer?.types||[])].includes('Files')){dc++;document.body.classList.add('dragging')}});
document.addEventListener('dragleave',()=>{if(--dc<=0){dc=0;document.body.classList.remove('dragging')}});
document.addEventListener('dragover',e=>{if(podeFoto())e.preventDefault()});
document.addEventListener('drop',e=>{if(!podeFoto())return;e.preventDefault();dc=0;document.body.classList.remove('dragging');const file=[...(e.dataTransfer?.files||[])].find(x=>x.type.startsWith('image/'));if(file)lerFoto(file);else toast('Solte uma imagem (foto ou print)')});
async function lerFoto(file){
  if(!podeIncluir())return toast('Seu usuário não tem liberação para incluir pedidos');
  const blob=await reduzir(file);
  pend={blob,url:URL.createObjectURL(blob)};
  abrir(null);
  const m=$('#fmsg');
  if(assets){pend.upload=assets.upload(blob).then(r=>{if(pend)pend.fotoId=r.id}).catch(()=>{})}
  if(!sample){m.textContent='A leitura automática não está disponível aqui. Preencha os dados olhando a foto.';return}
  m.innerHTML='<span class="spin"></span>Lendo o pedido…';
  const meu=pend;
  try{
    const lim=await sample.limits?.();
    if(lim&&!lim.images)throw{message:'sem imagens'};
    let r=await sample.json(PROMPT(),{images:[blob],modelTier:'default'});
    if(pend!==meu||!dlg.open)return;
    r=r||{};
    const tObs=telhasDaObs(r.obs);const conf=conferirTelhas(r.telhasPedido,tObs.length?tObs:r.telhasObs);if(pend){pend.conf=conf;pend.tped=r.telhasPedido||[]}
    if(!r.enderecoObservacao&&endObs(r.obs))r.enderecoObservacao=endObs(r.obs);
    const lojaCab=lojaDoEmitente(r.emitente,r.cidadeEmitente);if(lojaCab)r.loja=lojaCab;if(pend)pend.emitente=[r.emitente,r.cidadeEmitente].filter(Boolean).join(' — ');
    const usaObs=!!r.enderecoObservacao,gps=!!r.gps||/\b(gps|mapa)\b/i.test(r.obs||'');
    {const lido=(r.vendedor||'').trim(),cas=vendCasado(lido);if(cas){r.vendedor=cas;fillVend(cas);avisoVend(null)}else{r.vendedor='';fillVend('');avisoVend(lido)}}
    const v={...r,endereco:usaObs?r.enderecoObservacao:r.enderecoCabecalho,cidade:(usaObs&&r.cidadeObservacao)||r.cidadeCabecalho,fonte:gps?'gps':usaObs?'obs':'cab'};
    let n=0;
    for(const[k,x]of Object.entries(v)){
      const el=f[k];if(!el||x==null||x===''||typeof x==='boolean')continue;
      if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===x||o.text===x))continue;
      if(typeof x==='object')continue;el.value=String(x);n++;
    }
    avisoData(f.data.value);mostrarConf(conf||null);aplicarPadrao(false);
    m.innerHTML=(r.data?`Entrega lida: <b>${esc(r.data.split('-').reverse().join('/'))}</b>.`:'<b>Não achei a data de entrega</b> — informe a data.')+' <b>Escolha a rota.</b>'+(lojaCab?` Cabeçalho: <b>${esc(r.emitente||'')}</b>${r.cidadeEmitente?' ('+esc(r.cidadeEmitente)+')':''} → saída pela loja <b>${esc(lojaNome(lojaCab))}</b>.`:' <span class="warn">Não identifiquei a empresa do cabeçalho — confira a loja.</span>')+
      ` Endereço ${usaObs?'da <b>observação</b>':'do <b>cabeçalho</b>'}.`+(gps?' <b>Pedido com GPS/Mapa:</b> cole a localização do grupo "mapas BR Ferro e Aço".':'')+' Confira e toque em Salvar.'+(conf?`<br><span class="${conf.ok===false?'warn':conf.ok?'gpsok':'num'}" style="display:inline-block;margin-top:6px;white-space:normal">${esc(conf.texto)}</span>`:'');
    if(gps)f.localGps.focus();else f.rota.focus();
    {const d=acharDuplicado(Object.fromEntries(new FormData(f)));if(d)mostrarDup(d)}
    if(!r?.data)f.data.focus();
  }catch(err){
    if(pend!==meu)return;
    m.textContent=err?.code==='rate_limited'?'Muitas leituras seguidas. Aguarde um pouco ou preencha à mão.':err?.code==='not_granted'?'Leitura automática não autorizada. Preencha à mão olhando a foto.':'Não consegui ler a foto. Preencha à mão olhando a foto.';
  }
}
