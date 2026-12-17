/* Rotas, modo entrega, clientes salvos e endereços padrão */
/* ---------- ROTAS (estilo planejador de rotas) ---------- */
let rStat=null,rTab='rotas',rSel=null,rAnt=false,rFiltro='',clientes=[],cq='';
const VEICULOS_PADRAO=['ARD-1665 · Mercedes-Benz Atego 1418 (2008)','AHN-4742 · VW/Mercedes-Benz (1998)','AJF-7852 · Mercedes-Benz 1215 (2000)','NJM-9253 · GM Celta 1.0 LT (2012)','HMA-7138 · Fiat Strada Fire Flex (2011)','INU-1G39 · Mercedes-Benz Atego 1718 (2007)','BBC-6I26 · Chevrolet Montana (2017)','ARX-5C87 · VW 13189 (2010)','ATM-1B92 · Fiat Strada (2011)'];
let rotasInfo={},abrirCad=false;
CAD.veiculos.padrao=VEICULOS_PADRAO;
const veiculosLista=()=>listaCad('veiculos');
const sOf=p=>Math.max(1,parseInt(p?.saida)||1);
const rKey=(n,d,s)=>(n+'_'+d+((+s||1)>1?'_s'+(+s):'')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/g,'-');
const infoRota=(n,d,s)=>rotasInfo[rKey(n,d,s)]||{};
// saídas existentes de uma rota num dia (pedidos + saídas criadas vazias)
function saidasDe(nome,data){const v=new Set([1]);for(const p of todosPedidos)if(p.rota===nome&&p.data===data&&p.status!=='cancelado')v.add(sOf(p));
  for(const d of Object.values(rotasInfo))if(d.nome===nome&&d.data===data&&d.saida>1&&d.criada&&!d.removida)v.add(+d.saida);return [...v].sort((a,b)=>a-b)}
const rotSaida=(nome,data,s)=>((+s||1)>1||saidasDe(nome,data).length>1)?` · ${s||1}ª saída`:'';
const paradasSel=base=>paradasRota(rSel.nome,rSel.data,base,rSel.saida);
const placa=v=>String(v||'').split(' · ')[0];
function selOpts(lista,v,novo){if(v&&!lista.includes(v))lista=[v,...lista];return `<option value="">— escolher —</option>${lista.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}<option value="__novo">${novo}</option>`}
async function salvarInfoRota(campos){
  if(bloqueado())return renderRota();
  const k=rKey(rSel.nome,rSel.data,rSel.saida),d={...infoRota(rSel.nome,rSel.data,rSel.saida),nome:rSel.nome,data:rSel.data,saida:rSel.saida||1,...campos,atualizado:new Date().toISOString()};
  rotasInfo={...rotasInfo,[k]:d};
  if(db){try{await db.collection('rotasdia').doc(k).set(d)}catch(e){toast('Não foi possível salvar')}}
  renderRota();
}
const SAIDA_PADRAO={Matriz:'Avenida Iguaçu, 1728, São Miguel do Iguaçu - PR'};
const LOJAS=['Matriz','Medianeira','Foz'];
const lojaNome=l=>l==='Matriz'?'Matriz (São Miguel do Iguaçu)':l;
function lojaDaRota(ls){const p0=ls&&ls[0];if(p0&&p0.rota&&p0.data){const l=(rotasInfo[rKey(p0.rota,p0.data,sOf(p0))]||{}).lojaSaida;if(l)return l}
  if(p0&&p0.rota&&p0.data){const full=paradasRota(p0.rota,p0.data,todosPedidos,sOf(p0));if(full.length)return lojaAuto(full)}
  return lojaAuto(ls)}
function lojaAuto(ls){const c={};for(const p of ls){const l=rdE(p)===2&&p.redesp.loja?p.redesp.loja:p.loja;if(l)c[l]=(c[l]||0)+1}return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'Matriz'}
const saidaLoja=l=>(lojasEnd['saida_'+l]||SAIDA_PADRAO[l]||lojasEnd.saida||'');
const origem=ls=>{ls=ls||(rSel?paradasSel():[]);const r=ls.find(p=>rdE(p)===2);if(r&&!r.redesp.loja&&r.redesp.gpsPonto)return r.redesp.gpsPonto;if(r&&!r.redesp.loja&&r.redesp.ponto)return r.redesp.ponto+(r.redesp.cidade?', '+r.redesp.cidade:'')+(/\bPR\b/.test(r.redesp.ponto)?'':' - PR');return saidaLoja(lojaDaRota(ls))};
const dBRc=d=>d?d.split('-').reverse().join('/'):'';
const per=p=>0;
function fillMvSd(){
  const r=$('#mvRota')?.value,d=$('#mvData')?.value,el=$('#mvSd');if(!el||!r||!d)return;
  const mesma=r===rSel.nome&&d===rSel.data,ex=saidasDe(r,d).filter(x=>!(mesma&&x===(rSel.saida||1))),ocup=x=>paradasRota(r,d,todosPedidos,x).length;
  const todas=[...saidasDe(r,d),...Object.values(rotasInfo).filter(i=>i.nome===r&&i.data===d).map(i=>+i.saida||1)],nova=Math.max(0,...todas)+1;
  const livre1=!mesma&&!ocup(1);
  el.innerHTML=(livre1?`<option value="1">1ª saída</option>`:'')+ex.filter(x=>!(livre1&&x===1)).map(x=>`<option value="${x}">Juntar à ${x}ª saída (${ocup(x)} pedido(s))</option>`).join('')+`<option value="${nova}">${nova}ª saída (nova)</option>`;
  el.value=livre1?'1':String(nova);const b=$('#mvOk');if(b){b.dataset.c='';b.textContent='Mover'}
}
function novaSaida(){return Math.max(...saidasDe(rSel.nome,rSel.data),...Object.values(rotasInfo).filter(d=>d.nome===rSel.nome&&d.data===rSel.data).map(d=>+d.saida||1))+1}
function rotasDias(){
  const g={};
  for(const p of pedidos){if(!p.rota||!p.data||p.status==='cancelado')continue;(g[p.rota+'|'+p.data+'|'+sOf(p)]||={nome:p.rota,data:p.data,saida:sOf(p),ls:[]}).ls.push(p)}
  if(!eu.perms)for(const d of Object.values(rotasInfo))if(d.saida>1&&d.criada&&!d.removida&&d.nome&&d.data)g[d.nome+'|'+d.data+'|'+d.saida]||={nome:d.nome,data:d.data,saida:+d.saida,ls:[]};
  return Object.values(g);
}
const chaveEnd=p=>{if(!p.endereco&&!coordsDe(p.localGps)&&!p.localGps)return 'id:'+p.id;return String(endOf(p)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(n|no|nº|numero)\b\.?/g,'').replace(/[^a-z0-9.-]/g,'')};
function efetivos(ls,base){const m={};ls.forEach((p,i)=>{const k=chaveEnd(p);m[k]=Math.min(m[k]??Infinity,base(p,i))});return ls.map((p,i)=>m[chaveEnd(p)])}
function paradasRota(nome,data,base,saida){
  const sv=+saida||1,src=(!base||base===pedidos)?pedidos.concat(todosPedidos.filter(p=>p.avulsa)):base,ls=src.filter(p=>p.rota===nome&&p.data===data&&sOf(p)===sv&&p.status!=='cancelado');
  const ef=new Map(efetivos(ls,p=>p.rotaOrdem??999).map((v,i)=>[ls[i],v]));
  ls.sort((a,b)=>ef.get(a)-ef.get(b)||(a.rotaOrdem??999)-(b.rotaOrdem??999)||per(a)-per(b)||CIDADES.indexOf(a.cidade)-CIDADES.indexOf(b.cidade)||a.numero-b.numero);
  const g=new Map();for(const p of ls){const k=chaveEnd(p);if(!g.has(k))g.set(k,[]);g.get(k).push(p)}
  return [...g.values()].flat();
}
const semLocal=p=>coordsDe(p.localGps)?false:ehGps(p)?!p.localGps:!endEntrega(p);
function gmapsLinks(pts,o){
  pts=pts.filter((x,i)=>pts.indexOf(x)===i);
  const seq=o?[o,...pts]:pts,parts=[];
  if(!pts.length)return '';
  if(seq.length===1)parts.push(seq);else for(let i=0;i<seq.length-1;i+=10)parts.push(seq.slice(i,i+11));
  return parts.map((s,i)=>`<a class="btn" href="https://www.google.com/maps/dir/?api=1&travelmode=driving${s.length>1?'&origin='+encodeURIComponent(s[0]):''}&destination=${encodeURIComponent(s[s.length-1])}${s.length>2?'&waypoints='+encodeURIComponent(s.slice(1,-1).join('|')):''}" target="_blank" rel="noopener">Google Maps${parts.length>1?` ${i+1}/${parts.length}`:''}</a>`).join('');
}
// totais do dia ao lado da data: paradas (pedidos) e paradas concluídas, somando todas as rotas do dia
const totDia=rr=>{let pa=0,pe=0,fe=0;for(const x of rr){pa+=nParadas(x.ls);pe+=x.ls.filter(p=>!p.avulsa).length;fe+=paradasFeitas(x.ls)}
  return `<span class="rdtot">${pa} parada${pa===1?'':'s'}${pe!==pa?` (${pe} pedido${pe===1?'':'s'})`:''} · ${fe} concluída${fe===1?'':'s'}${pa?` · ${Math.round(fe/pa*100)}%`:''}</span>`};
