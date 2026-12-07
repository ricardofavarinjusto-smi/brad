/* Corte e Colagem (painéis e confirmação) e consulta do vendedor */
/* ---------- INDÚSTRIA / COLAGEM ---------- */
/* ---------- painel do módulo Colagem ---------- */
const catTelha=m=>/FORRO/.test(m)?'forro':/SANDUICHE/.test(m)?'sand':/EPS|ISOPOR|TERMO/.test(m)?'eps':'';
const PAIN={
  colagem:{de:'colagem',para:'colado',ag:'pedidos aguardando colagem',feito:'colados aguardando separação',atr:'atrasados na colagem',onde:'na colagem',tit:'Telhas na colagem, por dia de entrega',vir:'Telhas que vão vir pra colagem',antes:['novo','corte','cortado'],nota1:'Conta só os pedidos que estão na colagem (aguardando colagem), pela quantidade do pedido.',nota2:'Pedidos que ainda estão na logística ou no corte e depois passam pela colagem.',cols:[['eps','Com EPS'],['sand','Sanduíche'],['forro','Forro']]},
  industria:{de:'corte',para:'cortado',ag:'pedidos a cortar',feito:'cortados aguardando próxima etapa',atr:'atrasados no corte',onde:'no corte',tit:'Telhas a cortar, por dia de entrega',vir:'',antes:[],todos:true,nota1:'Conta todos os pedidos agendados que ainda não passaram pelo corte — na logística, no corte ou na separação —, pela quantidade do pedido. Pedidos cortados, na colagem ou colados já passaram pelo corte e não entram.',nota2:'',cols:[['eps','Com EPS'],['sand','Sanduíche'],['forro','Forro'],['simp','Telha simples']]}};
const catSetor=(m,cfg)=>{const c=catTelha(m);return c||(cfg.cols.some(x=>x[0]==='simp')&&/^TELHA/.test(m)?'simp':'')};
const jaCortou=p=>['cortado','colagem','colado'].includes(p.status)||(p.hist||[]).some(x=>/^Cortado/.test(x.txt||''));
const pendSetor=(p,c)=>c.todos?(p.status===c.de||(['novo','separacao','separado'].includes(p.status)&&!jaCortou(p)&&telhasDoPedido(p).some(t=>catSetor(t.modelo,c)))):p.status===c.de;
function kpisSetor(k){const c=PAIN[k],h=hoje(),ns=pedidos.filter(p=>pendSetor(p,c)),fe=pedidos.filter(p=>p.status===c.para),atr=ns.filter(p=>p.data&&p.data<h);
  return `<div class="sumk"><div class="cpk"><div class="k"><b>${ns.length}</b><span>${c.ag}</span></div><div class="k"><b>${fe.length}</b><span>${c.feito}</span></div><div class="k ${atr.length?'atr':''}"><b>${atr.length}</b><span>${atr.length?c.atr:'sem atraso'}</span></div></div>${c.todos?(()=>{const grp=[['corte','no corte',p=>p.status==='corte'],['novo','na logística',p=>p.status==='novo'],['separacao','na separação',p=>['separacao','separado'].includes(p.status)]];
    return `<div class="cpk cpk2">${grp.map(([id,tt,f])=>{const ls=ns.filter(f),a=ls.filter(p=>p.data&&p.data<h).length;return `<button type="button" class="k kgo" data-ir="${id}"><b>${ls.length}</b><span>pedidos ${tt}</span><small class="kdet">${a?`<i style="color:#c0262d;font-style:normal">${a} atrasado${a>1?'s':''}</i>`:'sem atraso'}</small></button>`}).join('')}</div>`})():''}</div>`}
