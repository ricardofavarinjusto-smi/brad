/* Relatório de entregas e telhas por dia */
/* ---------- RELATÓRIO ---------- */
const numV=v=>{const n=parseFloat(String(v||'').replace(/\./g,'').replace(',','.'));return isNaN(n)?0:n};
const brl=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const isoD=d=>{d=new Date(d);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
let relVeic='';
function relPreset(k){
  const t=new Date(),h=hoje();let de=h,ate=h;
  if(k==='semana'){const d=new Date(t);d.setDate(d.getDate()-((d.getDay()+6)%7));de=isoD(d)}
  if(k==='mes'){de=h.slice(0,8)+'01'}
  if(k==='mesant'){const d=new Date(t.getFullYear(),t.getMonth()-1,1),e=new Date(t.getFullYear(),t.getMonth(),0);de=isoD(d);ate=isoD(e)}
  if(k==='30'){const d=new Date(t);d.setDate(d.getDate()-29);de=isoD(d)}
  $('#relDe').value=de;$('#relAte').value=ate;renderRel();
}
function dataEntrega(p){const h=(p.hist||[]).slice().reverse().find(x=>(x.txt||'').startsWith('Entregue'));return h?isoD(h.t):p.data}
function entregasPeriodo(){
  const de=$('#relDe').value,ate=$('#relAte').value;
  return pedidos.filter(p=>p.status==='entregue').map(p=>{const inf=infoRota(p.rota||'',p.data||'',sOf(p));return {...p,dEnt:dataEntrega(p),veic:inf.veiculo||'',mot:inf.motorista||''}})
    .filter(p=>(!de||p.dEnt>=de)&&(!ate||p.dEnt<=ate));
}
// nomes iguais com/sem acento ou maiúscula (André/Andre/ANDRE) contam como a mesma pessoa
const chaveNome=n=>String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function agrupa(ls,k){const g={},nomes={};for(const p of ls){const n=p[k]||'(não informado)',c=chaveNome(n);(g[c]||=[]).push(p);(nomes[c]||={})[n]=(nomes[c][n]||0)+1}
  const exibir=c=>Object.entries(nomes[c]).sort((a,b)=>b[1]-a[1]||(/[^\x00-\x7f]/.test(b[0])?1:0)-(/[^\x00-\x7f]/.test(a[0])?1:0))[0][0];
  return Object.entries(g).map(([c,l])=>({n:exibir(c),qt:l.length,v:l.reduce((s,p)=>s+numV(p.valor),0),rotas:new Set(l.map(p=>p.rota+p.data+sOf(p))).size})).sort((a,b)=>b.qt-a.qt)}
function renderRel(){
  if(!$('#relDe').value)relPreset('mes');
  const ls=entregasPeriodo(),veics=[...new Set([...veiculosLista(),...ls.map(p=>p.veic).filter(Boolean)])];
  $('#relVeic').innerHTML='<option value="">Todos os veículos</option>'+veics.map(v=>`<option ${v===relVeic?'selected':''}>${esc(v)}</option>`).join('');
  const sel=relVeic?ls.filter(p=>p.veic===relVeic):ls;
  const tot=sel.reduce((s,p)=>s+numV(p.valor),0);
  $('#relTiles').innerHTML=[[sel.length,'entregas'],[brl(tot),'valor entregue'],[new Set(sel.map(p=>p.rota+p.data+sOf(p))).size,'rotas'],[sel.length?brl(tot/sel.length):'—','média por entrega']].map(([n,l])=>`<div><b>${n}</b><span>${l}</span></div>`).join('');
  const tab=(tit,col,rows)=>`<h3 class="sub">${tit}</h3><div class="scroll"><table class="rt"><thead><tr><th>${col}</th><th>Entregas</th><th>Rotas</th><th>Valor entregue</th></tr></thead><tbody>${rows.length?rows.map(x=>`<tr><td>${x.n.includes(' · ')?`<b>${esc(placa(x.n))}</b><br><small class="meta">${esc(x.n.split(' · ').slice(1).join(' · '))}</small>`:esc(x.n)}</td><td class="n">${x.qt}</td><td class="n">${x.rotas}</td><td class="n">${brl(x.v)}</td></tr>`).join('')+(rows.length>1?`<tr class="tot"><td>Total</td><td class="n">${rows.reduce((s,x)=>s+x.qt,0)}</td><td class="n"></td><td class="n">${brl(rows.reduce((s,x)=>s+x.v,0))}</td></tr>`:''):'<tr><td colspan="4" class="meta">Nenhuma entrega no período.</td></tr>'}</tbody></table></div>`;
  const semInfo=ls.filter(p=>!p.veic||!p.mot).length;
  $('#relBody').innerHTML=(relVeic?'':tab('Entregas por veículo','Veículo',agrupa(ls,'veic')))+tab(relVeic?`Motoristas no veículo ${esc(placa(relVeic))}`:'Valor entregue por motorista','Motorista',agrupa(sel,'mot'))+
    (relVeic?`<h3 class="sub">Entregas do veículo ${esc(placa(relVeic))}</h3><div class="scroll"><table class="rt"><thead><tr><th>Data</th><th>Pedido</th><th>Cliente</th><th>Rota</th><th>Motorista</th><th>Valor</th></tr></thead><tbody>${sel.sort((a,b)=>a.dEnt.localeCompare(b.dEnt)).map(p=>`<tr><td>${esc(dBRc(p.dEnt))}</td><td>#${p.numero}${p.nota?' / '+esc(p.nota):''}</td><td>${esc(p.cliente)}</td><td>${esc(p.rota||'')}</td><td>${esc(p.mot||'—')}</td><td class="n">${brl(numV(p.valor))}</td></tr>`).join('')||'<tr><td colspan="6" class="meta">Nenhuma entrega.</td></tr>'}</tbody></table></div>`:'')+
    (semInfo?`<p class="msg err" style="margin-top:14px">${semInfo} entrega(s) do período estão em rotas sem veículo ou motorista escolhido e aparecem como "(não informado)".</p>`:'')+
    `<p class="meta">Conta os pedidos com situação "Entregue", pela data em que foram marcados como entregues. Veículo e motorista vêm da rota do pedido naquele dia.</p>`;
  $('#relCsv').hidden=!downloads;
  renderTelhas();renderColagem();
}
/* ---------- TELHAS POR DIA ---------- */
const semAc=t=>String(t||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function modeloTelha(d){
  return semAc(d).replace(/\s+/g,' ').replace(/ALUMINIO\s*(E\s*)?ZINCO|ALUMINIO ZINCADO|ALUMZINCO|ALZINCO|ALUMINIO/g,'ALUZINCO').replace(/TELHADO/g,'TELHA').replace(/\s*\(VENDIDA.*$/,'').trim();
}
// pedidos antigos (só texto): monta o nome no mesmo padrão dos itens do pedido
function modeloTexto(t){
  const x=modeloTelha(t),pf=(x.match(/TP\s*(25|40)/)||[])[1]||'25',ch=(x.match(/CH\s*(2[68])/)||[])[1]||'28';
  if(/FORRO|TERMOACUST/.test(x))return `TELHA FORRO (TELHA + EPS + CHAPA) TP${pf} (CH2`;
  if(/SANDUICHE|SANDUCHE/.test(x))return `TELHA SANDUICHE TP${pf} (CH${ch})`;
  if(/EPS|ISOPOR/.test(x))return `TELHA COM EPS TP${pf} FORMATO TELHA (CH${ch})`;
  if(/ONDULAD/.test(x))return `TELHA ALUZINCO ONDULADA (CH${ch})`;
  if(/ALUZINCO|GALVALUME/.test(x))return `TELHA ALUZINCO TP${pf} (CH${ch})`;
  return x.replace(/\s*\(.*$/,'').trim();
}
const nBR=t=>Number(String(t).replace(/\.(?=\d{3}\b)/g,'').replace(',','.'))||0;
// itens de telha do pedido: [{modelo,qtd,un,texto}] — usa a quantidade do corpo do pedido
function telhasDoPedido(p){
  const out=[];
  if(Array.isArray(p.telhasPed)&&p.telhasPed.length){
    for(const t of p.telhasPed){const d=modeloTelha(t.descricao);if(!/^TELHA/.test(d)||!(t.qtd>0))continue;
      const un=t.unidade==='pc'?'pc':t.unidade==='m2'?'m2':'m';out.push({modelo:d,qtd:+t.qtd,un,texto:false})}
    return out;
  }
  for(const raw of String(p.telhas||'').split(/\n/)){
    const l=raw.trim();if(!/telha/i.test(l)||/^\d*\s*(cumeeira|pintura|bobina)/i.test(l))continue;
    let m=l.match(/^([\d.,]+)\s*(?:m|mt|mts|metros)\b\.?\s*(?:de\s+)?(telhas?\b.*?)(?:\s*[:(\-–]\s.*|\s+\d+\s*(?:x|de)\s.*)?$/i);
    if(m){out.push({modelo:modeloTexto(m[2]),qtd:nBR(m[1]),un:'m',texto:true});continue}
    m=l.match(/^(\d+)\s+(telhas?\b.*?)\s+(?:de\s+)?(\d+[.,]\d+)\s*m\b/i);
    if(m){out.push({modelo:modeloTexto(m[2]),qtd:+m[1]*nBR(m[3]),un:'m',texto:true});continue}
  }
  return out;
}
// pedidos que ainda não passaram pela colagem; telhas que vão para a colagem
const FALTA_COLAR=['novo','corte','cortado','colagem'];
const colavel=m=>/SANDUICHE|EPS|FORRO/.test(m);
function telhasPorDia(){
  const h=hoje(),de=$('#telDe').value,ate=$('#telAte').value,atr=$('#telAtr').checked,modo=$('#telModo').value,falta=modo==='falta',corte=modo==='corte',ent=modo==='todas'&&$('#telEnt').checked;
  const ls=pedidos.filter(p=>p.data&&p.status!=='cancelado'&&(!falta||FALTA_COLAR.includes(p.status))&&(!corte||['novo','corte'].includes(p.status))&&(ent||p.status!=='entregue')&&(p.data>=de||(atr&&p.data<h&&p.status!=='entregue'))&&(!ate||p.data<=ate));
  const dias={};
  for(const p of ls)for(const t of telhasDoPedido(p)){
    const d=(dias[p.data]||={}),k=t.modelo,r=(d[k]||={modelo:k,m:0,pc:0,m2:0,peds:new Set(),texto:false});
    r[t.un]+=t.qtd;r.peds.add(p.numero);if(t.texto)r.texto=true;
  }
  const semQt=ls.filter(p=>/telha/i.test(p.telhas||'')&&!telhasDoPedido(p).length);
  return{dias,semQt};
}
const fmtN=(n,c=2)=>n?n.toLocaleString('pt-BR',{minimumFractionDigits:c,maximumFractionDigits:c}):'';
function renderTelhas(){
  if(!$('#telDe').value){const d=new Date();$('#telDe').value=hoje();d.setDate(d.getDate()+14);$('#telAte').value=isoD(d)}
  const modo=$('#telModo').value,falta=modo==='falta';$('#telEntL').hidden=modo!=='todas';
  document.querySelectorAll('#relAbas [data-relab]').forEach(x=>{if(x.dataset.relab==='tel'||x.dataset.relab==='corte')x.setAttribute('aria-pressed',$('[data-relsec="tel"]').hidden?'false':String(x.dataset.relab===(modo==='corte'?'corte':'tel')))});
  $('#telTit').textContent=modo==='corte'?'Telhas não cortadas, por dia de entrega':'Telhas por dia de entrega';
  $('#telDesc').textContent=modo==='corte'?'Telhas dos pedidos que ainda não foram cortados (na logística ou aguardando corte), pela quantidade do pedido, separadas por modelo e por dia de entrega.':falta?'Todas as telhas dos pedidos ainda não colados (coladas ou não, inclusive as que não precisam colar), pela quantidade do pedido, separadas por modelo e por dia de entrega. Pedidos já colados, em separação, na rota ou entregues não entram.':'Todas as telhas programadas, pela quantidade do pedido (não pela observação), separadas por modelo e por dia de entrega.';
  const{dias,semQt}=telhasPorDia(),h=hoje(),ks=Object.keys(dias).sort();
  const tabela=(rows,tit)=>`<div class="scroll"><table class="rt"><thead><tr><th>${tit}</th><th>Metros</th><th>Peças</th><th>m²</th><th>Pedidos</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.modelo)}${r.texto?' <span class="warn" title="Pedido antigo sem itens lidos — quantidade tirada do campo Telhas">*</span>':''}</td><td class="n">${fmtN(r.m)}</td><td class="n">${fmtN(r.pc,0)}</td><td class="n">${fmtN(r.m2)}</td><td><small class="meta">${[...r.peds].sort((a,b)=>a-b).map(n=>'#'+n).join(' ')}</small></td></tr>`).join('')}
    ${rows.length>1?`<tr class="tot"><td>Total</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.m,0))}</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.pc,0),0)}</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.m2,0))}</td><td></td></tr>`:''}</tbody></table></div>`;
  const ord=o=>Object.values(o).sort((a,b)=>(b.m+b.m2+b.pc)-(a.m+a.m2+a.pc));
  const geral={};for(const k of ks)for(const r of Object.values(dias[k])){const g=(geral[r.modelo]||={modelo:r.modelo,m:0,pc:0,m2:0,peds:new Set(),texto:false});g.m+=r.m;g.pc+=r.pc;g.m2+=r.m2;r.peds.forEach(n=>g.peds.add(n));if(r.texto)g.texto=true}
  $('#telBody').innerHTML=!ks.length?`<p class="empty">${modo==='corte'?'Nenhuma telha faltando cortar nesse período.':falta?'Nenhuma telha faltando colar nesse período.':'Nenhuma telha programada nesse período.'}</p>`:
    ks.map(k=>`<h3 class="sub">${k<h?'<span class="warn">Atrasado</span> ':''}${k===h?'Hoje · ':''}${esc(new Date(k+'T12:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}))}</h3>${tabela(ord(dias[k]),'Modelo')}`).join('')+
    (ks.length>1?`<h3 class="sub">Total do período, por modelo</h3>${tabela(ord(geral),'Modelo')}`:'')+
    (Object.values(geral).some(r=>r.texto)?'<p class="meta">* Pedido lançado antes da leitura dos itens: a quantidade veio do campo Telhas do pedido. Confira.</p>':'')+
    (semQt.length?`<p class="msg err">Sem quantidade de telha legível no pedido: ${semQt.map(p=>'#'+p.numero).join(', ')} — edite o campo Telhas ou relance a foto.</p>`:'');
  $('#telCsv').hidden=!downloads;
}
$('#telDe').onchange=renderTelhas;$('#telAte').onchange=renderTelhas;$('#telAtr').onchange=renderTelhas;$('#telModo').onchange=renderTelhas;$('#telEnt').onchange=renderTelhas;
$('#telCsv').onclick=async()=>{
  const{dias}=telhasPorDia(),n=v=>v?v.toFixed(2).replace('.',','):'';
  const rows=[['Data de entrega','Modelo','Metros','Peças','m²','Pedidos']];
  for(const k of Object.keys(dias).sort())for(const r of Object.values(dias[k]).sort((a,b)=>a.modelo.localeCompare(b.modelo)))rows.push([dBRc(k),r.modelo,n(r.m),r.pc?String(r.pc):'',n(r.m2),[...r.peds].sort((a,b)=>a-b).map(x=>'#'+x).join(' ')]);
  try{await downloads.save({filename:`${{falta:'telhas-faltam-colar',corte:'telhas-nao-cortadas'}[$('#telModo').value]||'telhas-por-dia'}-${$('#telDe').value}-a-${$('#telAte').value}.csv`,data:'﻿'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\r\n')});toast('Planilha gerada')}catch(e){toast('Download cancelado')}
};
$('#relPres').onclick=e=>{const b=e.target.closest('[data-pr]');if(b)relPreset(b.dataset.pr)};
$('#relDe').onchange=renderRel;$('#relAte').onchange=renderRel;
$('#relVeic').onchange=e=>{relVeic=e.target.value;renderRel()};
$('#relCsv').onclick=async()=>{
  const ls=entregasPeriodo().filter(p=>!relVeic||p.veic===relVeic);
  const rows=[['Data entrega','Pedido','Nº','Cliente','Rota','Veículo','Motorista','Valor'],...ls.map(p=>[dBRc(p.dEnt),'#'+p.numero,p.nota,p.cliente,p.rota,p.veic,p.mot,numV(p.valor).toFixed(2).replace('.',',')])];
  try{await downloads.save({filename:`relatorio-entregas-${$('#relDe').value}-a-${$('#relAte').value}.csv`,data:'﻿'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\r\n')});toast('Planilha gerada')}catch(e){toast('Download cancelado')}
};

// ---------- COLAGEM EXECUTADA POR DIA ----------
const metrosCol=p=>(p.telhasPed||[]).filter(t=>(t.unidade||'m')==='m').reduce((a,t)=>a+(+t.qtd||0),0);
function colagensPeriodo(){
  const de=$('#colDe').value,ate=$('#colAte').value,out=[];
  for(const p of pedidos){
    if(p.colagem?.t)out.push({p,t:p.colagem.t,por:p.colagem.por||[],tipo:'Total',m:metrosCol(p),obs:''});
    for(const x of p.colagemParcial||[])out.push({p,t:x.t,por:x.por||[],tipo:'Parcial',m:0,obs:x.obs||''});
  }
  return out.map(c=>({...c,dia:isoD(c.t)})).filter(c=>(!de||c.dia>=de)&&(!ate||c.dia<=ate)).sort((a,b)=>a.t.localeCompare(b.t));
}
function renderColagem(){
  if(!$('#colDe').value){$('#colDe').value=hoje().slice(0,8)+'01';$('#colAte').value=hoje()}
  const ls=colagensPeriodo(),h=hoje(),dias={},geral={},pes={},parc={};
  const soma=(o,p)=>{for(const t of telhasDoPedido(p)){const r=(o[t.modelo]||={modelo:t.modelo,m:0,pc:0,m2:0,peds:new Set()});r[t.un]+=t.qtd;r.peds.add(p.nota?'Nº '+p.nota:'#'+p.numero)}};
  for(const c of ls){if(c.tipo==='Parcial'){(parc[c.dia]||=[]).push(c);continue}
    soma(dias[c.dia]||={},c.p);soma(geral,c.p);for(const n of c.por){const g=(pes[n]||={n,q:0,m:0});g.q++;g.m+=c.m}}
  const ord=o=>Object.values(o).sort((a,b)=>(b.m+b.m2+b.pc)-(a.m+a.m2+a.pc));
  const tabela=rows=>`<div class="scroll"><table class="rt"><thead><tr><th>Modelo</th><th>Metros</th><th>Peças</th><th>m²</th><th>Pedidos</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.modelo)}</td><td class="n">${fmtN(r.m)}</td><td class="n">${fmtN(r.pc,0)}</td><td class="n">${fmtN(r.m2)}</td><td>${[...r.peds].map(esc).join(', ')}</td></tr>`).join('')}
    ${rows.length>1?`<tr class="tot"><td>Total</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.m,0))}</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.pc,0),0)}</td><td class="n">${fmtN(rows.reduce((s,r)=>s+r.m2,0))}</td><td>${new Set(rows.flatMap(r=>[...r.peds])).size} pedido(s)</td></tr>`:''}</tbody></table></div>`;
  const ks=[...new Set([...Object.keys(dias),...Object.keys(parc)])].sort().reverse();
  const pr=Object.values(pes).sort((a,b)=>b.m-a.m||b.q-a.q);
  $('#colBody').innerHTML=!ks.length?'<p class="empty">Nenhuma colagem no período.</p>':
    ks.map(k=>`<h3 class="sub">${k===h?'Hoje · ':''}${esc(new Date(k+'T12:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}))}</h3>${dias[k]?tabela(ord(dias[k])):''}${parc[k]?`<p class="meta">Colagem parcial: ${parc[k].map(c=>`${c.p.nota?'Nº '+esc(c.p.nota):'#'+c.p.numero} ${esc(c.p.cliente||'')} (${esc(c.por.join(', '))}${c.obs?' · '+esc(c.obs):''})`).join('; ')}</p>`:''}`).join('')+
    (ks.length>1&&Object.keys(geral).length?`<h3 class="sub">Total do período, por modelo</h3>${tabela(ord(geral))}`:'')+
    (pr.length?`<h3 class="sub">Por colador no período</h3><div class="scroll"><table class="rt"><thead><tr><th>Colador</th><th>Pedidos colados</th><th>Metros</th></tr></thead><tbody>${pr.map(g=>`<tr><td>${esc(g.n)}</td><td class="n">${g.q}</td><td class="n">${fmtN(g.m)}</td></tr>`).join('')}</tbody></table></div><p class="meta">Quando mais de uma pessoa colou o mesmo pedido, os metros contam para cada uma.</p>`:'');
  $('#colCsv').hidden=!downloads;
}
$('#colDe').onchange=renderColagem;$('#colAte').onchange=renderColagem;
$('#colCsv').onclick=async()=>{
  const rows=[['Data','Modelo','Metros','Peças','m²','Pedido','Nº','Cliente','Equipe','Colagem']],n=v=>v?v.toFixed(2).replace('.',','):'';
  for(const c of colagensPeriodo()){const ts=c.tipo==='Total'?telhasDoPedido(c.p):[];const base=['#'+c.p.numero,c.p.nota||'',c.p.cliente||'',c.por.join(', '),c.tipo+(c.obs?' · '+c.obs:'')];
    if(!ts.length)rows.push([dBRc(c.dia),'','','','',...base]);else for(const t of ts)rows.push([dBRc(c.dia),t.modelo,t.un==='m'?n(t.qtd):'',t.un==='pc'?String(t.qtd):'',t.un==='m2'?n(t.qtd):'',...base])}
  try{await downloads.save({filename:`colagem-${$('#colDe').value}-a-${$('#colAte').value}.csv`,data:'﻿'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\r\n')});toast('Planilha gerada')}catch(e){toast('Download cancelado')}
};
// abas do relatório: Entregas · Telhas programadas · Colagem executada (lembra a última aberta)
$('#relAbas').onclick=e=>{const b=e.target.closest('[data-relab]');if(!b)return;let k=b.dataset.relab;
  if(k==='corte'||k==='tel'){const m=$('#telModo');if(k==='corte'){if(m.value!=='corte'){m.dataset.ant=m.value;m.value='corte'}}else if(m.value==='corte')m.value=m.dataset.ant||'falta'}
  const sec=k==='corte'?'tel':k;try{localStorage.setItem('brad_relaba',k)}catch(_){}
  document.querySelectorAll('#relAbas [data-relab]').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('[data-relsec]').forEach(x=>x.hidden=x.dataset.relsec!==sec);if(sec==='tel')renderTelhas()};
{let k='ent';try{k=localStorage.getItem('brad_relaba')||'ent'}catch(_){}const b=document.querySelector(`#relAbas [data-relab="${k}"]`);if(b&&k!=='ent')b.click()}