const nParadas=ls=>ls.length?new Set(numParadas(ls)).size:0;
// parada concluída = todos os pedidos daquele endereço entregues
const paradasFeitas=ls=>{const g={};ls.forEach(p=>{const k=chaveEnd(p);g[k]=(g[k]??true)&&p.status==='entregue'});return Object.values(g).filter(Boolean).length};
const txtFeitas=ls=>{const f=paradasFeitas(ls);return `${f} parada${f===1?'':'s'} concluída${f===1?'':'s'}`};
const txtParadas=ls=>{const np=nParadas(ls);return `${np} parada${np===1?'':'s'}${np!==ls.length?` (${ls.length} pedidos)`:''}`};
function renderRota(){
  const h=hoje(),fut=rotasDias().filter(r=>r.data>=h),ls=fut.flatMap(r=>r.ls);
  $('#rstats').innerHTML=[['paradas',fut.reduce((a,r)=>a+nParadas(r.ls),0),'paradas a partir de hoje'],['rotas',fut.length,'rotas programadas'],['entregues',ls.filter(p=>p.status==='entregue').length,'entregues'],['semloc',ls.filter(semLocal).length,'sem endereço/GPS']]
    .map(([k,n,l])=>`<button class="stb${k==='semloc'&&n?' alerta':''}" data-stat="${k}" aria-pressed="${rStat===k&&rTab==='rotas'}"><b>${n}</b><span>${l}</span></button>`).join('');
  for(const b of document.querySelectorAll('#rtabs [data-rt]'))b.setAttribute('aria-pressed',b.dataset.rt===rTab);
  if((rTab==='clientes'||rTab==='padrao'||rTab==='mapa')&&eu.perms)rTab='rotas';
  if(rTab==='clientes')return renderClientes();
  if(rTab==='padrao')return renderPadrao();
  if(rTab==='mapa')return renderMapaGeral();
  if(rStat&&rStat!=='rotas'&&!rSel)return renderStat(ls);
  if(rSel)return renderRotaDet();
  const cadAberto=abrirCad;abrirCad=false;
  const rs0=rotasDias().filter(r=>rAnt?r.data<h:r.data>=h);
  const comPed=[...new Set(rs0.filter(r=>r.ls.length).map(r=>r.nome))].sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base',numeric:true}));
  if(rFiltro&&!comPed.includes(rFiltro))rFiltro='';
  const rs=rs0.filter(r=>!rFiltro||r.nome===rFiltro).sort((a,b)=>rAnt?b.data.localeCompare(a.data):a.data.localeCompare(b.data)||ordAlfa(a.nome,b.nome)||a.saida-b.saida);
  const semRota=pedidos.filter(p=>!p.rota&&!['entregue','cancelado'].includes(p.status)).length;
  $('#rbody').innerHTML=`
    <div class="rhead somaster">
      ${LOJAS.map(l=>`<label class="orig">Saída das rotas da loja ${esc(lojaNome(l))}<input data-saida="${l}" placeholder="${esc(SAIDA_PADRAO[l]||'Rua, número, cidade - PR')}" value="${esc(lojasEnd['saida_'+l]||SAIDA_PADRAO[l]||'')}"></label>`).join('')}
    </div>
    <div class="ract">
      <button class="btn" id="rant">${rAnt?'Ver próximas rotas':'Ver rotas anteriores'}</button>
    </div>
    <label class="rfiltro">Ver rota<select id="rfiltro"><option value="">Todas as rotas (${rs0.length})</option>${comPed.map(n=>{const q=rs0.filter(r=>r.nome===n&&r.ls.length);return `<option value="${esc(n)}" ${n===rFiltro?'selected':''}>${esc(n)} — ${q.length} saída(s), ${q.reduce((a,r)=>a+r.ls.length,0)} pedido(s)</option>`}).join('')}</select></label>
    <div id="rnovaBox" hidden class="box" style="display:none"><label>Nome da nova rota<input id="rnovaNome" placeholder="Ex.: CASCAVEL" autocapitalize="characters"></label><button class="btn pri" id="rnovaOk">Criar rota</button><p class="meta" style="margin:0">A rota fica disponível no campo "Rota" ao enviar um pedido.</p></div>
    ${semRota?`<p class="msg err">${semRota} pedido(s) em aberto sem rota. Edite o pedido para escolher a rota.</p>`:''}
    <div class="list rlist">${rFiltro?`<p class="meta" style="margin:0;grid-column:1/-1">Mostrando só a rota <b>${esc(rFiltro)}</b> · <button type="button" class="lnk" id="rfLimpa">ver todas</button></p>`:''}${rs.length?rs.map((r,ri)=>{const cab=ri&&rs[ri-1].data===r.data?'':`<h3 class="rdia">${r.data===h?'Hoje · ':''}${new Date(r.data+'T12:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})}${totDia(rs.filter(x=>x.data===r.data))}</h3>`;const ent=r.ls.filter(p=>p.status==='entregue').length,sl=r.ls.filter(semLocal).length,pct=r.ls.length?Math.round(paradasFeitas(r.ls)/nParadas(r.ls)*100):0;
      return cab+`<button class="card rcard" data-open="${esc(r.nome)}|${r.data}|${r.saida||1}" style="--c:var(--amber)">
        <div class="row"><span class="cli">${esc(r.nome)}${esc(rotSaida(r.nome,r.data,r.saida))}</span><span class="num">${r.data===h?'Hoje':esc(dBRc(r.data))}</span></div>
        <div class="meta">${(()=>{const inf=infoRota(r.nome,r.data,r.saida);return inf.veiculo||inf.motorista?`${inf.veiculo?esc(placa(inf.veiculo)):''}${inf.veiculo&&inf.motorista?' · ':''}${inf.motorista?esc(inf.motorista):''}`:'<span class="warn">Sem veículo/motorista</span>'})()} · ${(()=>{const q=r.ls.find(p=>rdE(p)===2&&!p.redesp.loja);return q?'redespacho '+esc(q.redesp.ponto):esc(r.ls.length?lojaDaRota(r.ls):(infoRota(r.nome,r.data,r.saida).lojaSaida||'Matriz'))})()}</div>
        <div class="meta">${txtParadas(r.ls)} · ${paradasFeitas(r.ls)} concluída${paradasFeitas(r.ls)===1?'':'s'}${sl?` · <span class="warn">${sl} sem endereço/GPS</span>`:''}</div>
        <div class="pbar"><i style="width:${pct}%"></i></div></button>`}).join(''):`<p class="empty" style="grid-column:1/-1">${rAnt?'Nenhuma rota anterior.':'Nenhuma rota programada. Envie um pedido e escolha a rota e a data.'}</p>`}</div>
    <div class="ract"><button class="btn" id="irCad">Cadastros: veículos, motoristas e rotas →</button></div>`;
}
document.addEventListener('change',e=>{if(e.target.id==='rfiltro'){rFiltro=e.target.value;renderRota()}});
// quem só vê os próprios pedidos numera as entregas pela rota inteira (lida no servidor, sem dados dos outros clientes)
const rotaCompleta={};
function baseNumeracao(nome,data){
  if(!soProprios()||!window.sbAuth?.rotaParadas)return todosPedidos;
  const k=nome+'|'+data,c=rotaCompleta[k];
  if(!c||Date.now()-c.t>20000){rotaCompleta[k]={t:Date.now(),ls:c?.ls||null};
    sbAuth.rotaParadas(nome,data).then(r=>{rotaCompleta[k]={t:Date.now(),ls:r.map(x=>({...x,saida:x.saida}))};if(rSel&&rSel.nome===nome&&rSel.data===data)renderRota()}).catch(()=>{})}
  const ls=rotaCompleta[k].ls;if(!ls)return todosPedidos;
  const meus=new Map(todosPedidos.map(p=>[p.id,p]));return ls.map(x=>meus.get(x.id)||x);
}
function renderRotaDet(){
  const {nome,data}=rSel,sd=rSel.saida||1,ls=paradasSel(),ab=ls.filter(p=>p.status!=='entregue'),full=paradasSel(baseNumeracao(nome,data)),nf=numParadas(full),nums=ls.map(p=>nf[full.findIndex(q=>q.id===p.id)]);
  const sds=saidasDe(nome,data);queueMicrotask(fillMvSd);
  if(!ls.length&&!(sd>1&&sds.includes(sd))){if(sd>1){rSel={nome,data,saida:1};return renderRotaDet()}rSel=null;return renderRota()}
  const lj=ls.length?lojaDaRota(ls):(infoRota(nome,data,sd).lojaSaida||lojaAuto(paradasRota(nome,data,todosPedidos))),o=saidaLoja(lj);
  const vNum=x=>{let t=String(x??'').replace(/[^\d,.-]/g,'');if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');const n=parseFloat(t);return isNaN(n)?0:n};
  const vTot=x=>eu.perms?'':' · '+paradasRota(nome,data,todosPedidos,x).reduce((a,p)=>a+vNum(p.valor),0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const barra=`<div class="sdbar">${sds.map(x=>{const inf=infoRota(nome,data,x),n=paradasRota(nome,data,todosPedidos,x).length;return `<button type="button" class="sdb" data-sd="${x}" aria-pressed="${x===sd}"><b>${x}ª saída</b><span>${inf.veiculo?esc(placa(inf.veiculo)):'sem veículo'} · ${n} pedido(s)${vTot(x)}</span></button>`}).join('')}${eu.perms?'':`<button type="button" class="sdb novo" id="sdNova"><b>+ Nova saída</b><span>mesma rota e dia</span></button>`}</div>`;
  const mini=`<aside class="rmini"><details open><summary><b>Ordem de entrega</b><span class="num">${ls.length} pedido(s)<span class="rkm">${kmRotaTxt(ls,nums)}</span></span></summary>
    <p class="meta" style="margin:4px 0 8px">Arraste o número para mover, ou toque nele e digite a posição.</p>
    <ol class="stops mini">${ls.map((p,i)=>`<li class="ord ${p.status==='entregue'?'done':''}${entParc(p)?' parc':''}"><button class="ordn" data-ord="${i}" aria-label="Entrega ${nums[i]} — mudar ordem">${nums[i]}</button><button type="button" class="minome" data-ped="${p.id}" title="Abrir pedido"><b>${esc(p.cliente)}</b>${semPontoMapa(p)?'<span class="semmapa">⚠ Não aparece no mapa</span>':''}<span class="num">${p.avulsa?'📍 Parada avulsa'+(p.obs?' · '+esc(p.obs):''):'#'+p.numero+(p.nota?' · Nº '+esc(p.nota):'')}</span></button>${p.avulsa&&!eu.perms?`<button type="button" class="linkbtn" data-avrem="${p.id}" style="font-size:12px">✕ Remover parada</button>`:''}<span>${coordsDe(p.localGps)&&rdE(p)!==1?'GPS '+esc(coordsDe(p.localGps))+(cidEnt(p)?' · '+esc(cidEnt(p)):''):endEntrega(p)?esc([endEntrega(p),cidEnt(p)].filter(Boolean).join(' · ')):'<span class="warn">Sem endereço/GPS</span>'}</span>${seloRet(p)}${seloDup(p)}${seloRedesp(p)}${p.status!=='entregue'&&!p.avulsa&&!soProprios()&&!soLeitura()?`<button type="button" class="rdbtn" data-rd="${p.id}">${rdE(p)===2?'Editar 2ª etapa':rdE(p)===1?'Editar redespacho':'↪ Redespacho'}</button>`:''}</li>`).join('')}</ol>${eu.perms?'':`<div class="avbox"><button type="button" class="btn" id="avNovo" style="width:100%;margin-top:8px">📍 Inserir endereço avulso</button>
      <form id="avForm" hidden class="avform"><label>Nome do local<input name="nome" required placeholder="Ex.: Posto Ipiranga, Casa do João, Fornecedor X"></label>
      <label>Endereço<input name="endereco" placeholder="Rua, número, bairro"></label>
      <div class="g2"><label>Cidade<input name="cidade" list="avCids" placeholder="Cidade"></label><label>GPS (opcional)<input name="gps" placeholder="-25.35, -54.24"></label></div>
      <datalist id="avCids">${CIDADES.map(c=>`<option>${esc(c)}</option>`).join('')}</datalist>
      <label>O que fazer nesse endereço<textarea name="obs" rows="3" required placeholder="Ex.: buscar 2 rolos de lona; deixar nota fiscal; recolher cheque"></textarea></label>
      <div class="ract"><button type="button" class="btn" id="avDel" hidden style="color:var(--red,#d33);margin-right:auto">🗑 Excluir parada</button><button type="button" class="btn" id="avX">Cancelar</button><button class="btn pri" id="avOk">Adicionar à rota</button></div></form></div>`}</details></aside>`;
  $('#rbody').innerHTML=`
    <div class="ract"><button class="btn" id="rvolta">← Rotas</button></div>
    <div class="rdet">${mini}${mapaVivo(ls,nums)}<div class="rmain">
    <section class="rg"><h2 id="rTit">${esc(nome)}${esc(rotSaida(nome,data,sd))}${eu.perms?'':'<button type="button" class="linkbtn" id="rRen" title="Trocar a rota ou criar uma nova" style="font-size:14px">✎ Alterar rota</button>'}<small>${data===hoje()?'Hoje':esc(dBRc(data))} · ${txtParadas(ls)} · ${txtFeitas(ls)}</small></h2>
    ${barra}
    ${!ls.length?`<p class="msg">Esta saída ainda não tem pedidos. Use "Incluir pedidos nesta rota" abaixo, ou mova pedidos de outra saída pelo campo "Saída" de cada pedido.${eu.perms?'':' <button type="button" class="linkbtn" id="sdExcluir">Excluir esta saída</button>'}</p>`:''}
    ${(()=>{const inf=infoRota(nome,data,sd);if(eu.perms)return `<div class="g2 vfixo" style="margin:10px 0 4px"><div><span class="num">Veículo</span><b>${esc(inf.veiculo||'Não definido')}</b></div><div><span class="num">Motorista</span><b>${esc(inf.motorista||'Não definido')}</b></div></div>`;return `<div class="g2" style="margin:10px 0 4px">
      <label>Veículo<select id="rveic">${selOpts(veiculosLista(),inf.veiculo,'+ Adicionar veículo')}</select></label>
      <label>Motorista<select id="rmot">${selOpts(listaCad('motoristas'),inf.motorista,'+ Adicionar motorista')}</select></label>
      <label id="rnovoL" class="full" hidden style="grid-column:1/-1"><span id="rnovoT"></span><span style="display:flex;gap:8px"><input id="rnovoV" style="flex:1"><button class="btn pri" id="rnovoOk" type="button">Salvar</button></span></label>
    </div>`})()}
    ${(()=>{const k=rKey(nome,data,sd),ms=(rotasInfo[k]||{}).midias||[];return `<div class="carga somaster"><div class="row"><b>Carga</b><span class="num">${ms.length?ms.length+' foto(s)/vídeo(s)':'sem fotos/vídeos'}</span></div>
      ${galeria(ms,'r:'+k)}
      <button class="btn pri" data-mid="r:${k}" style="margin-top:8px">Foto/vídeo da carga</button></div>`})()}
    <div class="carga somaster" id="mvBox"><div class="row"><b>Alterar nome da rota e data</b><span class="num">${ab.length} pedido(s) não entregue(s) desta saída</span></div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:8px;align-items:end">
        <label style="flex:1 1 160px;margin:0">Rota<select id="mvRota">${[...new Set([...rotasLista(),nome])].map(r=>`<option ${r===nome?'selected':''}>${esc(r)}</option>`).join('')}</select></label>
        <label style="flex:1 1 140px;margin:0">Data<input type="date" id="mvData" value="${data}"></label>
        <label style="flex:1 1 160px;margin:0">Saída<select id="mvSd"></select></label>
        <button class="btn pri" id="mvOk" type="button">Mover</button></div>
      <p class="meta" style="margin:6px 0 0">Leva os pedidos ainda não entregues, com veículo, motorista, loja de saída e ordem de entrega. Pedidos já entregues ficam no dia em que foram entregues.</p></div>
    <div class="carga stall"><div class="row"><b>Alterar status de todos os pedidos da rota</b><span class="num">${ls.length} pedido(s)</span></div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap"><select id="rstSel" style="flex:1 1 200px"><option value="">— escolher status —</option>${ST.map(x=>`<option value="${x.k}">${esc(x.n)}</option>`).join('')}${ls.some(p=>rdE(p)===1)?'<option value="redespacho">Redespacho — entregue na 1ª etapa</option>':''}</select><button class="btn pri" id="rstOk" type="button">Aplicar a todos</button></div></div>
    <div class="carga incl"><div class="row"><b>Incluir pedidos nesta rota</b><span class="num">digite um ou mais números</span></div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap"><input id="inclNum" inputmode="numeric" autocomplete="off" placeholder="Ex.: 1045 375617 1050" style="flex:1 1 200px"><button class="btn pri" id="inclOk" type="button">Incluir pedidos</button></div>
      <div id="inclLog" style="display:grid;gap:6px;margin-top:8px"></div></div>
    <div class="ract somaster">
      <button class="btn pri" id="rmapa">Mapa da sequência</button>
      ${ab.length?`<button class="btn ok" id="rdrive">▶ Modo entrega</button>`:''}
      ${ls.length>1?`<button class="btn" id="rotim">Organizar ordem</button>`:''}
      ${gmapsLinks(ab.filter((p,i)=>ab.findIndex(q=>chaveEnd(q)===chaveEnd(p))===i).map(endOf).filter(Boolean),o)}
      ${downloads?`<button class="btn" id="rcsv">Baixar planilha</button>`:''}
      <button class="btn" id="rcp">Copiar lista</button>
    </div>
    <ol class="stops">${o?`<li class="start"><div class="row" style="align-items:center"><b>Saída — loja</b>${eu.perms?`<b>${esc(lojaNome(lj))}</b>`:`<select id="rsaida" aria-label="Loja de saída">${LOJAS.map(l=>`<option value="${l}" ${l===lj?'selected':''}>${esc(lojaNome(l))}</option>`).join('')}</select>${infoRota(nome,data,sd).lojaSaida?'':'<span class="num">(automática)</span>'}`}</div><div class="meta">${esc(o)}</div></li>`:''}${ls.map((p,i)=>{const wa=waOf(p.telefone),gp=usaGps(p);return `<li class="${p.status==='entregue'?'done':''}${entParc(p)?' parc':''} ord"><button class="ordn" data-ord="${i}" title="Arraste para mudar a ordem (solte sobre outro número para o mesmo endereço)" aria-label="Entrega ${nums[i]} — mudar ordem">${nums[i]}</button>
      <div style="--c:${stOf(p.status).c}">${stepper(p)}</div>${p.fotoId?`<span class="thumbw" data-z="${esc(p.fotoId)}"><img class="thumb" src="${imgOf(p.fotoId)}" alt="Cópia do pedido" loading="lazy"></span>`:''}
      ${numHtml(p)}<div class="cli c0cli">${esc(p.cliente)}</div>
      ${seloParcial(p)}${seloRet(p)}${seloDup(p)}${seloRedesp(p)}${ligados(p)}${entregaAntesEnvio(p)?`<div class="meta warn">⚠ Entrega anterior ao envio do pedido (${esc(dBRc(dataEnvio(p)))}).</div>`:''}
      <div class="meta">${gp?(coordsDe(p.localGps)||p.localGps?`GPS: ${esc(endOf(p))}`:'<span class="warn">GPS/Mapa sem localização</span>'):esc(endEntrega(p)||'Sem endereço')} · ${esc(p.cidade)} · <span class="st" style="--c:${stOf(p.status).c}">${stOf(p.status).n}</span></div>
      ${!eu.perms&&p.telhas?`<div class="meta" style="white-space:pre-wrap"><b>Telhas:</b> ${esc(p.telhas)}</div>`:''}
      ${!eu.perms&&p.confTelhas?`<div style="margin:6px 0"><span class="${p.confTelhas.ok===false?'warn':p.confTelhas.ok?'gpsok':'num'}" style="white-space:normal;border-radius:10px;display:inline-block;padding:6px 10px">${esc(p.confTelhas.texto)}</span></div>`:''}
      ${!eu.perms&&p.itens?`<div class="meta" style="white-space:pre-wrap">${esc(p.itens)}</div>`:''}
      ${!eu.perms&&p.obs?`<div class="meta">Obs.: ${esc(p.obs)}</div>`:''}
      ${galeria(p.midias,'p:'+p.id)}
      <div class="mv">
        ${p.status!=='entregue'?`<button class="btn ok" data-ent="${p.id}">✓ Entregue</button>`:''}
        ${wa?`<a class="btn" href="${CRM}" target="_blank" rel="noopener" data-tel="${esc(p.telefone||'')}">WhatsApp</a>`:''}
        <a class="btn" href="${esc(mapOf(p))}" target="_blank" rel="noopener">Mapa</a>
        <button class="btn" data-mid="p:${p.id}">Foto/vídeo do pedido</button>
        <button class="btn" data-ed="${p.id}">Editar</button>
        ${eu.perms?'':`<label class="sdmv">Saída<select data-mvs="${p.id}">${sds.map(x=>`<option value="${x}" ${x===sd?'selected':''}>${x}ª</option>`).join('')}<option value="nova">+ nova</option></select></label>`}
        <button class="btn" data-up="${i}" ${i?'':'disabled'} aria-label="Subir">↑</button>
        <button class="btn" data-dn="${i}" ${i<ls.length-1?'':'disabled'} aria-label="Descer">↓</button>
      </div></li>`}).join('')}</ol></section>
    <p class="meta">A ordem pode ser ajustada com ↑ ↓. "Organizar ordem" é uma estimativa por cidade, bairro e período — o trajeto e a distância reais aparecem no Google Maps.</p></div></div>`;
}
function numParadas(ls){
  const v=efetivos(ls,(p,i)=>p.rotaOrdem??(1000+i)),out=[];let n=0;
  ls.forEach((p,i)=>{const j=ls.findIndex((q,jj)=>jj<i&&chaveEnd(q)===chaveEnd(p));out.push(j>=0?out[j]:++n)});
  return out;
}
async function gravarValores(ls,vals,mov){
  if(mov!=null){const k=chaveEnd(ls[mov]);ls.forEach((p,j)=>{if(chaveEnd(p)===k)vals[j]=vals[mov]})}
  vals=efetivos(ls,(p,i)=>vals[i]);
  const d=[...new Set(vals)].sort((a,b)=>a-b);
  for(let i=0;i<ls.length;i++){const nv=d.indexOf(vals[i]);if(ls[i].rotaOrdem!==nv){const p={...ls[i],rotaOrdem:nv};if(!col)ls[i].rotaOrdem=nv;await salvar(p)}}
  renderRota();
}
async function incluirNaRota(){
  if(bloqueado())return;
  const {nome,data}=rSel,sd=rSel.saida||1,nums=$('#inclNum').value.split(/[\s,;]+/).filter(Boolean);if(!nums.length)return $('#inclNum').focus();
  const out=[];let maxO=Math.max(999,...paradasSel().map(p=>p.rotaOrdem??-1));
  for(const n of nums){
    const p=acharPedido(n);
    if(!p){out.push(`<p class="msg err">Nº ${esc(n)}: pedido não encontrado.</p>`);continue}
    if(p.status==='cancelado'){out.push(`<p class="msg err">#${p.numero} — ${esc(p.cliente)} está cancelado.</p>`);continue}
    if(p.rota===nome&&p.data===data&&sOf(p)===sd){out.push(`<p class="msg">#${p.numero} — ${esc(p.cliente)} já está nesta rota.</p>`);continue}
    {const d2=dupsDe(p).filter(x=>x.rota&&!(x.rota===nome&&x.data===data&&sOf(x)===sd));if(d2.length){out.push(`<p class="msg err">Nº ${esc(p.nota)} — ${esc(p.cliente)}: este pedido também está ativo como ${d2.map(x=>esc(ondeEsta(x))).join(' e ')}. Um pedido só pode estar em uma rota — cancele a cópia repetida antes.</p>`);continue}}
    const eraRetira=false;
    const antes=p.rota?`${p.rota}${rotSaida(p.rota,p.data,sOf(p))} ${dBRc(p.data)||''}`.trim():'';
    const q={...p,rota:nome,data,saida:sd,rotaOrdem:++maxO,atualizado:new Date().toISOString()};
    log(q,`Incluído na rota ${nome}${rotSaida(nome,data,sd)} de ${dBRc(data)}${antes?' (estava em '+antes+')':''}`);
    out.push(await salvar(q)?`<p class="msg ok">✓ #${p.numero} — ${esc(p.cliente)} incluído${antes?` (saiu de ${esc(antes)})`:''}${eraRetira?' — estava como "Retira na loja", agora é entrega':''}.</p>`:`<p class="msg err">#${p.numero}: não foi possível salvar.</p>`);
  }
  const log2=out.join('');renderRota();$('#inclLog').innerHTML=log2;$('#inclNum').focus();
}
async function gravarOrdem(ls){
  for(let i=0;i<ls.length;i++){if(ls[i].rotaOrdem!==i){const p={...ls[i],rotaOrdem:i};if(!col)ls[i].rotaOrdem=i;await salvar(p)}}
  renderRota();
}
async function organizar(btn){
  const ls=paradasSel();let ordem=null;
  btn.disabled=true;
  if(sample){
    btn.innerHTML='<span class="spin"></span>Organizando…';
    try{
      const r=await sample.json(`Você organiza rotas de entrega de caminhão no oeste do Paraná (Foz do Iguaçu, Santa Terezinha de Itaipu, São Miguel do Iguaçu, Medianeira, Matelândia, Céu Azul, Ramilândia, Serranópolis do Iguaçu, Itaipulândia, Missal, Santa Helena).
Saída: ${origem(ls)||'loja '+lojaDaRota(ls)}.
Monte a ordem de visita que minimiza a distância dirigida. Regras: agrupe por cidade e bairro; siga o caminho natural pela BR-277 entre cidades. Coordenadas, quando houver, valem mais que o nome da rua.
Entregas (JSON): ${JSON.stringify(ls.map(p=>({id:p.id,endereco:endOf(p),cidade:p.cidade})))}
Responda SOMENTE com JSON: {"ordem":["id1","id2",...]} contendo todos os ids exatamente uma vez.`,{modelTier:'default'});
      if(Array.isArray(r?.ordem))ordem=r.ordem;
    }catch(e){toast('Não consegui otimizar; usei período e cidade')}
  }
  let novo=ordem?ordem.map(id=>ls.find(p=>p.id===id)).filter(Boolean):[];
  novo=novo.filter((p,i)=>novo.indexOf(p)===i);for(const p of ls)if(!novo.includes(p))novo.push(p);
  if(!ordem)novo.sort((a,b)=>per(a)-per(b)||CIDADES.indexOf(a.cidade)-CIDADES.indexOf(b.cidade));
  await gravarOrdem(novo);toast('Ordem organizada');
}
const csvCel=v=>`"${String(v??'').replace(/"/g,'""').replace(/\n/g,' / ')}"`;
function csvDe(nome,ls){
  const head=['Nome','Endereço','Cidade','Estado','Telefone','Pedido','Telhas','Materiais','Observação'];
  return '﻿'+[head,...ls.map(p=>[p.cliente,endOf(p),coordsDe(p.localGps)?'':p.cidade,coordsDe(p.localGps)?'':'PR',p.telefone,'#'+p.numero+(p.nota?' / Nº '+p.nota:''),p.telhas,p.itens,p.obs])].map(r=>r.map(csvCel).join(',')).join('\r\n');
}
$('#rtabs').onclick=e=>{const b=e.target.closest('[data-rt]');if(b){if((b.dataset.rt==='clientes'||b.dataset.rt==='padrao'||b.dataset.rt==='mapa')&&eu.perms)return;rTab=b.dataset.rt;rSel=null;rStat=null;renderRota()}};
$('#rstats').onclick=e=>{const b=e.target.closest('[data-stat]');if(!b)return;const k=b.dataset.stat;rTab='rotas';rSel=null;rStat=rStat===k?null:k;renderRota();$('#rbody').scrollIntoView({block:'start',behavior:'smooth'})};
function renderStat(ls){
  const tit={paradas:'Paradas a partir de hoje',entregues:'Entregues (rotas a partir de hoje)',semloc:'Pedidos sem endereço ou GPS'}[rStat];
  const sel=(rStat==='entregues'?ls.filter(p=>p.status==='entregue'):rStat==='semloc'?ls.filter(semLocal):ls)
    .slice().sort((a,b)=>a.data.localeCompare(b.data)||rotasLista().indexOf(a.rota)-rotasLista().indexOf(b.rota)||a.numero-b.numero);
  $('#rbody').innerHTML=`<div class="ract"><button class="btn" data-statx>← Voltar para as rotas</button></div>
    <section class="rg"><h2>${tit}<small>${sel.length} pedido(s)</small></h2>
    ${sel.length?`<div class="list">${sel.map(p=>{const s=stOf(p.status);return `<article class="card" style="--c:${s.c}">
      <div class="row"><span class="num">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''}</span><span class="st">${s.n}</span><span class="st" style="--c:var(--amber)">${esc(p.rota)} · ${p.data===hoje()?'Hoje':esc(dBRc(p.data))}</span></div>
      <div class="row"><span class="cli">${esc(p.cliente)}</span></div>
      <div class="meta">${semLocal(p)?'<span class="warn">Sem endereço/GPS</span>':esc(coordsDe(p.localGps)&&rdE(p)!==1?'GPS: '+coordsDe(p.localGps):endEntrega(p)||'')} · ${esc(p.cidade||'')}</div>
      ${p.telhas?`<p class="itens"><b>Telhas:</b> ${esc(p.telhas)}</p>`:''}
      <div class="acts"><button class="btn pri" data-open="${esc(p.rota)}|${p.data}|${sOf(p)}">Abrir rota</button><button class="btn" data-ed="${p.id}">${rStat==='semloc'?'Informar endereço/GPS':'Editar'}</button></div></article>`}).join('')}</div>`:'<p class="empty">Nenhum pedido.</p>'}</section>`;
}
$('#rbody').addEventListener('change',async e=>{
  if(e.target.id==='mvRota'||e.target.id==='mvData'){fillMvSd();return}
  if(e.target.id==='mvSd'){const b=$('#mvOk');b.dataset.c='';b.textContent='Mover';return}
  if(e.target.id==='rstSel'){const b=$('#rstOk');b.dataset.c='';b.textContent='Aplicar a todos';return}
  if(e.target.dataset.mvs){
    if(bloqueado())return renderRota();
    const p=todosPedidos.find(x=>x.id===e.target.dataset.mvs);if(!p)return;
    let n=e.target.value==='nova'?novaSaida():+e.target.value;
    if(e.target.value==='nova'){const k=rKey(rSel.nome,rSel.data,n),d={...infoRota(rSel.nome,rSel.data,n),nome:rSel.nome,data:rSel.data,saida:n,criada:true,removida:false,atualizado:new Date().toISOString()};rotasInfo={...rotasInfo,[k]:d};if(db){try{await db.collection('rotasdia').doc(k).set(d)}catch(err){}}}
    if(n===sOf(p))return;
    const mesmo=paradasSel().filter(q=>q.id!==p.id&&chaveEnd(q)===chaveEnd(p));
    for(const q0 of [p,...mesmo]){const q={...q0,saida:n,atualizado:new Date().toISOString()};delete q.rotaOrdem;log(q,`Movido para a ${n}ª saída da rota ${rSel.nome} de ${dBRc(rSel.data)}`);await salvar(q)}
    toast(`#${p.numero}${mesmo.length?` (+${mesmo.length} no mesmo endereço)`:''} → ${n}ª saída`);return renderRota();
  }
  if(e.target.id==='rsaida'){if(eu.perms)return renderRota();return salvarInfoRota({lojaSaida:e.target.value})}
  if((e.target.id==='rveic'||e.target.id==='rmot')&&eu.perms)return renderRota();
  if(e.target.id==='rveic'||e.target.id==='rmot'){
    const veic=e.target.id==='rveic';
    if(e.target.value==='__novo'){$('#rnovoL').hidden=false;$('#rnovoL').dataset.t=veic?'v':'m';$('#rnovoT').textContent=veic?'Placa e modelo do novo veículo':'Nome do novo motorista';$('#rnovoV').value='';$('#rnovoV').focus();return}
    return salvarInfoRota(veic?{veiculo:e.target.value}:{motorista:e.target.value});
  }
  if(e.target.dataset.saida){if(bloqueado()||eu.perms)return renderRota();lojasEnd={...lojasEnd,['saida_'+e.target.dataset.saida]:e.target.value.trim()};if(db){try{await db.doc('config/lojas').set(lojasEnd);toast('Endereço de saída salvo')}catch(err){toast('Não foi possível salvar')}}}
});
/* arrastar a bolinha para mudar a ordem */
let semClique=false,arr=null;
function limparAlvos(){for(const el of document.querySelectorAll('.stops li.dj,.stops li.db,.stops li.da'))el.classList.remove('dj','db','da')}
$('#rbody').addEventListener('pointerdown',e=>{
  const b=e.target.closest('.ordn[data-ord]');if(!b||e.button>0)return;
  arr={b,i:+b.dataset.ord,x:e.clientX,y:e.clientY,on:false,alvo:null,modo:null,id:e.pointerId};
  try{b.setPointerCapture(e.pointerId)}catch(err){}
});
$('#rbody').addEventListener('pointermove',e=>{
  if(!arr||e.pointerId!==arr.id)return;
  if(!arr.on){if(Math.hypot(e.clientX-arr.x,e.clientY-arr.y)<8)return;
    arr.on=true;semClique=true;
    arr.g=document.createElement('div');arr.g.className='ordghost';arr.g.textContent=arr.b.textContent;document.body.appendChild(arr.g);
    arr.b.closest('li').classList.add('arrastando');document.body.classList.add('dragging-ord')}
  e.preventDefault();
  arr.g.style.left=e.clientX+'px';arr.g.style.top=e.clientY+'px';
  limparAlvos();arr.alvo=null;
  const el=document.elementFromPoint(e.clientX,e.clientY),li=el?.closest('.stops li.ord');
  if(li&&li!==arr.b.closest('li')){
    const ob=li.querySelector('.ordn'),rb=ob.getBoundingClientRect(),rl=li.getBoundingClientRect();
    const sobre=e.clientX>=rb.left-8&&e.clientX<=rb.right+8&&e.clientY>=rb.top-8&&e.clientY<=rb.bottom+8;
    arr.modo=sobre?'j':(e.clientY<rl.top+rl.height/2?'b':'a');arr.alvo=+ob.dataset.ord;
    li.classList.add(sobre?'dj':arr.modo==='b'?'db':'da');
    arr.g.dataset.m=sobre?`mesmo endereço da ${ob.textContent}`:'';
  } else arr.g.dataset.m='';
  const sc=arr.b.closest('.rmini');if(sc&&sc.scrollHeight>sc.clientHeight+4){const rr=sc.getBoundingClientRect();if(e.clientY<rr.top+40)sc.scrollBy(0,-12);else if(e.clientY>rr.bottom-40)sc.scrollBy(0,12)}else{const H=innerHeight;if(e.clientY<70)scrollBy(0,-14);else if(e.clientY>H-110)scrollBy(0,14)}
});
async function fimArrasto(e,cancel){
  if(soProprios()&&arr){arr=null;limparAlvos();document.body.classList.remove('dragging-ord');return}
  if(!arr||(e&&e.pointerId!==arr.id))return;
  const a=arr;arr=null;limparAlvos();document.body.classList.remove('dragging-ord');
  if(!a.on)return;
  a.g.remove();a.b.closest('li')?.classList.remove('arrastando');
  setTimeout(()=>{semClique=false},50);
  if(cancel||a.alvo==null)return;
  const ls=paradasSel(),vals=ls.map((p,j)=>p.rotaOrdem??(1000+j)),src=ls[a.i];
  vals[a.i]=a.modo==='j'?vals[a.alvo]:vals[a.alvo]+(a.modo==='b'?-0.5:0.5);
  await gravarValores(ls,vals,a.i);
  const ls2=paradasSel(),n2=numParadas(ls2)[ls2.findIndex(p=>p.id===src.id)];
  toast(`${src.cliente} agora é a entrega ${n2}${a.modo==='j'?' (mesmo endereço)':''}`);
}
$('#rbody').addEventListener('pointerup',e=>fimArrasto(e,false));
$('#rbody').addEventListener('pointercancel',e=>fimArrasto(e,true));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&arr)fimArrasto(null,true)});