function painelSetor(k){
  const c=PAIN[k],h=hoje(),Z=()=>Object.fromEntries([...c.cols.map(x=>[x[0],0]),['pc',0]]);
  const soma=(p,r)=>{let tem=false;for(const t of telhasDoPedido(p)){const ct=catSetor(t.modelo,c);if(!ct)continue;tem=true;if(t.un==='pc')r.pc+=t.qtd;else r[ct]+=t.qtd}return tem};
  const naConta=p=>pendSetor(p,c);
  const falta=pedidos.filter(p=>p.data&&naConta(p)&&telhasDoPedido(p).some(t=>catSetor(t.modelo,c)));
  const dias={},tot=Z();
  for(const p of falta){const kk=p.data<h?'atr':p.data,d=(dias[kk]||={...Z(),peds:new Set()});soma(p,d);soma(p,tot);d.peds.add(p.numero)}
  const atr=pedidos.filter(p=>naConta(p)&&p.data&&p.data<h&&(!c.todos||telhasDoPedido(p).some(t=>catSetor(t.modelo,c)))).sort((a,b)=>a.data.localeCompare(b.data));
  const ks=Object.keys(dias).sort((a,b)=>a==='atr'?-1:b==='atr'?1:a.localeCompare(b));
  const m=v=>v?fmtN(v)+' m':'—',dl=x=>x==='atr'?'⚠ Atrasados':(x===h?'Hoje · ':'')+new Date(x+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'});
  const cel=r=>c.cols.map(([q],i)=>`<td class="n">${m(r[q])}${i===c.cols.length-1&&r.pc?` <small>+${fmtN(r.pc,0)} pç</small>`:''}</td>`).join('');
  const head=t=>`<thead><tr><th>${t}</th>${c.cols.map(x=>`<th>${x[1]}</th>`).join('')}<th>Pedidos</th></tr></thead>`;
  const vt=Z();let vn=0;for(const p of pedidos.filter(x=>c.antes.includes(x.status)))if(soma(p,vt))vn++;
  return `<section class="box cpain">
    ${atr.length?`<div class="catr">⚠ <b>${atr.length} pedido(s) atrasado(s)</b> — ${c.todos?'ainda sem corte':c.onde} com a data de entrega já vencida: ${atr.map(p=>`<span class="chip">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''} · ${esc(dBRc(p.data))}${c.todos?' · '+esc(stOf(p.status).n):''}</span>`).join(' ')}</div>`:''}
    <h3 class="sub" style="margin:4px 0 0">${c.tit}</h3>
    ${ks.length?`<div class="scroll"><table class="rt ctab">${head('Entrega')}<tbody>
      ${ks.map(x=>`<tr class="${x==='atr'?'latr':''}"><td>${dl(x)}</td>${cel(dias[x])}<td class="n">${dias[x].peds.size}</td></tr>`).join('')}
      <tr class="tot"><td>Total</td>${cel(tot)}<td class="n">${falta.length}</td></tr></tbody></table></div>`:`<p class="meta" style="margin:0">Nenhuma telha ${c.onde}.</p>`}
    <p class="meta" style="margin:0">${c.nota1}</p>
    ${c.vir?`<h3 class="sub" style="margin:14px 0 0">${c.vir}</h3>
    ${vn?`<div class="scroll"><table class="rt ctab">${head('')}<tbody><tr class="tot"><td>Total</td>${cel(vt)}<td class="n">${vn}</td></tr></tbody></table></div>`:'<p class="meta" style="margin:0">Nenhuma telha a caminho.</p>'}
    <p class="meta" style="margin:0">${c.nota2}</p>`:''}
  </section>`;
}

function renderSetor(){
  const s=SETOR[setorAtual];if(!s)return;
  {const pn=$('#spainel');if(pn)pn.innerHTML=PAIN[setorAtual]&&!soVerSetor(setorAtual)?painelSetor(setorAtual):''}
  $('#stit').textContent=s.tit;$('#slab').firstChild.textContent=s.lab;$('#sbtn').textContent=s.btn;
  const fila=pedidos.filter(p=>p.status===s.de).sort((a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||a.numero-b.numero);
  $('#sfila').textContent=`${s.fila} (${fila.length})`;
  $('#slist').innerHTML=fila.length?fila.map(p=>cardSetor(p,s.btn)).join(''):'<p class="empty">Nenhum pedido aguardando.</p>';
  {const ex=$('#sextra'),c=PAIN[setorAtual];if(ex){if(c&&c.todos){const ord=(a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||a.numero-b.numero;
    const grp=[['novo','Na logística — ainda vão para o corte'],['separacao','Na separação — ainda sem corte']].map(([st,tt])=>{const ls=pedidos.filter(p=>(st==='separacao'?['separacao','separado'].includes(p.status):p.status===st)&&pendSetor(p,c)).sort(ord);
      return `<h3 class="sub" id="sx-${st}">${tt} (${ls.length})</h3><div class="list">${ls.length?ls.map(p=>cardSetor(p)).join(''):'<p class="empty">Nenhum pedido.</p>'}</div>`});
    ex.innerHTML=grp.join('')}else ex.innerHTML=''}}
  const feitos=pedidos.filter(p=>p.status===s.para).sort((a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||a.numero-b.numero);
  const nomeF=s.para==='cortado'?'Cortados':'Colados';
  $('#sfeitos').innerHTML=`<h3 class="sub">${nomeF} — aguardando a próxima etapa (${feitos.length})</h3><div class="list">${feitos.length?feitos.map(p=>cardSetor(p)).join(''):`<p class="empty">Nenhum pedido ${s.feito} parado aqui.</p>`}</div>`;
}
/* ---------- COLAGEM: total / parcial + equipe ---------- */
const seloParcial=p=>{const ls=p.colagemParcial||[];if(!ls.length||p.status!=='colagem')return '';const u=ls[ls.length-1];
  return `<div class="parcsel">◐ Colagem parcial${ls.length>1?` (${ls.length}x)`:''} · última em ${esc(dBRc((u.t||'').slice(0,10)))} por ${esc((u.por||[]).join(', '))}${u.obs?' — '+esc(u.obs):''}</div>`};
function dialogoColagem(p){
  let d=document.getElementById('colD');if(!d){d=document.createElement('dialog');d.id='colD';document.body.appendChild(d)}
  let tipo=null;const sel=new Set();
  const passo1=()=>{d.innerHTML=`<div class="colwrap"><h2>Confirmar colagem</h2><p class="meta">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''} — ${esc(p.cliente)}</p>
      <div class="colgrid"><button type="button" class="btn ok colbig" data-ct="total">Colagem<br><b>TOTAL</b></button><button type="button" class="btn colbig parc" data-ct="parcial">Colagem<br><b>PARCIAL</b></button></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-cx>Cancelar</button></div></div>`};
  const passo2=()=>{const eq=listaCad('coladores');
    d.innerHTML=`<div class="colwrap"><h2>Colagem ${tipo==='total'?'TOTAL':'PARCIAL'}</h2><p class="meta">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''} — ${esc(p.cliente)}</p>
      <p style="margin:0;font-weight:700">Quem fez a colagem? <span class="meta">(pode marcar mais de um)</span></p>
      <div class="colnomes">${eq.map(n=>`<button type="button" class="colnome ${sel.has(n)?'on':''}" data-cn="${esc(n)}">${esc(n)}</button>`).join('')||'<p class="meta">Nenhum nome cadastrado ainda — adicione abaixo.</p>'}</div>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><input id="colNovo" placeholder="Adicionar outro nome"><button type="button" class="btn" data-cadd>Adicionar</button></div>
      ${tipo==='parcial'?'<label style="display:grid;gap:4px;font-weight:600">O que foi colado (opcional)<input id="colObs" placeholder="Ex.: 4 de 7 telhas"></label>':''}
      <div class="row" style="justify-content:space-between;gap:8px"><button type="button" class="btn" data-cvolta>← Voltar</button><button type="button" class="btn pri" data-cok ${sel.size?'':'disabled'}>Confirmar${sel.size?` (${sel.size})`:''}</button></div></div>`};
  d.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-cx'))return d.close();
    if(b.dataset.ct){tipo=b.dataset.ct;return passo2()}
    if(b.hasAttribute('data-cvolta')){tipo=null;sel.clear();return passo1()}
    if(b.dataset.cn){const n=b.dataset.cn;sel.has(n)?sel.delete(n):sel.add(n);const obs=d.querySelector('#colObs')?.value;passo2();if(obs&&d.querySelector('#colObs'))d.querySelector('#colObs').value=obs;return}
    if(b.hasAttribute('data-cadd')){const n=tituloN((d.querySelector('#colNovo').value||'').trim().replace(/\s+/g,' '));if(!n)return d.querySelector('#colNovo').focus();
      if(!listaCad('coladores').includes(n)){try{await addCad('coladores',n)}catch(err){}}sel.add(n);return passo2()}
    if(b.hasAttribute('data-cok')){if(!sel.size)return;b.disabled=true;const por=[...sel],obs=(d.querySelector('#colObs')?.value||'').trim(),atual=pedidos.find(x=>x.id===p.id)||p,t=new Date().toISOString();
      if(tipo==='total'){const q={...atual,colagem:{tipo:'total',por,t,usuario:eu.nome||''}};log(q,`Colagem TOTAL — equipe: ${por.join(', ')}`);
        const r=await mudar(q,'colado');d.close();if(r){msg($('#smsg'),`✓ Pedido #${p.numero} — ${esc(p.cliente)} marcado como <b>colado</b> (colagem total: ${esc(por.join(', '))}).`,'ok');$('#snum').value=''}}
      else{const q={...atual,colagemParcial:[...(atual.colagemParcial||[]),{t,por,obs,usuario:eu.nome||''}],atualizado:t};log(q,`Colagem PARCIAL — equipe: ${por.join(', ')}${obs?' · '+obs:''}`);
        const r=await salvar(q);d.close();if(r){msg($('#smsg'),`◐ Pedido #${p.numero} — colagem <b>parcial</b> registrada (${esc(por.join(', '))}). Ele continua aguardando colagem.`,'ok');$('#snum').value='';renderSetor()}}}
  };
  passo1();d.showModal();
}

async function confirmar(p){
  const s=SETOR[setorAtual],m=$('#smsg');
  if(!p)return msg(m,'Pedido não encontrado. Confira o número.','err');
  if(p.status===s.para||(p.hist||[]).some(h=>h.txt===stOf(s.para).n)&&p.status!==s.de)return msg(m,`Pedido #${p.numero} já foi ${s.feito}.`,'err');
  if(p.status!==s.de)return msg(m,`Pedido #${p.numero} (${esc(p.cliente)}) não está ${s.fila.toLowerCase()}. Situação: <b>${stOf(p.status).n}</b>.`,'err');
  if(setorAtual==='colagem')return dialogoColagem(p);
  const r=await mudar(p,s.para);
  if(r){msg(m,`✓ Pedido #${p.numero} — ${esc(p.cliente)} marcado como <b>${s.feito}</b>.`,'ok');$('#snum').value=''}
}
$('#fsetor').addEventListener('submit',e=>{e.preventDefault();confirmar(acharPedido($('#snum').value))});
$('#sextra').onclick=e=>{const z=e.target.closest('[data-z]');if(z)return ampliar(imgOf(z.dataset.z))};
$('#sfeitos').onclick=async e=>{const z=e.target.closest('[data-z]');if(z)return ampliar(imgOf(z.dataset.z));const ed=e.target.closest('[data-ed]');if(ed)return abrir(ed.dataset.ed);const b=e.target.closest('[data-st]');if(!b)return;const o=pedidos.find(x=>x.id===b.dataset.id);if(o)await mudar(o,b.dataset.st)};
$('#slist').onclick=e=>{
  const z=e.target.closest('[data-z]');if(z)return ampliar(imgOf(z.dataset.z));
  const b=e.target.closest('[data-fz]');if(b)confirmar(pedidos.find(p=>p.id===b.dataset.fz));
};

/* ---------- VENDEDOR: CONSULTA ---------- */
let consNum='';
function renderConsulta(){
  if(!consNum){$('#cres').innerHTML='';return}
  const p=acharPedido(consNum);
  if(!p){const outro=soProprios()&&(()=>{const n=String(consNum||'').replace(/^#/,'').trim().toLowerCase();return todosPedidos.some(x=>String(x.numero)===n||String(x.nota||'').trim().toLowerCase()===n)})();
    $('#cres').innerHTML=`<p class="msg err">${outro?'Pedido de outro vendedor.':'Pedido não encontrado. Confira o número.'}</p>`;return}
  const s=stOf(p.status);
  $('#cres').innerHTML=`<div class="box" style="--c:${s.c}">
    <div class="row"><span class="num">#${p.numero}${p.nota?' · Nº '+esc(p.nota):''}</span></div>
    <h2>${esc(p.cliente)}</h2>
    <div class="situ">${s.n}</div>
    ${stepper(p)}
    ${p.fotoId?`<span class="thumbw" data-z="${esc(p.fotoId)}"><img class="thumb" src="${imgOf(p.fotoId)}" alt="Cópia do pedido" loading="lazy"></span>`:''}
    <div class="meta">Entrega: ${p.data?esc(p.data.split('-').reverse().join('/')):'sem data'} · ${esc(p.cidade||'')}</div>
    ${p.itens?`<p class="itens">${esc(p.itens)}</p>`:''}
    <ul class="tl">${(p.hist||[]).slice().reverse().map(h=>`<li>${esc(h.txt)}<small>${dh(h.t)}${h.por?' · '+esc(h.por):''}</small></li>`).join('')}</ul>
  </div>`;
}
$('#fcons').addEventListener('submit',e=>{e.preventDefault();consNum=$('#cnum').value;renderConsulta()});
