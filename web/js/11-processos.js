/* Processos: registro de todas as operações nos pedidos, com opção de desfazer */
let procs=[],procUnsub=null,procCtx=null,procFiltro={q:'',por:'',acao:'',de:'',ate:''};
const PROC_IGN=['atualizado','hist','fotoCorte'];
const PROC_OCULTO=['naRota','antesRota','fcUrl'];
const PROC_CAMPO={status:'Status',rota:'Rota',data:'Data de entrega',saida:'Saída',cliente:'Cliente',codCliente:'Cód. cliente',telefone:'WhatsApp',cidade:'Cidade',endereco:'Endereço',endManual:'Origem do endereço',localGps:'GPS',loja:'Loja',vendedor:'Vendedor',telhas:'Telhas',telhasPed:'Telhas do pedido',itens:'Outros materiais',valor:'Valor',nota:'Nº da nota',obs:'Observações',veiculo:'Veículo',motorista:'Motorista',rotaOrdem:'Ordem na rota',fotoId:'Foto do pedido',midias:'Fotos/vídeos',redesp:'Redespacho',retorno:'Retorno',colagem:'Colagem',colagemParcial:'Colagem parcial',confTelhas:'Conferência das telhas',fonte:'Origem do endereço',numero:'Nº do pedido',criadoPor:'Criado por'};
const procNome=k=>PROC_CAMPO[k]||k;
const procVal=(k,v)=>{if(v==null||v==='')return '—';if(k==='status')return stOf(v).n;if(k==='data')return dBRc(v);if(k==='valor'&&!isNaN(+v))return brl(+v);if(typeof v==='boolean')return v?'sim':'não';if(typeof v==='object')return '(alterado)';const s=String(v).replace(/\s+/g,' ');return s.length>50?s.slice(0,48)+'…':s};
const procChaves=(a,b)=>[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>k!=='id'&&!PROC_IGN.includes(k)&&JSON.stringify(a?.[k]??null)!==JSON.stringify(b?.[k]??null));
const procPick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o&&o[k]!==undefined?o[k]:null]));
async function regProc(antes,depois,ctx){
  try{
    const p=depois||antes;if(!p)return;let acao,det,ks=[];
    if(!antes){acao='Inclusão';det=`Pedido criado${p.status?' em '+stOf(p.status).n:''}${p.rota?' · rota '+p.rota:''}${p.data?' · entrega '+dBRc(p.data):''}`}
    else if(!depois){acao='Exclusão';det='Pedido excluído'}
    else{ks=procChaves(antes,depois);if(!ks.length)return;const vis=ks.filter(k=>!PROC_OCULTO.includes(k));
      if(ks.includes('status')){acao='Status';det=`${stOf(antes.status).n} → ${stOf(depois.status).n}`;const o=vis.filter(k=>k!=='status');if(o.length)det+=' · também: '+o.map(k=>`${procNome(k)}: ${procVal(k,antes[k])} → ${procVal(k,depois[k])}`).join(' · ')}
      else{acao='Edição';det=(vis.length?vis:ks).map(k=>`${procNome(k)}: ${procVal(k,antes[k])} → ${procVal(k,depois[k])}`).join(' · ')}}
    if(ctx&&ctx.acao){det=`${ctx.det||''}${det?' — '+det:''}`;acao=ctx.acao}
    const r={t:new Date().toISOString(),por:eu.nome||'Dono',login:eu.login||'',pedidoId:p.id,numero:p.numero||'',nota:p.nota||'',cliente:p.cliente||'',acao,det,
      antes:!antes?null:!depois?antes:procPick(antes,ks),depois:!depois?null:!antes?null:procPick(depois,ks),ref:ctx&&ctx.ref||null};
    const id='pr'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    if(db){await db.collection('processos').doc(id).set(r)}else{procs=[{...r,id},...procs];if(document.body.dataset.v==='processos')renderProc()}
  }catch(e){}
}
async function desfazerProc(r){
  if(bloqueado())return;
  if(r.desfeito)return toast('Essa operação já foi desfeita');
  const cur=todosPedidos.find(x=>x.id===r.pedidoId);
  const ctx={acao:'Desfeito',det:`Desfeita: ${r.acao}${r.numero?'':''}`,ref:r.id};
  let ok=false;
  if(r.acao==='Inclusão'||(!r.antes&&!r.depois)){
    if(!cur)return toast('O pedido já não existe');
    if(!confirm(`Desfazer a inclusão vai EXCLUIR o pedido #${cur.numero} (${cur.cliente}). Continuar?`))return;
    if(col){try{await col.doc(cur.id).delete()}catch(e){return toast('Sem permissão para excluir')}}else{todosPedidos=todosPedidos.filter(x=>x.id!==cur.id);aplicarFiltro();refresh()}
    await regProc(cur,null,ctx);ok=true;
  }else if(!r.depois){
    if(cur)return toast('O pedido já existe de novo — nada a desfazer');
    if(!confirm(`Restaurar o pedido #${r.numero} (${r.cliente}) que foi excluído?`))return;
    const p={...r.antes,id:r.pedidoId,atualizado:new Date().toISOString()};log(p,'Restaurado (exclusão desfeita)');
    procCtx=ctx;try{ok=await salvar(p)}finally{procCtx=null}
  }else{
    if(!cur)return toast('O pedido foi excluído — desfaça a exclusão primeiro');
    const ks=Object.keys(r.depois);
    const mudou=ks.filter(k=>JSON.stringify(cur[k]??null)!==JSON.stringify(r.depois[k]??null)&&!PROC_OCULTO.includes(k));
    const txt=`Desfazer no pedido #${r.numero} (${r.cliente}):\n${r.det}`+(mudou.length?`\n\nAtenção: depois dessa operação, estes campos foram alterados de novo: ${mudou.map(procNome).join(', ')}. Desfazer volta eles para o valor de antes dessa operação.`:'');
    if(!confirm(txt))return;
    const p={...cur,atualizado:new Date().toISOString()};
    for(const k of ks){const v=r.antes?r.antes[k]:null;if(v==null)delete p[k];else p[k]=v}
    log(p,`Desfeito: ${r.acao}`);
    procCtx=ctx;try{ok=await salvar(p)}finally{procCtx=null}
  }
  if(!ok)return;
  const marca={desfeito:{t:new Date().toISOString(),por:eu.nome||'Dono'}};
  if(db){try{await db.collection('processos').doc(r.id).update(marca)}catch(e){}}else{procs=procs.map(x=>x.id===r.id?{...x,...marca}:x);renderProc()}
  toast('Operação desfeita');
}
function renderProc(){
  if(db&&!procUnsub){procUnsub=db.collection('processos').onSnapshot(s=>{procs=toRows(s);if(document.body.dataset.v==='processos')renderProc()},()=>{})}
  const el=$('#procBody');if(!el)return;
  if(!eu.perms){const abas=`<div class="chips" style="margin-bottom:10px"><button type="button" class="chip" data-paba="ops" aria-pressed="${procAba==='ops'}">Operações nos pedidos</button><button type="button" class="chip" data-paba="apar" aria-pressed="${procAba==='apar'}">Aparelhos e acessos</button></div>`;
    if(procAba==='apar'){el.innerHTML=abas+htmlAparelhos();return}
    setTimeout(()=>{if(!el.querySelector('[data-paba]'))el.insertAdjacentHTML('afterbegin',abas)},0)}
  const f=procFiltro,q=f.q.trim().replace(/^#/,'');
  const ls=procs.filter(r=>(!q||String(r.numero)===q||String(r.nota)===q||normN(r.cliente).includes(normN(q)))&&(!f.por||normN(r.por)===normN(f.por))&&(!f.acao||r.acao===f.acao)&&(!f.de||r.t.slice(0,10)>=f.de)&&(!f.ate||r.t.slice(0,10)<=f.ate)).sort((a,b)=>b.t.localeCompare(a.t));
  const pors=(()=>{const m=new Map();for(const n of [...procs.map(r=>r.por),...usuarios.filter(u=>u.ativo!==false).map(u=>u.nome||u.login)])if(n){const k=normN(n);if(!m.has(k))m.set(k,String(n).toUpperCase())}return [...m.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'))})(),acoes=['Inclusão','Edição','Status','Exclusão','Desfeito'];
  const MAX=300,cor={'Inclusão':'#00a05a','Edição':'#0a5cff','Status':'#7a5cff','Exclusão':'#e6261f','Desfeito':'#8a939e'};
  const podeDesf=!soLeitura();
  el.innerHTML=`<div class="box" style="gap:10px"><h2 style="margin:0">Processos</h2>
    <p class="meta" style="margin:0">Todas as operações feitas nos pedidos: inclusão, edição, mudança de status e exclusão, com quem fez e quando. Use <b>Desfazer</b> para voltar o pedido ao que era antes daquela operação.</p>
    <div class="procf">
      <label>Pedido, nota ou cliente<input id="prQ" value="${esc(f.q)}" placeholder="Ex.: 1022"></label>
      <label>Usuário<select id="prPor"><option value="">Todos</option>${pors.map(x=>`<option ${x===f.por?'selected':''}>${esc(x)}</option>`).join('')}</select></label>
      <label>Operação<select id="prAcao"><option value="">Todas</option>${acoes.map(x=>`<option ${x===f.acao?'selected':''}>${x}</option>`).join('')}</select></label>
      <label>De<input type="date" id="prDe" value="${f.de}"></label>
      <label>Até<input type="date" id="prAte" value="${f.ate}"></label>
    </div><div class="meta">${ls.length} operação(ões)${ls.length>MAX?` — mostrando as ${MAX} mais recentes`:''}</div></div>
    ${ls.length?`<div class="proclist">${ls.slice(0,MAX).map(r=>`<div class="procrow ${r.desfeito?'desf':''}">
      <div class="proct"><b>${esc(dh(r.t))}</b><span>${esc(r.por||'—')}</span></div>
      <div class="procm"><div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span class="st" style="--c:${cor[r.acao]||'#8a939e'}">${esc(r.acao)}</span><b>#${esc(r.numero)}</b>${r.nota?`<span class="num">Nº ${esc(r.nota)}</span>`:''}<span>${esc(r.cliente)}</span></div>
        <div class="procd">${esc(r.det||'')}</div>
        ${r.desfeito?`<div class="meta">↩ Desfeita por ${esc(r.desfeito.por)} em ${esc(dh(r.desfeito.t))}</div>`:''}</div>
      <div class="proca">${!r.desfeito&&podeDesf?`<button class="btn" data-prdesf="${esc(r.id)}">↩ Desfazer</button>`:''}</div></div>`).join('')}</div>`
    :`<p class="empty">${procs.length?'Nenhuma operação com esses filtros.':'Nenhuma operação registrada ainda. A partir de agora, tudo o que for feito nos pedidos aparece aqui.'}</p>`}`;
}
document.addEventListener('input',e=>{if(e.target.id==='prQ'){procFiltro.q=e.target.value;clearTimeout(renderProc.t);renderProc.t=setTimeout(()=>{renderProc();const i=$('#prQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250)}});
document.addEventListener('change',e=>{const m={prPor:'por',prAcao:'acao',prDe:'de',prAte:'ate'}[e.target.id];if(m){procFiltro[m]=e.target.value;renderProc()}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-prdesf]');if(!b)return;const r=procs.find(x=>x.id===b.dataset.prdesf);if(!r)return;b.disabled=true;try{await desfazerProc(r)}finally{b.disabled=false}});

// ---------- APARELHOS E ACESSOS (só master) ----------
let procAba='ops',acessos=[],acessosUnsub=null;
function htmlAparelhos(){
  if(db&&!acessosUnsub){acessosUnsub=db.collection('acessos').onSnapshot(s=>{acessos=toRows(s);if(document.body.dataset.v==='processos'&&procAba==='apar')renderProc()},()=>{})}
  const pess={};for(const a of acessos)(pess[a.login||a.uid]||=[]).push(a);
  const ks=Object.keys(pess).sort((a,b)=>String(pess[a][0].nome||a).localeCompare(String(pess[b][0].nome||b),'pt-BR'));
  const dt=t=>t?new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
  const rec=7*864e5;
  return `<div class="box"><h2 style="margin:0 0 4px">Aparelhos e acessos</h2><p class="meta" style="margin:0">Cada aparelho em que o usuário entrou no BRad. Quando alguém entra por um aparelho novo, você recebe um aviso no sino. Limpar os dados do navegador faz o aparelho aparecer como novo.</p></div>`+
   (!ks.length?'<p class="empty">Nenhum acesso registrado ainda. Os aparelhos aparecem aqui a partir do próximo login de cada usuário.</p>':
   ks.map(k=>{const l=pess[k].sort((a,b)=>String(b.ultimo).localeCompare(String(a.ultimo)));
     return `<h3 class="sub">${esc(l[0].nome||k)} <small class="meta">${esc(l[0].login||'')} · ${l.length} aparelho(s)</small></h3><div class="scroll"><table class="rt"><thead><tr><th>Aparelho</th><th>Primeiro acesso</th><th>Último acesso</th><th>Acessos</th></tr></thead><tbody>${l.map(a=>`<tr><td>${esc(a.aparelho||'?')}${Date.now()-new Date(a.primeiro).getTime()<rec?' <span class="st" style="--c:#e6261f">novo</span>':''}</td><td>${dt(a.primeiro)}</td><td>${dt(a.ultimo)}</td><td class="n">${a.vezes||1}</td></tr>`).join('')}</tbody></table></div>`}).join(''));
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-paba]');if(!b)return;procAba=b.dataset.paba;renderProc()});