async function aplicarOrdem(inp){
  if(soProprios()){toast('Só a logística pode mudar a ordem da rota');return renderRota()}
  if(!inp||inp.dataset.feito)return;inp.dataset.feito='1';
  const ls=paradasSel(),i=+inp.dataset.ordi,nums=numParadas(ls),k=Math.max(...nums);
  const vals=ls.map((p,j)=>p.rotaOrdem??(1000+j));
  let n=Math.round(+inp.value);
  if(isNaN(n)||n<1||n===nums[i])return renderRota();
  if(n>k){vals[i]=Math.max(...vals)+1;n=k+1}
  else{const vt=vals[nums.indexOf(n)];vals[i]=vt+(n>nums[i]?0.5:-0.5)}
  await gravarValores(ls,vals,i);
  const l2=paradasSel(),n2=numParadas(l2)[l2.findIndex(p=>p.id===ls[i].id)];
  toast(`${ls[i].cliente} agora é a entrega ${n2}`);
}
$('#rbody').addEventListener('keydown',e=>{if(e.target.id==='inclNum'&&e.key==='Enter'){e.preventDefault();return incluirNaRota()}if(e.target.dataset?.ordi!=null){if(e.key==='Enter'){e.preventDefault();aplicarOrdem(e.target)}if(e.key==='Escape'){e.target.dataset.feito='1';renderRota()}}});
$('#rbody').addEventListener('focusout',e=>{if(e.target.dataset?.ordi!=null)aplicarOrdem(e.target)});
$('#rbody').addEventListener('input',e=>{if(e.target.id==='cq'){cq=e.target.value;renderClientes(true)}});
function mbAbrirEd(pg,n){
    document.querySelectorAll('.mped').forEach(x=>x.remove());
    const wr=pg.closest('.mwrap,.rmapa');if(wr&&!soProprios()){const ls=paradasSel(),nums=numParadas(ls),i=nums.indexOf(n);if(i>=0){
      const rc=pg.getBoundingClientRect(),rw=wr.getBoundingClientRect();if(getComputedStyle(wr).position==='static')wr.style.position='relative';
      const box=document.createElement('div');box.className='mped';
      box.style.left=Math.min(Math.max(4,rc.left-rw.left+rc.width/2-95),rw.width-194)+'px';box.style.top=(rc.bottom-rw.top+6)+'px';
      box.innerHTML=`<label>Mudar entrega nº ${n} para</label><div class="row" style="gap:6px;flex-wrap:nowrap"><input class="ordin" type="number" inputmode="numeric" min="1" value="${n}" data-ordi="${i}" aria-label="Nova posição da entrega"><button type="button" class="btn pri" data-mpok>OK</button></div><small>${esc(ls.filter((p,j)=>nums[j]===n).map(p=>p.cliente).join(' / '))}</small>`;
      wr.appendChild(box);const inp=box.querySelector('input');inp.focus();inp.select()}}
}
$('#rbody').addEventListener('dblclick',e=>{const pg=e.target.closest?.('[data-mg]');if(!pg)return;e.preventDefault();const n=+pg.dataset.mg;rmSel=n;
  document.querySelectorAll('.rmapa .mpin').forEach(x=>x.classList.toggle('sel',+x.dataset.mg===n));
  document.querySelectorAll('.stops.mini>li').forEach(li=>li.classList.toggle('flash',li.querySelector('.ordn')?.textContent.trim()===String(n)));
  mbAbrirEd(pg,n)});
$('#rbody').onclick=async e=>{
  {const pg=e.target.closest?.('[data-mg]');if(pg){const n=+pg.dataset.mg;rmSel=rmSel===n?null:n;
    document.querySelectorAll('.rmapa .mpin').forEach(x=>x.classList.toggle('sel',+x.dataset.mg===rmSel));
    document.querySelectorAll('.stops.mini>li').forEach(li=>li.classList.toggle('flash',rmSel!=null&&li.querySelector('.ordn')?.textContent.trim()===String(rmSel)));
    const li=[...document.querySelectorAll('.stops.mini>li')].find(li=>li.querySelector('.ordn')?.textContent.trim()===String(n));if(li&&rmSel!=null)li.scrollIntoView({block:'nearest',behavior:'smooth'});
    document.querySelectorAll('.mped').forEach(x=>x.remove());
    return}}
  if(e.target.closest?.('[data-mpok]')){const inp=e.target.closest('.mped')?.querySelector('[data-ordi]');if(inp)aplicarOrdem(inp);return}
  const t=e.target.closest('button,[data-open]');if(!t)return;
  if(t.hasAttribute&&t.hasAttribute('data-statx')){rStat=null;return renderRota()}
  if(t.dataset.open){mbBoxSt=null;const[nome,data,sd]=t.dataset.open.split('|');rSel={nome,data,saida:+sd||1};rStat=null;return renderRota()}
  if(t.id==='rvolta'){rSel=null;rStat=null;return renderRota()}
  {const b=t.closest('[data-sd]');if(b){rSel={...rSel,saida:+b.dataset.sd};return renderRota()}}
  if(t.id==='rRen'){if(bloqueado())return;const ops=[...new Set(rotasLista())].filter(x=>x!==rSel.nome).sort((x,y)=>x.localeCompare(y,'pt'));
    $('#rTit').innerHTML=`<span style="display:flex;gap:8px;flex-wrap:wrap;width:100%;font-size:16px"><select id="rRenS" style="flex:1;min-width:200px;font-size:17px;font-weight:700"><option value="">— escolher rota —</option>${ops.map(x=>`<option>${esc(x)}</option>`).join('')}<option value="__nova">+ Nova rota</option></select><input id="rRenV" placeholder="Nome da nova rota" hidden style="flex:1;min-width:180px;font-size:17px;font-weight:700"><button class="btn pri" type="button" id="rRenOk">Salvar</button><button class="btn" type="button" id="rRenX">Cancelar</button></span>`;
    const sl=$('#rRenS'),i=$('#rRenV');sl.onchange=()=>{i.hidden=sl.value!=='__nova';if(!i.hidden)i.focus()};i.onkeydown=e=>{if(e.key==='Enter')$('#rRenOk').click();if(e.key==='Escape')renderRota()};sl.focus();return}
  if(t.id==='rRenX')return renderRota();
  if(t.id==='rRenOk'){if(bloqueado())return;const sv=$('#rRenS').value,nova=sv==='__nova',novo=(nova?$('#rRenV').value:sv).trim().toUpperCase().replace(/\s+/g,' '),{nome,data}=rSel;
    if(!novo)return toast(nova?'Digite o nome da nova rota.':'Escolha uma rota.');if(novo===nome)return renderRota();
    t.disabled=true;t.textContent='Salvando…';
    if(!rotasLista().includes(novo))await addCad('rotas',novo);
    const ja=todosPedidos.some(p=>p.rota===novo&&p.data===data&&p.status!=='cancelado'),desl=ja?Math.max(...saidasDe(novo,data)):0;let n=0;
    for(const p of todosPedidos.filter(p=>p.rota===nome&&p.data===data)){const q={...p,rota:novo,atualizado:new Date().toISOString()};if(desl)q.saida=sOf(p)+desl;log(q,`Rota alterada: ${nome} → ${novo}${desl?` (${sOf(p)+desl}ª saída)`:''} (${dBRc(data)})`);manterOrdem=true;try{if(await salvar(q))n++}finally{manterOrdem=false}}
    for(const [k,d] of Object.entries(rotasInfo))if(d.nome===nome&&d.data===data&&!d.removida){const sd=(+d.saida||1)+desl,nk=rKey(novo,data,sd),at=new Date().toISOString(),nd={...d,nome:novo,saida:sd,...(sd>1?{criada:true}:{}),atualizado:at},vd={...d,removida:true,atualizado:at};rotasInfo={...rotasInfo,[nk]:nd,[k]:vd};if(db){try{await db.collection('rotasdia').doc(nk).set(nd);await db.collection('rotasdia').doc(k).set(vd)}catch(e){}}}
    rSel={nome:novo,data,saida:(rSel.saida||1)+desl};toast(`${n} pedido(s) passaram para a rota ${novo}${desl?` como ${1+desl}ª saída em diante`:''}.`);return renderRota()}
  if(t.closest('#sdNova')){if(bloqueado())return;const n=novaSaida();rSel={...rSel,saida:n};return salvarInfoRota({criada:true,removida:false})}
  if(t.id==='sdExcluir'){if(bloqueado())return;await salvarInfoRota({removida:true});rSel={...rSel,saida:1};return renderRota()}
  if(t.id==='rnovoOk'){const v=$('#rnovoV').value.trim();if(!v)return;const veic=$('#rnovoL').dataset.t==='v';
    if(veic){const n=v.toUpperCase();if(!veiculosLista().includes(n))await addCad('veiculos',n);return salvarInfoRota({veiculo:n})}
    if(!listaCad('motoristas').includes(v))await addCad('motoristas',v);
    return salvarInfoRota({motorista:v})}
  if(t.id==='rant'){rAnt=!rAnt;return renderRota()}
  if(t.id==='rfLimpa'){rFiltro='';return renderRota()}
  if(t.id==='rnova'){$('#rnovaBox').hidden=false;return $('#rnovaNome').focus()}
  if(t.id==='rnovaOk'){const n=$('#rnovaNome').value.trim().toUpperCase().replace(/\s+/g,' ');if(!n)return;
    if(!rotasLista().includes(n))await addCad('rotas',n);
    toast(`Rota ${n} criada`);return renderRota()}
  if(t.id==='irCad')return setView('cadastro');
  if(t.id==='mvOk'){
    if(bloqueado()||eu.perms)return;
    const nr=$('#mvRota').value,nd=$('#mvData').value,ns=+$('#mvSd').value||1,{nome,data}=rSel,sd=rSel.saida||1;
    if(!nr||!nd)return toast('Escolha a rota e a data');
    if(nr===nome&&nd===data&&ns===sd)return toast('Nada mudou');
    const mov=paradasSel(todosPedidos).filter(p=>p.status!=='entregue');if(!mov.length)return toast('Não há pedidos não entregues para mover');
    const dest=`${nr}${ns>1||saidasDe(nr,nd).length>1?' · '+ns+'ª saída':''} de ${dBRc(nd)}`;
    if(t.dataset.c!=='1'){t.dataset.c='1';t.textContent=`Confirmar: ${mov.length} pedido(s) → ${dest}`;return}
    t.disabled=true;t.innerHTML='<span class="spin"></span>Movendo…';
    const base=Math.max(-1,...paradasRota(nr,nd,todosPedidos,ns).map(p=>p.rotaOrdem??-1))+1;
    // leva veículo, motorista, loja de saída e fotos da carga se o destino ainda não tiver
    const de=infoRota(nome,data,sd),kd=rKey(nr,nd,ns),pa=infoRota(nr,nd,ns),novo={...pa,nome:nr,data:nd,saida:ns,criada:true,removida:false,atualizado:new Date().toISOString()};
    for(const c of ['veiculo','motorista','lojaSaida'])if(!pa[c]&&de[c])novo[c]=de[c];
    if(de.midias?.length)novo.midias=[...(pa.midias||[]),...de.midias];
    rotasInfo={...rotasInfo,[kd]:novo};if(db){try{await db.collection('rotasdia').doc(kd).set(novo)}catch(err){}}
    let n=0;
    for(const p of mov){const q={...p,rota:nr,data:nd,saida:ns,atualizado:new Date().toISOString()};if(p.rotaOrdem!=null)q.rotaOrdem=base+p.rotaOrdem;
      log(q,`Rota alterada: ${nome}${rotSaida(nome,data,sd)} ${dBRc(data)} → ${dest}`);if(await salvar(q))n++}
    if(paradasSel(todosPedidos).length===0&&sd>1){const k=rKey(nome,data,sd),d={...infoRota(nome,data,sd),removida:true,atualizado:new Date().toISOString()};rotasInfo={...rotasInfo,[k]:d};if(db){try{await db.collection('rotasdia').doc(k).set(d)}catch(err){}}}
    rSel={nome:nr,data:nd,saida:ns};toast(`${n} pedido(s) movido(s) para ${dest}`);return renderRota();
  }
  if(t.id==='rstOk'){
    const k=$('#rstSel').value;if(!k){$('#rstSel').focus();return toast('Escolha o status')}
    const ls=paradasSel(),rdk=k==='redespacho',nomeK=rdk?'Redespacho (1ª etapa entregue)':stOf(k).n,alvo=rdk?ls.filter(p=>rdE(p)===1):ls.filter(p=>p.status!==k);
    if(!alvo.length)return toast(rdk?'Nenhum pedido de redespacho na 1ª etapa nesta rota':'Todos os pedidos já estão nesse status');
    if(t.dataset.c!==k){t.dataset.c=k;t.textContent=`Confirmar: ${alvo.length} pedido(s) → ${nomeK}`;return}
    t.disabled=true;t.innerHTML='<span class="spin"></span>Aplicando…';let n=0;
    if(k==='rota'){const f=faltaVM(alvo[0]);if(f.length){t.disabled=false;t.textContent='Aplicar a todos';delete t.dataset.c;return alertaVM(alvo[0],f)}}
    // confere no servidor se cada pedido ainda está nesta rota/dia/saída (pode ter sido movido em outro aparelho)
    let fora=0;const {nome:rn,data:rd}=rSel,rs=rSel.saida||1;
    for(let o of alvo){
      if(db){try{const d=await db.collection('pedidos').doc(o.id).get();if(d.exists){const f=d.data();if(f.rota!==rn||f.data!==rd||sOf(f)!==rs||f.status==='cancelado'){fora++;continue}o={...f,id:o.id}}}catch(e){}}
      if(await (rdk?chegouRedesp(o):mudar(o,k)))n++}
    if(fora)setTimeout(()=>toast(`${fora} pedido(s) não foram alterados porque já tinham saído desta rota.`),1500);
    if(rdk){toast(`${n} pedido(s) → ${nomeK}`);return renderRota()}
    if(k==='cancelado'){rSel=null}
    toast(`${n} pedido(s) da rota → ${stOf(k).n}`);return renderRota();
  }
  if(t.dataset.ped){const av=todosPedidos.find(x=>x.id===t.dataset.ped);if(av?.avulsa)return abrirAvulsa(av);return abrirPedido(t.dataset.ped)}
  if(t.id==='rmapa'){if(eu.perms)return;return abrirMapa()}
  if(t.id==='inclOk')return incluirNaRota();
  if(t.id==='rotim')return organizar(t);
  if(['rdrive','rcsv','rcp','rotim'].includes(t.id)&&eu.perms)return;
  if(t.id==='rdrive'){drvI=null;return abrirDrive()}
  if(t.dataset.ent){const o=todosPedidos.find(x=>x.id===t.dataset.ent);if(o)await mudar(o,'entregue');return}
  if(t.dataset.ed)return abrir(t.dataset.ed);
  if(t.dataset.cli)return editarCliente(t.dataset.cli);
  if(t.dataset.cdel){if(t.dataset.c!=='1'){t.dataset.c='1';t.textContent='Confirmar';return}
    if(db){try{await db.collection('clientes').doc(t.dataset.cdel).delete()}catch(err){return toast('Sem permissão')}}else{clientes=clientes.filter(c=>c.id!==t.dataset.cdel);renderClientes()}return}
  if(t.dataset.ord!=null&&semClique){semClique=false;return}
  if(t.dataset.ord!=null){const i=+t.dataset.ord,n=paradasSel().length;
    t.outerHTML=`<input class="ordn ordin" type="number" inputmode="numeric" min="1" value="${numParadas(paradasSel())[i]}" data-ordi="${i}" aria-label="Número da entrega (repita o número para o mesmo endereço)">`;
    const inp=document.querySelector('[data-ordi]');inp.focus();inp.select();return}
  if(t.dataset.up!=null||t.dataset.dn!=null){const ls=paradasSel(),up=t.dataset.up!=null,i=+(t.dataset.up??t.dataset.dn),vals=ls.map((p,j)=>p.rotaOrdem??(1000+j)),j=up?i-1:i+1;
    if(j<0||j>=ls.length)return;vals[i]=vals[j]+(up?-0.5:0.5);return gravarValores(ls,vals,i)}
  if(t.id==='rcsv'||t.id==='rcp'){
    const ls=paradasSel().filter(p=>p.status!=='entregue');
    if(t.id==='rcsv'){try{await downloads.save({filename:`${rSel.nome}${(rSel.saida||1)>1?'-saida'+rSel.saida:''}-${dBRc(rSel.data).slice(0,5)}.csv`.replace(/[\/ ]+/g,'-'),data:csvDe(rSel.nome,ls)});toast('Planilha gerada')}catch(err){toast('Download cancelado')}return}
    const inf=infoRota(rSel.nome,rSel.data,rSel.saida);const txt=`Rota ${rSel.nome}${rotSaida(rSel.nome,rSel.data,rSel.saida)} - ${dBRc(rSel.data)}${inf.veiculo?'\nVeículo: '+inf.veiculo:''}${inf.motorista?'\nMotorista: '+inf.motorista:''}\nSaída: ${origem()||'-'}\n\n`+ls.map((p,i)=>`${numParadas(ls)[i]}. ${p.cliente} (#${p.numero})\n   ${endOf(p)}${p.telefone?'\n   Tel: '+p.telefone:''}${p.telhas?'\n   Telhas: '+p.telhas.replace(/\n/g,'; '):''}${p.itens?'\n   '+p.itens.replace(/\n/g,'; '):''}${p.obs?'\n   Obs: '+p.obs:''}`).join('\n');
    try{await navigator.clipboard.writeText(txt);toast('Lista copiada — cole no WhatsApp do motorista')}catch(err){toast('Não foi possível copiar neste aparelho')}
  }
};

/* ---------- MODO ENTREGA ---------- */
let drvI=null;
function abrirDrive(){
  const ls=paradasSel();if(!ls.length)return;
  if(drvI==null||drvI>=ls.length)drvI=Math.max(0,ls.findIndex(p=>p.status!=='entregue'));
  const p=ls[drvI],dest=endOf(p),c=coordsDe(p.localGps),wa=waOf(p.telefone),feitas=ls.filter(x=>x.status==='entregue').length;
  const waze=c?`https://waze.com/ul?ll=${encodeURIComponent(c)}&navigate=yes`:`https://waze.com/ul?q=${encodeURIComponent(dest)}&navigate=yes`;
  const gm=/^https?:/.test(dest)?dest:`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(dest)}`;
  $('#drvBody').innerHTML=`
    <p class="num" style="margin:0">${esc(rSel.nome)}${esc(rotSaida(rSel.nome,rSel.data,rSel.saida))}${(()=>{const inf=infoRota(rSel.nome,rSel.data,rSel.saida);return (inf.veiculo?' · '+esc(placa(inf.veiculo)):'')+(inf.motorista?' · '+esc(inf.motorista):'')})()} · parada ${drvI+1} de ${ls.length} · ${txtFeitas(ls)}</p>
    <div class="pbar"><i style="width:${Math.round(feitas/ls.length*100)}%"></i></div>
    <div style="--c:${stOf(p.status).c};margin-top:10px">${stepper(p)}</div>
    ${p.fotoId?fotoSetorHtml(p):''}
    <h2 style="font-size:28px;margin:8px 0 0">${esc(p.cliente)}</h2>
    ${numHtml(p)}<div class="row"><span class="st" style="--c:${stOf(p.status).c}">${stOf(p.status).n}</span></div>
    <p style="font-size:18px;margin:6px 0">${semLocal(p)?'<span class="warn">Sem endereço/GPS</span>':esc(coordsDe(p.localGps)&&rdE(p)!==1?'GPS: '+coordsDe(p.localGps)+(cidEnt(p)?' · '+cidEnt(p):''):(endEntrega(p)||'')+' · '+(cidEnt(p)||''))}</p>
    ${p.telhas?`<p class="itens"><b>Telhas:</b> ${esc(p.telhas)}</p>`:''}
    ${p.confTelhas?`<div style="margin:6px 0"><span class="${p.confTelhas.ok===false?'warn':p.confTelhas.ok?'gpsok':'num'}" style="white-space:normal;border-radius:10px;display:inline-block;padding:6px 10px">${esc(p.confTelhas.texto)}</span></div>`:''}
    ${p.itens?`<p class="itens">${esc(p.itens)}</p>`:''}
    ${p.obs?`<p class="itens" style="color:var(--mut)">Obs.: ${esc(p.obs)}</p>`:''}
    <div class="ract">
      <a class="btn pri" href="${esc(gm)}" target="_blank" rel="noopener">Navegar (Google Maps)</a>
      <a class="btn" href="${esc(waze)}" target="_blank" rel="noopener">Waze</a>
      ${wa?`<a class="btn wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>`:''}
    </div>
    <div class="ract">
      ${p.status!=='entregue'?`<button class="btn ok" id="dEnt">✓ Entregue — próxima</button>`:''}
      <button class="btn" id="dAnt" ${drvI?'':'disabled'}>← Anterior</button>
      <button class="btn" id="dProx" ${drvI<ls.length-1?'':'disabled'}>Pular →</button>
      <button class="btn" id="dFim">Fechar</button>
    </div>`;
  if(!$('#drv').open)$('#drv').showModal();
}
$('#drv').onclick=async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.id==='dFim')return $('#drv').close();
  if(t.id==='dAnt'){drvI--;return abrirDrive()}
  if(t.id==='dProx'){drvI++;return abrirDrive()}
  if(t.id==='dEnt'){const ls=paradasSel(),o=ls[drvI];t.disabled=true;
    if(!o){t.disabled=false;return}const rr=await confirmarEntrega(o);if(!rr){t.disabled=false;return}{const nx=paradasSel().findIndex((p,i)=>i>drvI&&p.status!=='entregue');
      if(nx<0&&!paradasSel().some(p=>p.status!=='entregue')){$('#drv').close();toast('Rota concluída!');return}
      drvI=nx<0?paradasSel().findIndex(p=>p.status!=='entregue'):nx;setTimeout(abrirDrive,150)}}
};

/* ---------- CLIENTES SALVOS ---------- */
const cliId=n=>String(n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
function renderClientes(soLista){
  const q=cq.trim().toLowerCase();
  const ls=clientes.filter(c=>!q||[c.nome,c.endereco,c.cidade,c.telefone].join(' ').toLowerCase().includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome));
  const lista=ls.length?ls.map(c=>`<div class="urow"><b>${esc(c.nome)}</b><span>${esc(c.localGps?'GPS: '+c.localGps:(c.endereco||'sem endereço'))} · ${esc(c.cidade||'')}${c.telefone?' · '+esc(c.telefone):''}</span>
    <button class="btn" data-cli="${esc(c.id)}">Editar</button><button class="btn" data-cdel="${esc(c.id)}">Remover</button></div>`).join(''):'<p class="meta">Nenhum cliente salvo ainda. Cada pedido salvo guarda o endereço do cliente aqui.</p>';
  if(soLista&&$('#clist'))return $('#clist').innerHTML=lista;
  $('#rbody').innerHTML=`<div class="box" style="gap:6px"><h2>Clientes salvos</h2>
    <p class="meta" style="margin:0">Endereço e localização (GPS) de cada cliente. Ao digitar o nome do cliente num pedido, o app preenche o endereço.</p>
    <div class="tools" style="margin:8px 0"><input id="cq" type="search" placeholder="Buscar cliente" value="${esc(cq)}"></div>
    <div id="clist">${lista}</div></div>`;
}
function editarCliente(id){
  const c=clientes.find(x=>x.id===id);if(!c)return;
  $('#cliF').dataset.id=id;for(const k of ['nome','telefone','endereco','cidade','localGps'])$('#cliF').elements[k].value=c[k]||'';
  $('#cliD').showModal();
}
$('#cliF').elements.cidade.innerHTML=CIDADES.map(c=>`<option>${c}</option>`).join('');
$('#cliF').addEventListener('submit',async e=>{
  e.preventDefault();const el=$('#cliF').elements,id=$('#cliF').dataset.id;
  const c={...clientes.find(x=>x.id===id),nome:el.nome.value.trim(),telefone:el.telefone.value.trim(),endereco:el.endereco.value.trim(),cidade:el.cidade.value,localGps:el.localGps.value.trim(),atualizado:new Date().toISOString()};delete c.id;
  if(db){try{await db.collection('clientes').doc(id).set(c)}catch(err){return toast('Não foi possível salvar')}}else{clientes=clientes.map(x=>x.id===id?{...c,id}:x);renderClientes()}
  $('#cliD').close();toast('Cliente atualizado');
});
$('#cliCancel').onclick=()=>$('#cliD').close();
/* ---------- ENDEREÇOS PADRÃO (por código do cliente) ---------- */
let endPadrao=[],epq='';
const codDe=p=>String(p?.codCliente||codCli(p?.cliente).cod||'').replace(/\D/g,'');
const padraoDe=cod=>cod?endPadrao.find(e=>e.id===String(cod).replace(/\D/g,'')):null;
function epMsg(html){let el=$('#epMsg');if(!el){el=document.createElement('div');el.id='epMsg';el.className='full';el.style.gridColumn='1/-1';f.cliente.closest('label').after(el)}el.innerHTML=html||'';el.hidden=!html}
function aplicarPadrao(manual){
  const cod=(f.codCliente.value||codCli(f.cliente.value).cod||'').replace(/\D/g,''),e=padraoDe(cod);
  if(!e){epMsg(cod?`<p class="meta" style="margin:0">Cliente cód. ${esc(cod)} sem endereço padrão. <button type="button" class="lnk" data-epsalva>Salvar o endereço deste pedido como padrão</button></p>`:'');return false}
  if(!f.codCliente.value)f.codCliente.value=cod;
  if(!f.cliente.value.trim()&&e.nome)f.cliente.value=e.nome;
  const obsEnd=endObs(f.obs.value||''),igual=normN(f.endereco.value)===normN(e.endereco||'')&&(f.localGps.value||'')===(e.localGps||'');
  if(obsEnd&&!manual&&!igual){epMsg(`<p class="msg warn" style="margin:0">Cliente cód. ${esc(cod)} tem endereço padrão (${esc(e.localGps?'GPS '+e.localGps:e.endereco)}), mas a observação traz outro endereço de entrega. Mantive o da observação. <button type="button" class="lnk" data-epusa>Usar o endereço padrão</button></p>`);return false}
  f.endereco.value=e.endereco||'';if(e.cidade&&[...f.cidade.options].some(o=>o.value===e.cidade||o.text===e.cidade))f.cidade.value=e.cidade;f.localGps.value=e.localGps||'';f.fonte.value='padrao';
  epMsg(`<p class="msg ok" style="margin:0">📍 Endereço padrão do cliente cód. ${esc(cod)} aplicado${e.localGps?' (com GPS)':''}: ${esc([e.endereco,e.cidade].filter(Boolean).join(' · '))}</p>`);return true;
}
async function salvarPadrao(e){
  const id=String(e.cod||'').replace(/\D/g,'');if(!id)return toast('Informe o código do cliente'),false;
  if(!e.endereco&&!coordsDe(e.localGps||''))return toast('Informe o endereço ou o GPS'),false;
  const doc={cod:id,nome:e.nome||'',endereco:e.endereco||'',cidade:e.cidade||'',localGps:e.localGps||'',obs:e.obs||'',atualizado:new Date().toISOString(),por:eu.nome||''};
  if(db){try{await db.collection('endpadrao').doc(id).set(doc)}catch(err){toast('Sem permissão para salvar');return false}}else{endPadrao=endPadrao.filter(x=>x.id!==id).concat({...doc,id});if(rTab==='padrao')renderPadrao()}
  toast(`Endereço padrão do cliente cód. ${id} salvo`);return true;
}
/* importar endereços padrão a partir dos pedidos já enviados */
let epRodando=false,epLog='';
const epExcluido=t=>{const n=normN(t||'');return /parisfer/.test(n)||(/br ?ferro/.test(n)&&/medianeira/.test(n))};
function epDadosPedido(p){
  const r=p.redesp,end=r&&r.final?r.final:endEntrega0(p),cid=r&&r.final?(r.cidadeFinal||p.cidade):p.cidade;
  const gps=coordsDe(p.localGps||'')||(r?coordsDe(r.gpsFinal||''):'')||coordsDe(end||'')||'';
  return{endereco:coordsDe(end||'')?'':(end||''),cidade:cid||'',localGps:gps};
}
const epCandidatos=()=>todosPedidos.filter(p=>p.status==='entregue'&&!epExcluido(epDadosPedido(p).endereco)&&!epExcluido(endEntrega0(p))&&(epDadosPedido(p).endereco||epDadosPedido(p).localGps));
async function importarPadrao(){
  if(epRodando||bloqueado())return;
  const cands=epCandidatos(),ler=cands.filter(p=>!codDe(p)&&p.fotoId);
  if(ler.length&&!sample)return toast('Leitura automática das fotos indisponível aqui');
  epRodando=true;let i=0,nao=0;const prog=t=>{const el=$('#epLog');if(el)el.innerHTML=`<p class="meta"><span class="spin"></span>${t}</p>`};
  renderPadrao();
  for(const p0 of ler){i++;prog(`Lendo o código do cliente nas fotos: ${i} de ${ler.length}…`);
    try{const b=await (await fetch(imgOf(p0.fotoId))).blob();
      const r=await sample.json(`Esta é a foto de um pedido de venda da BR Ferro e Aço. Leia só o CÓDIGO DO CLIENTE, o número que aparece junto do nome do cliente (ex.: "Cliente: 4521 - JOÃO DA SILVA" → "4521"). Não confunda com o número do pedido, da nota, CPF/CNPJ ou telefone. Responda em JSON: {"codCliente":"","cliente":""} — codCliente só com números, "" se não houver.`,{images:[b],modelTier:'default'});
      const cod=String(r?.codCliente||'').replace(/\D/g,'');
      if(cod){const atual=todosPedidos.find(x=>x.id===p0.id)||p0;const q={...atual,codCliente:cod,atualizado:new Date().toISOString()};await salvar(q)}else nao++;
    }catch(e){nao++}
  }
  prog('Montando os endereços padrão…');
  const grupos={};
  for(const p of epCandidatos()){const cod=codDe(todosPedidos.find(x=>x.id===p.id)||p);if(!cod)continue;(grupos[cod]=grupos[cod]||[]).push(p)}
  let novos=0,ja=0;const conflitos=[];
  for(const [cod,ls] of Object.entries(grupos)){
    if(padraoDe(cod)){ja++;continue}
    ls.sort((a,b)=>(b.criado||'').localeCompare(a.criado||''));
    const best=ls.find(p=>epDadosPedido(p).localGps)||ls[0],d=epDadosPedido(best);
    const ends=new Set(ls.map(p=>normN(epDadosPedido(p).endereco)).filter(Boolean)),gpss=new Set(ls.map(p=>epDadosPedido(p).localGps).filter(Boolean).map(g=>g.split(',').map(x=>(+x).toFixed(3)).join(','))),difs={size:Math.max(ends.size,gpss.size)};
    if(difs.size>1)conflitos.push({cod,nome:codCli(best.cliente).nome,n:difs.size});
    const doc={cod,nome:codCli(best.cliente).nome,endereco:d.endereco,cidade:d.cidade,localGps:d.localGps,obs:`Importado do pedido #${best.numero}${best.nota?' (nº '+best.nota+')':''}${difs.size>1?` — ${difs.size} endereços diferentes nos pedidos; conferir`:''}`,atualizado:new Date().toISOString(),por:eu.nome||'',importado:true};
    if(db){try{await db.collection('endpadrao').doc(cod).set(doc);novos++}catch(e){}}else{endPadrao=endPadrao.concat({...doc,id:cod});novos++}
  }
  const semCod=epCandidatos().filter(p=>!codDe(todosPedidos.find(x=>x.id===p.id)||p)).length;
  epRodando=false;
  epLog=`<p class="msg ok">Pronto: ${novos} endereço(s) padrão criado(s) · ${ja} cliente(s) já tinham cadastro (não alterei) · ${semCod} pedido(s) sem código do cliente${nao?` (${nao} foto(s) sem código legível)`:''}.</p>`+
    (conflitos.length?`<p class="msg warn">${conflitos.length} cliente(s) com endereços diferentes entre os pedidos — usei o mais recente (com GPS, se tinha). Confira: ${conflitos.map(c=>`<b>${esc(c.cod)}</b> ${esc(c.nome)}`).join(' · ')}</p>`:'');
  if(rTab==='padrao'&&document.body.dataset.v==='rota')renderPadrao();
}

const epAlvo=()=>document.body.dataset.v==='cadastro'&&$('#cadPadrao')||$('#rbody');
function renderPadrao(soLista){
  const q=normN(epq);
  const ls=endPadrao.filter(e=>!q||normN([e.cod,e.nome,e.endereco,e.cidade].join(' ')).includes(q)).sort((a,b)=>(+a.cod||0)-(+b.cod||0));
  const lista=ls.length?ls.map(e=>`<div class="eprow"><div class="epinfo"><b>${esc(e.cod)} · ${esc(e.nome||'—')}</b><span>${esc([e.endereco,e.cidade].filter(Boolean).join(' · ')||'—')}</span>${e.localGps?`<span class="gpsok">GPS ${esc(e.localGps)}</span>`:''}${e.obs?`<small class="meta">${esc(e.obs)}</small>`:''}
    <div class="row" style="gap:6px"><button class="btn" data-epe="${esc(e.id)}">Editar</button><button class="btn" data-epd="${esc(e.id)}">Remover</button></div></div>${cmHtml(epPseudo(e))}</div>`).join(''):`<p class="meta">${endPadrao.length?'Nenhum endereço encontrado.':'Nenhum endereço padrão cadastrado ainda.'}</p>`;
  if(soLista&&$('#eplist')){$('#eplist').innerHTML=lista;return cmObservar()}
  epAlvo().innerHTML=`<div class="box" style="gap:8px"><h2>Endereços padrão</h2>
    <p class="meta" style="margin:0">Endereço e GPS fixos de cada cliente, pelo código. Quando um pedido chega com o código do cliente, o app já preenche esse endereço e o GPS.</p>
    ${eu.perms?'':`<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn" id="epImp" ${epRodando?'disabled':''}>${epRodando?'Importando…':`Importar dos pedidos já entregues (${epCandidatos().length})`}</button><span class="meta">Usa só pedidos já entregues: lê o código do cliente nas fotos e cria o cadastro com o endereço/GPS onde foi entregue. Ignora entregas na Parisfer e na BR Ferro e Aço Medianeira e não altera cadastros que já existem.</span></div>`}
    <div id="epLog" style="display:grid;gap:6px">${epLog}</div>
    <div class="epform"><form id="epF" class="grid" style="margin-top:6px">
      <label>Código do cliente<input name="cod" inputmode="numeric" required placeholder="Ex.: 4521"></label>
      <label>Nome do cliente<input name="nome" placeholder="Opcional"></label>
      <label class="full">Endereço<input name="endereco" placeholder="Rua, número, bairro"></label>
      <label>Cidade<select name="cidade"><option value="">—</option>${CIDADES.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>
      <label>GPS (link ou coordenadas)<input name="localGps" placeholder="Ex.: -25.13928, -54.21955"></label>
      <label class="full">Observação<input name="obs" placeholder="Ex.: portão azul, entregar nos fundos"></label>
      <div class="full row" style="gap:8px;justify-content:flex-end"><button type="reset" class="btn">Limpar</button><button class="btn pri">Salvar endereço padrão</button></div>
    </form><div id="epPrev"></div></div>
    <div class="tools" style="margin:8px 0"><input id="epq" type="search" placeholder="Buscar por código, nome, endereço ou cidade" value="${esc(epq)}"></div>
    <div id="eplist">${lista}</div></div>`;
  const F=$('#epF');
  const prev=()=>{cmForm={id:'ep:form',endereco:F.endereco.value.trim(),cidade:F.cidade.value,localGps:coordsDe(F.localGps.value)||'',endManual:true};delete cmV['ep:form'];$('#epPrev').innerHTML=(cmForm.endereco||cmForm.localGps)?cmHtml(cmForm):'<aside class="cmapa"><div class="cmload">Digite o endereço ou o GPS para ver o ponto no mapa</div></aside>';cmObservar()};
  F.cod.addEventListener('change',()=>{const e=padraoDe(F.cod.value);if(e)for(const k of ['nome','endereco','cidade','localGps','obs'])F[k].value=e[k]||'';prev()});
  for(const k of ['endereco','cidade','localGps'])F[k].addEventListener('change',prev);F.addEventListener('reset',()=>setTimeout(prev,0));prev();cmObservar();
  F.addEventListener('submit',async ev=>{ev.preventDefault();const o=Object.fromEntries(new FormData(F));o.localGps=coordsDe(o.localGps)||o.localGps.trim();if(await salvarPadrao(o)){F.reset();renderPadrao(true)}});
  $('#epq').addEventListener('input',e=>{epq=e.target.value;renderPadrao(true)});
}
document.addEventListener('click',async e=>{
  if(e.target.closest('#epImp')){e.preventDefault();return importarPadrao()}
  const b=e.target.closest('[data-epe],[data-epd],[data-epusa],[data-epsalva]');if(!b)return;
  if(b.dataset.epe){const x=padraoDe(b.dataset.epe),F=$('#epF');if(!x||!F)return;F.cod.value=x.cod;for(const k of ['nome','endereco','cidade','localGps','obs'])F[k].value=x[k]||'';F.cidade.dispatchEvent(new Event('change'));F.scrollIntoView({behavior:'smooth',block:'center'});F.endereco.focus();return}
  if(b.dataset.epd){if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Confirmar';return}
    if(db){try{await db.collection('endpadrao').doc(b.dataset.epd).delete()}catch(err){return toast('Sem permissão')}}else{endPadrao=endPadrao.filter(x=>x.id!==b.dataset.epd);renderPadrao(true)}return toast('Endereço padrão removido')}
  if(b.hasAttribute('data-epusa')){aplicarPadrao(true);return}
  if(b.hasAttribute('data-epsalva')){const cod=(f.codCliente.value||codCli(f.cliente.value).cod).replace(/\D/g,'');
    if(await salvarPadrao({cod,nome:codCli(f.cliente.value).nome,endereco:f.endereco.value.trim(),cidade:f.cidade.value,localGps:coordsDe(f.localGps.value)||f.localGps.value.trim()}))aplicarPadrao(true)}
});

async function guardarCliente(p){
  if(!p.cliente)return;const id=cliId(p.cliente);if(!id)return;
  const old=clientes.find(c=>c.id===id)||{};
  const c={nome:p.cliente,telefone:p.telefone||old.telefone||'',endereco:p.endereco||old.endereco||'',cidade:p.cidade||old.cidade||'',localGps:p.localGps||old.localGps||'',atualizado:new Date().toISOString()};
  if(['nome','telefone','endereco','cidade','localGps'].every(k=>(old[k]||'')===c[k]))return;
  if(db){try{await db.collection('clientes').doc(id).set(c)}catch(e){}}else{clientes=clientes.filter(x=>x.id!==id).concat({...c,id})}
}
function sugerirClientes(){$('#clidl').innerHTML=clientes.map(c=>`<option value="${esc(c.nome)}">`).join('')}
f.codCliente.addEventListener('change',()=>aplicarPadrao(true));
f.cliente.addEventListener('change',()=>{if(codCli(f.cliente.value).cod&&padraoDe(codCli(f.cliente.value).cod)){aplicarPadrao(true);return}
  const c=clientes.find(x=>x.id===cliId(f.cliente.value));if(!c)return;
  let n=0;if(!f.endereco.value&&c.endereco&&c.cidade)f.cidade.value=c.cidade;
  for(const k of ['telefone','endereco','localGps']){if(!f[k].value&&c[k]){f[k].value=c[k];n++}}
  if(n)toast('Endereço do cliente salvo preenchido');
});
$('#vrota').onclick=()=>setView(document.body.dataset.v==='rota'?'lista':'rota');
// lista de clientes ao parar o mouse 1 segundo sobre o quadro da rota
(()=>{let t=null,tip=null,cur=null;
  const fechar=()=>{clearTimeout(t);t=null;cur=null;if(tip)tip.hidden=true};
  document.addEventListener('mouseover',e=>{
    const c=e.target.closest?.('.rlist .rcard');if(c===cur)return;fechar();if(!c||!matchMedia('(hover:hover)').matches)return;cur=c;
    t=setTimeout(()=>{const [n,d,s]=c.dataset.open.split('|'),ls=paradasRota(n,d,todosPedidos,s);if(!ls.length)return;
      if(!tip){tip=document.createElement('div');tip.className='rtip';document.body.appendChild(tip)}
      tip.innerHTML=`<b>${esc(n)}${esc(rotSaida(n,d,s))}</b><ol>${ls.map(p=>`<li class="${p.status==='entregue'?(entParc(p)?'parc':'ok'):''}"><span class="num">${p.nota?esc(p.nota):'#'+p.numero}</span> ${esc(p.cliente||'')}</li>`).join('')}</ol>`;
      tip.hidden=false;const r=c.getBoundingClientRect(),w=Math.min(360,innerWidth-16);tip.style.width=w+'px';
      tip.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
      const abaixo=innerHeight-r.bottom>tip.offsetHeight+8||r.top<tip.offsetHeight+8;
      tip.style.top=(abaixo?r.bottom+6:r.top-tip.offsetHeight-6)+'px'},1000)});
  addEventListener('scroll',fechar,true);document.addEventListener('click',fechar,true);
})();

// ---------- MAPA GERAL: todos os pedidos não entregues ----------
let mgMapa=null,mgMarc=[],mgSig='',mgF={ab:true,ent:false,de:'',ate:''};
const CORES_ROTA=['#2563eb','#dc2626','#16a34a','#9333ea','#ea580c','#0891b2','#be185d','#65a30d','#4f46e5','#b45309','#0d9488','#e11d48'];
function carregarMapboxGL(){return Promise.resolve()}
// redespacho: o ponto do mapa geral é sempre a entrega da 2ª etapa (endereço/GPS final do cliente)
const p2Geral=p=>{const r=p.redesp;if(!r||typeof r!=='object')return p;
  return {...p,localGps:r.gpsFinal||(r.final?'':p.localGps),endereco:r.final||p.endereco,cidade:r.cidadeFinal||p.cidade,endManual:true,redesp:null}};
function pontoGeral(p){p=p2Geral(p);const c=coordsDe(p.localGps);if(c){const[a,b]=c.split(',').map(Number);return{lat:a,lng:b,aprox:false}}
  const g=typeof mbQ==='function'&&mbGeo[mbQ(p)];if(g)return{...g,aprox:false};return pontoDe(p)}
async function renderMapaGeral(){
  if(eu.perms){rTab='rotas';return renderRota()}
  const dRef=p=>p.status==='entregue'?dataEntrega(p):p.data||'';
  const ls=pedidos.filter(p=>p.status!=='cancelado'&&(p.status==='entregue'?mgF.ent:mgF.ab)&&(!mgF.de||dRef(p)>=mgF.de)&&(!mgF.ate||dRef(p)<=mgF.ate));
  const rotas=[...new Set(ls.map(p=>p.rota||'(sem rota)'))].sort(ordAlfa),cor=r=>r==='(sem rota)'?'#6b7280':CORES_ROTA[rotas.filter(x=>x!=='(sem rota)').indexOf(r)%CORES_ROTA.length];
  const com=ls.map(p=>({p,pt:pontoGeral(p)})).filter(x=>x.pt),sem=ls.length-com.length,aprox=com.filter(x=>x.pt.aprox).length;
  const sig=JSON.stringify(com.map(x=>[x.p.id,x.p.rota,x.p.status,x.pt.lat,x.pt.lng]));if(mgMapa&&$('#mgeral')&&sig===mgSig)return;mgSig=sig;
  const nE=ls.filter(p=>p.status==='entregue').length;
  if(!$('#mgfil'))mgSig='';
  const sig0=JSON.stringify(mgF);
  if(!$('#mgfil')||$('#mgfil').dataset.f!==sig0)mgSig='';
  $('#rbody').innerHTML=`<section class="rg"><h2>Mapa geral<small>${ls.length-nE} a entregar${nE?` · ${nE} entregue(s)`:''}</small></h2>
    <div class="mgfil" id="mgfil" data-f='${esc(sig0)}'><label class="chk"><input type="checkbox" data-mgf="ab" ${mgF.ab?'checked':''}> Pedidos a entregar</label><label class="chk"><input type="checkbox" data-mgf="ent" ${mgF.ent?'checked':''}> Pedidos entregues</label>
      <label>De<input type="date" data-mgf="de" value="${mgF.de}"></label><label>Até<input type="date" data-mgf="ate" value="${mgF.ate}"></label>
      <span class="meta">Período: data de entrega (para os entregues, o dia em que foram entregues).${mgF.de||mgF.ate?' <button type="button" class="lnk" data-mgf="limpa">limpar período</button>':''}</span></div>
    <div class="mgleg">${rotas.map(r=>`<span><i style="background:${cor(r)}"></i>${esc(r)} (${ls.filter(p=>(p.rota||'(sem rota)')===r).length})</span>`).join('')}</div>
    <div id="mgeral" style="height:70vh;border-radius:14px;overflow:hidden;margin-top:8px;background:var(--line)"></div>
    <p class="meta">Toque num ponto para ver o pedido.${aprox?` ${aprox} pedido(s) sem GPS aparecem no centro aproximado da cidade.`:''}${sem?` <span class="warn">${sem} pedido(s) sem endereço/cidade não aparecem.</span>`:''}</p></section>`;
  let estilo;try{estilo=await mapaLocal.carregar()}catch(e){$('#mgeral').innerHTML='<p class="empty">Não foi possível carregar o mapa.</p>';return}
  if(rTab!=='mapa'||!$('#mgeral'))return;
  if(mgMapa){try{mgMapa.remove()}catch(e){}}
  mgMapa=new maplibregl.Map({container:'mgeral',style:estilo,center:[-54.3,-25.35],zoom:8.3});
  mgMapa.addControl(new maplibregl.NavigationControl());mgMarc=[];
  const b=new maplibregl.LngLatBounds();
  for(const {p,pt} of com){
    const el=document.createElement('div');el.className='mgpin'+(pt.aprox?' aprox':'')+(p.status==='entregue'?' ent':'');el.style.background=cor(p.rota||'(sem rota)');
    const pop=new maplibregl.Popup({offset:12}).setHTML(`<b>${p.nota?'Nº '+esc(p.nota):'#'+p.numero}</b> · ${esc(p.cliente||'')}<br>${esc(p.rota||'Sem rota')}${p.data?' · '+esc(dBRc(p.data)):''}<br><span style="color:#666">${esc(stOf(p.status).n)}${pt.aprox?' · local aproximado':''}</span>`);
    const mk=new maplibregl.Marker({element:el}).setLngLat([pt.lng,pt.lat]).setPopup(pop).addTo(mgMapa);mk._p=p;mk._el=el;mgMarc.push(mk);b.extend([pt.lng,pt.lat]);
  }
  mgGeocodificar(mgMapa);
  if(com.length)mgMapa.fitBounds(b,{padding:40,maxZoom:13,duration:0});
}
document.addEventListener('change',e=>{const k=e.target.dataset?.mgf;if(!k||k==='limpa')return;mgF[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;renderMapaGeral()});
document.addEventListener('click',e=>{if(e.target.dataset?.mgf==='limpa'){mgF.de=mgF.ate='';renderMapaGeral()}});
// pedidos sem GPS: procura o endereço no mapa (o mesmo endereço usado no mapa da rota) e move o ponto para o lugar certo
async function mgGeocodificar(m){
  if(typeof mbx==='undefined'||!mbx)return;
  const fila=mgMarc.filter(k=>k._el.classList.contains('aprox')&&mbQ(p2Geral(k._p)));let i=0,mudou=false;
  const um=async()=>{while(i<fila.length&&mgMapa===m){const k=fila[i++],p=p2Geral(k._p),c=CIDADE_XY[cidEnt(p)||p.cidade];
    try{const pt=await mbGeocode(mbQ(p),c?{lat:c[0],lng:c[1]}:null);if(pt&&mgMapa===m){k.setLngLat([pt.lng,pt.lat]);k._el.classList.remove('aprox');mudou=true}}catch(e){}}};
  await Promise.all([um(),um(),um(),um()]);
  if(mudou){try{mbSalvaGeo()}catch(e){}}
}

// ---------- PARADA AVULSA: endereço extra que o entregador precisa passar ----------
document.addEventListener('click',e=>{if(e.target.id==='avNovo'){const f=$('#avForm');f.hidden=false;e.target.hidden=true;f.nome.focus()}if(e.target.id==='avX'){const f=$('#avForm');f.hidden=true;f.reset();delete f.dataset.edit;$('#avDel').hidden=true;$('#avOk').textContent='Adicionar à rota';$('#avNovo').hidden=false}
  if(e.target.id==='avDel'){const id=$('#avForm').dataset.edit,b=document.querySelector(`[data-avrem="${id}"]`);if(b){b.dataset.ok='1';b.click()}}});
// clicar no nome da parada avulsa: abre o formulário para editar ou excluir
function abrirAvulsa(p){if(eu.perms)return toast('Parada avulsa: '+(p.obs||''));const f=$('#avForm');if(!f)return;
  f.hidden=false;$('#avNovo').hidden=true;f.dataset.edit=p.id;f.nome.value=p.cliente||'';f.endereco.value=p.endereco||'';f.cidade.value=p.cidade||'';f.gps.value=coordsDe(p.localGps)||'';f.obs.value=p.obs||'';
  $('#avDel').hidden=false;$('#avOk').textContent='Salvar alterações';f.scrollIntoView({block:'center',behavior:'smooth'});f.nome.focus()}
document.addEventListener('submit',async e=>{if(e.target.id!=='avForm')return;e.preventDefault();if(bloqueado())return;
  const f=e.target,v=Object.fromEntries(new FormData(f)),{nome,data}=rSel,sd=rSel.saida||1,gps=coordsDe(v.gps||'')||coordsDe(v.endereco||'');if(!coordsDe(v.gps||'')&&coordsDe(v.endereco||''))v.endereco=''; // GPS colado no campo endereço
  if(!v.endereco.trim()&&!gps)return toast('Informe o endereço ou o GPS.');
  if(f.dataset.edit){const p=todosPedidos.find(x=>x.id===f.dataset.edit);if(!p)return;
    const q={...p,cliente:v.nome.trim().toUpperCase(),endereco:v.endereco.trim(),cidade:v.cidade.trim(),localGps:gps||'',obs:v.obs.trim(),atualizado:new Date().toISOString()};
    log(q,'Parada avulsa editada');if(await salvar(q)){toast('Parada avulsa atualizada.');renderRota()}return}
  const lsR=paradasRota(nome,data,todosPedidos,sd),naRota=lsR.some(p=>p.status==='rota'),agora=new Date().toISOString();
  const q={id:'av'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),avulsa:true,numero:0,nota:'',cliente:v.nome.trim().toUpperCase(),
    endereco:v.endereco.trim(),endManual:true,localGps:gps||'',cidade:v.cidade.trim(),obs:v.obs.trim(),rota:nome,data,saida:sd,
    status:naRota?'rota':'separado',criado:agora,atualizado:agora,criadoPor:eu.login||''};
  q.rotaOrdem=Math.max(0,...lsR.map(p=>p.rotaOrdem??999))+1; // sempre no fim da rota
  log(q,`Parada avulsa: ${q.cliente} — ${q.obs}`);
  manterOrdem=true;let ok=false;try{ok=await salvar(q)}finally{manterOrdem=false}
  if(ok){toast('Parada avulsa adicionada no fim da rota. Arraste o número para mudar a posição.');renderRota()}});
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-avrem]');if(!b||bloqueado())return;const p=todosPedidos.find(x=>x.id===b.dataset.avrem);if(!p)return;
  if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar remoção?';setTimeout(()=>{b.dataset.ok='';b.textContent='✕ Remover parada'},4000);return}
  const q={...p,status:'cancelado',atualizado:new Date().toISOString()};log(q,'Parada avulsa removida da rota');if(await salvar(q)){toast('Parada avulsa removida.');renderRota()}});
// distância da rota (saída da loja → última parada), pelas ruas quando o trajeto já foi calculado
function kmRotaTxt(ls,nums){try{if(typeof mbDados!=='function'||!ls.length)return '';const {cam,rota}=mbDados(ls,nums);
  if(rota&&rota.km!=null)return ` · ${rota.km.toFixed(1).replace('.',',')} km`;let km=0;for(let i=1;i<cam.length;i++)km+=kmEntre(cam[i-1],cam[i]);return km?` · ≈ ${Math.round(km)} km (linha reta)`:''}catch(e){return ''}}
