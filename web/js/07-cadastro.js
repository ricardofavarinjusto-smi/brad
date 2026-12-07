/* Cadastros e usuários/liberações */
/* ---------- CADASTRO ---------- */
let cadMsg='';
function usoCad(tp,n){
  if(tp==='rotas')return pedidos.filter(p=>p.rota===n&&!['entregue','cancelado'].includes(p.status)).length;
  if(tp==='vendedores')return 0;
  const k=tp==='veiculos'?'veiculo':'motorista';return Object.values(rotasInfo).filter(i=>i.data>=hoje()&&i[k]===n).length;
}
let vendRodando=false,vendLog='';
function blocoVend(){
  if(eu.perms)return '';
  const sem=todosPedidos.filter(p=>!p.vendedor&&p.status!=='cancelado'),cf=sem.filter(p=>p.fotoId);
  const cont={};for(const p of todosPedidos)if(p.vendedor){const k=casarVend(p.vendedor);cont[k]=(cont[k]||0)+1}
  return `<section class="box" id="cad-vend"><h2>Vendedor dos pedidos <small class="num">${sem.length} sem vendedor</small></h2>
    <p class="meta" style="margin:0">Quem tem "Ver somente os pedidos que ele emitiu" só enxerga os pedidos com o nome dele no campo Vendedor. ${vendList().map(v=>`${esc(v)}: ${cont[v]||0}`).join(' · ')}</p>
    ${cf.length?`<button class="btn pri" id="vendLer" ${vendRodando?'disabled':''}>${vendRodando?'Lendo…':`Ler o vendedor na foto de ${cf.length} pedido(s) sem vendedor`}</button>`:''}
    <div id="vendLog" style="display:grid;gap:4px">${vendLog}</div></section>`;
}
async function lerVendedores(){
  if(vendRodando||bloqueado())return;if(!sample)return toast('Leitura automática indisponível aqui');
  vendRodando=true;const ls=todosPedidos.filter(p=>!p.vendedor&&p.status!=='cancelado'&&p.fotoId),res={};let i=0;
  const prog=()=>{const el=$('#vendLog');if(el)el.innerHTML=`<p class="meta">Lendo ${i} de ${ls.length}…</p>`};
  renderCad();
  for(const p0 of ls){i++;prog();
    try{const b=await (await fetch(imgOf(p0.fotoId))).blob();
      const r=await sample.json(`Esta é a foto de um pedido de venda da BR Ferro e Aço. Leia só o nome do VENDEDOR: na nota da BR Ferro e Aço ele fica no campo "FUNCIONARIO:" (abaixo de CIDADE); também pode aparecer como "Vendedor" ou "Vend.". Se for igual ou parecido com um destes, escreva exatamente assim: ${vendList().join(', ')}. Se for outro nome, escreva como aparece. Responda em JSON: {"vendedor":""}`,{images:[b],modelTier:'default'});
      const v=casarVend(r?.vendedor||'');
      if(v){const atual=todosPedidos.find(x=>x.id===p0.id)||p0;if(!atual.vendedor){const q={...atual,vendedor:v,atualizado:new Date().toISOString()};log(q,'Vendedor lido da foto: '+v);await salvar(q)}res[v]=(res[v]||0)+1}else res['(não achou)']=(res['(não achou)']||0)+1;
    }catch(e){res['(erro na leitura)']=(res['(erro na leitura)']||0)+1}
  }
  vendRodando=false;vendLog=`<p class="msg ok">Pronto: ${Object.entries(res).map(([k,n])=>`${esc(k)}: ${n}`).join(' · ')||'nada a ler'}.</p>`;
  if(document.body.dataset.v==='cadastro')renderCad();
}
let cadSec='veiculos',cadSub='vendedores';
function renderCad(){
  const bloco=(tp,tit,campos,dica)=>{
    const ls=listaCad(tp);
    return `<section class="box" id="cad-${tp}"><h2>${tit} <small class="num">${ls.length}</small></h2>
      <div class="g2">${campos}</div>
      <button class="btn pri" data-cadadd="${tp}">Adicionar</button>
      <p class="meta" style="margin:0">${dica}</p>
      <div>${ls.map(n=>{const u=usoCad(tp,n);return `<div class="urow">${tp==='veiculos'?`<b>${esc(placa(n))}</b><span style="flex:1 1 40%">${esc(n.split(' · ').slice(1).join(' · '))}</span>`:`<b>${esc(n)}</b>`}${u?`<span class="num">${tp==='rotas'?u+' pedido(s) em aberto':u+' rota(s) programada(s)'}</span>`:''}<button class="btn" data-cdt="${tp}" data-cdn="${esc(n)}">Excluir</button></div>`}).join('')||'<p class="meta">Nenhum cadastrado.</p>'}</div>
    </section>`};
  const B={
    veiculos:()=>bloco('veiculos','Veículos','<label>Placa<input data-cv="placa" placeholder="ABC-1D23" autocapitalize="characters"></label><label>Marca / modelo / ano<input data-cv="modelo" placeholder="Mercedes-Benz Atego 1418 (2008)"></label>','Aparecem para escolher em cada rota.'),
    rotas:()=>bloco('rotas','Rotas','<label style="grid-column:1/-1">Nome da rota<input data-cv="rota" placeholder="Ex.: CASCAVEL" autocapitalize="characters"></label>','Aparecem no campo "Rota" ao enviar um pedido.'),
    vendedores:()=>bloco('vendedores','Vendedores (funcionários das notas)','<label style="grid-column:1/-1">Nome do vendedor<input data-cv="vend" placeholder="Como aparece em FUNCIONÁRIO na nota"></label>','Além destes, contam como vendedores os nomes fixos ('+VEND.join(', ')+') e os usuários.')+blocoVend(),
    motoristas:()=>bloco('motoristas','Motoristas','<label style="grid-column:1/-1">Nome do motorista<input data-cv="mot" placeholder="Nome"></label>','Aparecem para escolher em cada rota.'),
    coladores:()=>bloco('coladores','Equipe da colagem','<label style="grid-column:1/-1">Nome<input data-cv="col" placeholder="Nome de quem trabalha na colagem"></label>','Aparecem como botões ao confirmar uma colagem (total ou parcial).'),
    cortadores:()=>bloco('cortadores','Equipe do corte','<label style="grid-column:1/-1">Nome<input data-cv="cor" placeholder="Nome de quem trabalha no corte"></label>','Equipe do setor de corte.'),
    migracao:()=>blocoMigracao(),
    endpadrao:()=>'<div id="cadPadrao"></div>',
    usuarios:()=>`<div class="cadnav usub">${[['usuarios','Usuários',usuarios.length],['funcoes','Funções',funcoes.length]].map(([k,n,c])=>`<button type="button" class="cadb ${uSub===k?'on':''}" data-usub="${k}">${n} <small>${c}</small></button>`).join('')}</div>`+(uSub==='funcoes'?blocoFuncoes():blocoUsuarios()+blocoVend())};
  const FUNC=[['vendedores','Vendedores'],['motoristas','Motoristas'],['coladores','Equipe colagem'],['cortadores','Equipe corte']];
  const TOP=[['veiculos','Veículos'],['rotas','Rotas'],['endpadrao','Endereços padrão'],['usuarios','Usuários e liberações'],...(eu.perms?[]:[['migracao','Migração']])];if(cadSec==='func')cadSec='usuarios';
  const ativo=cadSec==='func'?cadSub:cadSec;
  $('#cadBody').innerHTML=(cadMsg?`<p class="msg ok">${cadMsg}</p>`:'')+
    `<div class="cadnav">${TOP.map(([k,n])=>`<button type="button" class="cadb ${cadSec===k?'on':''}" data-csec="${k}">${n}${k==='func'||k==='migracao'?'':` <small>${k==='usuarios'?usuarios.length:k==='endpadrao'?endPadrao.length:listaCad(k).length}</small>`}</button>`).join('')}</div>`+
    B[ativo]();
  cadMsg='';marcarMaster();
  if(ativo==='endpadrao')renderPadrao();
}
$('#cadBody').onclick=async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.csec){cadSec=t.dataset.csec;cadMsg='';return renderCad()}
  if(t.dataset.csub){cadSub=t.dataset.csub;cadMsg='';return renderCad()}
  if(t.id==='vendLer')return lerVendedores();
  if(t.dataset.cadadd){
    const tp=t.dataset.cadadd,box=$('#cad-'+tp),val=k=>(box.querySelector(`[data-cv="${k}"]`)?.value||'').trim().replace(/\s+/g,' ');
    let n='';
    if(tp==='veiculos'){const pl=val('placa').toUpperCase(),md=val('modelo');if(!pl)return box.querySelector('[data-cv=placa]').focus();
      if(listaCad('veiculos').some(v=>placa(v)===pl))return toast('Placa já cadastrada');n=md?`${pl} · ${md}`:pl}
    else if(tp==='motoristas'){n=val('mot');if(!n)return box.querySelector('[data-cv=mot]').focus()}
    else if(tp==='vendedores'){n=tituloN(val('vend'));if(!n)return box.querySelector('[data-cv=vend]').focus()}
    else if(tp==='coladores'){n=tituloN(val('col'));if(!n)return box.querySelector('[data-cv=col]').focus()}
    else if(tp==='cortadores'){n=tituloN(val('cor'));if(!n)return box.querySelector('[data-cv=cor]').focus()}
    else{n=val('rota').toUpperCase();if(!n)return box.querySelector('[data-cv=rota]').focus()}
    if(listaCad(tp).includes(n))return toast('Já cadastrado');
    await addCad(tp,n);cadMsg=`${esc(n)} adicionado.`;return renderCad();
  }
  if(t.dataset.cdt){const tp=t.dataset.cdt,n=t.dataset.cdn;
    if(t.dataset.c!=='1'){const u=usoCad(tp,n);t.dataset.c='1';t.textContent=u?'Em uso — toque p/ excluir':'Confirmar exclusão';return}
    await delCad(tp,n);cadMsg=`${esc(n)} excluído.`;return renderCad()}
};
$('#cadBody').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-cv]')){e.preventDefault();e.target.closest('section').querySelector('[data-cadadd]').click()}});

let uEdit=null,uNovo=false,fEdit=null,uSub='usuarios',funcoes=[];
function vendSel(u){return `<label style="flex-basis:100%;display:grid;gap:4px;color:var(--mut);font-size:14px;font-weight:600">Nome dele como vendedor no pedido<select data-cu="vendedor"><option value="">Igual ao nome do usuário</option>${[...new Set([...vendList(),u?.vendedor].filter(Boolean))].map(v=>`<option ${u?.vendedor===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`}
function permsHtml(pm,u,comVend){return `
    <fieldset class="perm"><legend>Liberações</legend><label style="flex-basis:100%;font-weight:800"><input type="checkbox" data-perm="master" ${pm.includes('master')?'checked':''}> USUÁRIO MASTER — acesso ilimitado a todos os módulos e funções</label></fieldset>
    ${PERM_MODS.map(g=>{const tem=pm.includes('mod:'+g.k)||(!pm.some(x=>String(x).startsWith('mod:'))&&g.subs.some(([k])=>pm.includes(k)));
      return `<fieldset class="perm pmod" data-pmod="${g.k}"><legend><label class="pmodl"><input type="checkbox" data-perm="mod:${g.k}" ${tem?'checked':''}> Módulo ${esc(g.n)}</label></legend>
      ${g.subs.map(([k,n])=>`<label><input type="checkbox" data-perm="${k}" data-sub="${g.k}" ${pm.includes(k)?'checked':''}> ${n}</label>`).join('')}
      ${g.k==='log'?`<div class="psub2"><b>Restrição de pedidos</b>
        <label style="flex-basis:100%"><input type="checkbox" data-perm="leitura" data-sub="log" ${pm.includes('leitura')?'checked':''}> Somente visualização — não pode alterar nenhuma informação</label>
        <label style="flex-basis:100%"><input type="checkbox" data-perm="proprios" data-sub="log" ${pm.includes('proprios')?'checked':''}> Ver somente os pedidos que ele emitiu</label>
${comVend?vendSel(u):''}</div>`:''}
      </fieldset>`}).join('')}`}
function lerPerms(box){
  let perms=[...box.querySelectorAll('[data-perm]:checked')].map(c=>c.dataset.perm);
  perms=perms.filter(k=>{const sb=box.querySelector(`[data-perm="${k}"]`)?.dataset.sub;return !sb||perms.includes('mod:'+sb)});
  for(const g of PERM_MODS)if(perms.includes('mod:'+g.k)&&!g.subs.some(([k])=>perms.includes(k)))return {err:`Marque pelo menos uma função dentro do módulo ${g.n}`};
  if(!perms.includes('master')&&!perms.some(x=>x.startsWith('mod:')))return {err:'Marque pelo menos um módulo'};
  if(perms.includes('master'))perms=['master'];
  return {perms};
}
function blocoFuncoes(){
  if(db&&!dono&&eu.perms)return '<section class="box"><h2>Funções</h2><p class="meta" style="margin:0">Só o dono do app ou um usuário master pode cadastrar funções.</p></section>';
  const fx=fEdit?funcoes.find(x=>x.id===fEdit):null,uso=id=>usuarios.filter(u=>u.funcao===id);
  return `<section class="box" id="cad-funcoes"><h2>Funções <small class="num">${funcoes.length}</small></h2>
    <p class="meta" style="margin:0">Crie uma função (ex.: Vendedor, Motorista, Equipe do corte) com as liberações dela. Depois, no cadastro do usuário, é só escolher a função.</p>
    <label style="display:grid;gap:4px;font-weight:700">Nome da função<input data-cf="nome" value="${esc(fx?.nome||'')}" placeholder="Ex.: Vendedor"></label>
    <div class="permbox">${permsHtml(fx?.perms||[],null,false)}</div>
    <div class="fa">${fx?'<button class="btn" data-fcancel>Cancelar</button>':''}<button class="btn pri" data-fsave>${fx?'Salvar função':'Adicionar função'}</button></div>
    <div>${funcoes.slice().sort((a,b)=>ordAlfa(a.nome,b.nome)).map(x=>{const us=uso(x.id);return `<div class="urow"><b>${esc(x.nome)}</b><span style="flex:1 1 60%">${resumoPerms(x.perms||[])}<br><small class="meta">${us.length?us.length+' usuário(s): '+esc(us.map(u=>u.nome||u.login).join(', ')):'nenhum usuário'}</small></span><button class="btn" data-fedit="${esc(x.id)}">Editar</button><button class="btn" data-fdel="${esc(x.id)}">Excluir</button></div>`}).join('')||'<p class="meta">Nenhuma função cadastrada ainda.</p>'}</div>
  </section>`;
}
async function gravarFuncoes(){if(db){await db.doc('config/funcoes').set({lista:funcoes})}}
async function salvarFuncao(){
  const box=$('#cad-funcoes'),nome=(box.querySelector('[data-cf=nome]').value||'').trim();
  if(!nome)return box.querySelector('[data-cf=nome]').focus();
  if(funcoes.some(x=>normN(x.nome)===normN(nome)&&x.id!==fEdit))return toast('Já existe uma função com esse nome');
  const r=lerPerms(box.querySelector('.permbox'));if(r.err)return toast(r.err);
  const id=fEdit||('f'+Date.now().toString(36));
  const antes=funcoes;funcoes=funcoes.filter(x=>x.id!==id).concat({id,nome,perms:r.perms,atualizado:new Date().toISOString()});
  try{await gravarFuncoes()}catch(e){funcoes=antes;return toast('Não foi possível salvar a função')}
  let falhou=0;const us=usuarios.filter(u=>u.funcao===id&&JSON.stringify(u.perms)!==JSON.stringify(r.perms));
  for(const u of us){const nu={...u,perms:r.perms,atualizado:new Date().toISOString()};
    if(db){try{const{id:uid,...d}=nu;await db.collection('usuarios').doc(uid).set(d)}catch(e){falhou++}}else usuarios=usuarios.map(x=>x.login===u.login?nu:x)}
  cadMsg=`Função ${esc(nome)} ${fEdit?'atualizada':'criada'}.${us.length?` ${us.length-falhou} usuário(s) atualizado(s).`:''}${falhou?` ${falhou} não puderam ser atualizados (sem permissão).`:''}`;fEdit=null;renderCad();
}
function blocoUsuarios(){
  if(db&&!dono&&eu.perms)return '<section class="box"><h2>Usuários</h2><p class="meta" style="margin:0">Só o dono do app ou um usuário master pode cadastrar usuários e liberações.</p></section>';
  const u=uEdit?usuarios.find(x=>x.login===uEdit):null;
  const form=!!(u||uNovo);
  return `<section class="box" id="cad-usuarios"><h2>Usuários <small class="num">${usuarios.length}</small></h2>
    ${form?`<h3 class="sub" style="margin:0">${u?'Editar usuário — '+esc(u.nome||u.login):'Novo usuário'}</h3>
    <div class="g2">
      <label>Nome<input data-cu="nome" value="${esc(u?.nome||'')}" placeholder="Ex.: Ana Paula"></label>
      <label>Usuário (login)<input data-cu="login" value="${esc(u?.login||'')}" ${u?'readonly':''} autocapitalize="none" placeholder="Ex.: anapaula"></label>
      <label style="grid-column:1/-1">Senha${u?' (deixe em branco para manter)':''}<span class="pwwrap"><input data-cu="senha" type="password" autocomplete="new-password" placeholder="${u?'Digite uma nova senha só se quiser trocar':''}"><button type="button" class="pweye" data-pweye aria-label="Mostrar senha" title="Mostrar senha"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></span>${u?'<small class="meta" style="margin:0;font-weight:400">Por segurança, a senha cadastrada não fica guardada de forma legível e não pode ser mostrada. Se o usuário esqueceu, digite uma nova aqui e salve.</small>':''}</label>
    </div>
    <label style="display:grid;gap:4px;font-weight:700">Função<select data-cu="funcao"><option value="">Personalizada — marcar as liberações abaixo</option>${funcoes.slice().sort((a,b)=>ordAlfa(a.nome,b.nome)).map(fx=>`<option value="${esc(fx.id)}" ${u?.funcao===fx.id?'selected':''}>${esc(fx.nome)}</option>`).join('')}</select><small class="meta" style="margin:0;font-weight:400">Escolhendo uma função, o usuário recebe as liberações dela. Para mudar, edite a função em <b>Funções</b>: todos os usuários dela mudam juntos.</small></label>
    <div class="permbox">${permsHtml(u?.perms||[],u,true)}</div>
    <div class="fa"><button class="btn" data-ucancel>Cancelar</button><button class="btn pri" data-usave>${u?'Salvar alterações':'Adicionar usuário'}</button></div>
    <p class="meta" style="margin:0">Cada pessoa entra uma vez com usuário e senha; o aparelho fica lembrado até tocar em Sair. Você (dono do app) entra direto, sem senha.</p>`
    :`<div><button class="btn pri" data-unovo>+ Cadastrar novo usuário</button></div>
    <div>${usuarios.slice().sort((a,b)=>(a.nome||'').localeCompare(b.nome||'')).map(x=>`<div class="urow"><b>${esc(x.nome||x.login)}</b><span style="flex:1 1 60%">${esc(x.login)} · ${(()=>{const fx=funcoes.find(f=>f.id===x.funcao);return fx?`<b>Função ${esc(fx.nome)}</b> · `:''})()}${resumoPerms(x.perms||[])}</span><button class="btn" data-uedit="${esc(x.login)}">Editar</button><button class="btn" data-udel="${esc(x.login)}">Excluir</button></div>`).join('')||'<p class="meta">Nenhum usuário. Enquanto não houver usuários, o app abre direto para todos.</p>'}</div>`}
  </section>`;
}
function resumoPerms(pm){
  if(pm.includes('master'))return 'USUÁRIO MASTER';
  const out=PERM_MODS.filter(g=>modOk(pm,g.k)&&(pm.includes('mod:'+g.k)||g.subs.some(([k])=>pm.includes(k)))).map(g=>{const ss=g.subs.filter(([k])=>pm.includes(k)).map(x=>x[1]);return `${g.n}${g.subs.length>1?' ('+(ss.join(', ')||'nenhuma função')+')':''}`});
  if(pm.includes('leitura'))out.push('SOMENTE VISUALIZAÇÃO');if(pm.includes('proprios'))out.push('só pedidos próprios');
  return out.join(' · ')||'sem liberações';
}
async function salvarUsuario(){
  const box=$('#cad-usuarios'),v=k=>(box.querySelector(`[data-cu="${k}"]`).value||'').trim();
  const login=v('login').toLowerCase().replace(/\s+/g,''),nome=v('nome'),senha=box.querySelector('[data-cu=senha]').value;
  const funcao=v('funcao'),fx=funcoes.find(x=>x.id===funcao);
  let perms;if(fx)perms=[...(fx.perms||[])];else{const r=lerPerms(box.querySelector('.permbox'));if(r.err)return toast(r.err);perms=r.perms}
  if(!nome)return box.querySelector('[data-cu=nome]').focus();
  if(!login)return box.querySelector('[data-cu=login]').focus();
  const old=usuarios.find(x=>x.login===login);
  if(old&&!uEdit)return toast('Esse usuário já existe — use Editar');
  if(!old&&!senha)return box.querySelector('[data-cu=senha]').focus();
  if(senha&&senha.length<SENHA_MIN){box.querySelector('[data-cu=senha]').focus();return toast(`A senha precisa ter pelo menos ${SENHA_MIN} caracteres`)}
  const vendedor=box.querySelector('[data-cu=vendedor]')?.value||'';
  const u={...(old||{}),login,nome,perms,vendedor,funcao:fx?fx.id:null,_senha:senha||'',hash:senha?await hash(login,senha):old.hash,atualizado:new Date().toISOString()};
  const id=login.replace(/[^a-z0-9_-]/g,'_');
  if(db){try{const{id:_,_senha:_s,...d0}=u;const d=window.sbAuth?{...d0,_senha:_s}:d0;await db.collection('usuarios').doc(id).set(d)}catch(err){return toast(dono?'Não foi possível salvar o usuário':'Sem permissão: no compartilhamento do claude.ai, sua conta precisa ser Editor para cadastrar usuários')}}
  else{const{_senha:_s2,...u2}=u;usuarios=usuarios.filter(x=>x.login!==login).concat({...u2,id})}
  cadMsg=`Usuário ${esc(nome)} ${old?'atualizado':'criado'}.`;uEdit=null;uNovo=false;renderCad();
}
$('#cadBody').addEventListener('change',e=>{if(e.target.matches('[data-cu=funcao]'))return aplicarFuncaoForm(e.target);if(e.target.matches('[data-perm=master]'))return marcarMasterBox(e.target.closest('.permbox'));
  if(e.target.matches('[data-perm^="mod:"]')){const k=e.target.dataset.perm.slice(4),fs=e.target.closest('.pmod');if(e.target.checked&&!fs.querySelector('[data-sub]:not([data-perm=leitura]):not([data-perm=proprios]):not([data-perm=verCorte]):not([data-perm=verColagem]):checked'))fs.querySelectorAll('[data-sub]:not([data-perm=leitura]):not([data-perm=proprios]):not([data-perm=verCorte]):not([data-perm=verColagem])').forEach(c=>c.checked=true);marcarBox(e.target.closest('.permbox'))}});
function marcarBox(box){if(!box)return;const sec=box.closest('section'),fsel=sec&&sec.querySelector('[data-cu=funcao]'),trav=!!(fsel&&fsel.value);
  const mEl=box.querySelector('[data-perm=master]'),m=mEl.checked;mEl.disabled=trav;
  for(const fs of box.querySelectorAll('.pmod')){const mod=fs.querySelector('[data-perm^="mod:"]');mod.disabled=m||trav;const on=m||mod.checked;fs.classList.toggle('off',!on);
    fs.querySelectorAll('[data-sub]').forEach(c=>c.disabled=m||!on||trav);fs.querySelectorAll('select').forEach(c=>c.disabled=!m&&!on)}
  box.classList.toggle('trav',trav)}
function marcarMasterBox(box){if(!box)return;const m=box.querySelector('[data-perm=master]').checked;if(m)for(const c of box.querySelectorAll('[data-perm]:not([data-perm=master])'))c.checked=!['proprios','leitura','verCorte','verColagem'].includes(c.dataset.perm);marcarBox(box)}
function marcarMods(){document.querySelectorAll('#cadBody .permbox').forEach(marcarBox)}
function marcarMaster(){document.querySelectorAll('#cadBody .permbox').forEach(b=>{if(b.querySelector('[data-perm=master]').checked)marcarMasterBox(b);else marcarBox(b)})}
function aplicarFuncaoForm(sel){const box=sel.closest('section').querySelector('.permbox'),fx=funcoes.find(x=>x.id===sel.value);
  if(fx){const pm=fx.perms||[];for(const c of box.querySelectorAll('[data-perm]'))c.checked=pm.includes('master')?c.dataset.perm==='master'||!['proprios','leitura','verCorte','verColagem'].includes(c.dataset.perm):pm.includes(c.dataset.perm)}
  marcarBox(box)}
$('#cadBody').addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.hasAttribute('data-pweye')){const i=t.parentElement.querySelector('input');const mostra=i.type==='password';i.type=mostra?'text':'password';t.classList.toggle('on',mostra);t.title=t.ariaLabel=mostra?'Esconder senha':'Mostrar senha';return}
  if(t.hasAttribute('data-usave'))return salvarUsuario();
  if(t.dataset.usub){uSub=t.dataset.usub;uEdit=null;uNovo=false;fEdit=null;cadMsg='';return renderCad()}
  if(t.hasAttribute('data-fsave'))return salvarFuncao();
  if(t.hasAttribute('data-fcancel')){fEdit=null;return renderCad()}
  if(t.dataset.fedit){fEdit=t.dataset.fedit;renderCad();return $('#cad-funcoes').scrollIntoView({block:'start'})}
  if(t.dataset.fdel){if(t.dataset.c!=='1'){t.dataset.c='1';t.textContent='Confirmar exclusão';return}
    const x=funcoes.find(f=>f.id===t.dataset.fdel);if(!x)return;const antes=funcoes;funcoes=funcoes.filter(f=>f.id!==x.id);
    try{await gravarFuncoes()}catch(err){funcoes=antes;return toast('Não foi possível excluir')}
    for(const u of usuarios.filter(u=>u.funcao===x.id)){const nu={...u};delete nu.funcao;if(db){try{const{id:uid,...d}=nu;await db.collection('usuarios').doc(uid).set(d)}catch(err){}}else usuarios=usuarios.map(y=>y.login===u.login?nu:y)}
    cadMsg=`Função ${esc(x.nome)} excluída. Os usuários dela ficaram com as mesmas liberações, como "Personalizada".`;fEdit=null;return renderCad()}
  if(t.hasAttribute('data-ucancel')){uEdit=null;uNovo=false;return renderCad()}
  if(t.hasAttribute('data-unovo')){uNovo=true;uEdit=null;cadMsg='';renderCad();return $('#cad-usuarios [data-cu=nome]')?.focus()}
  if(t.dataset.uedit){uEdit=t.dataset.uedit;renderCad();return $('#cad-usuarios').scrollIntoView({block:'start'})}
  if(t.dataset.udel){if(t.dataset.c!=='1'){t.dataset.c='1';t.textContent='Confirmar exclusão';return}
    const x=usuarios.find(u=>u.login===t.dataset.udel);if(!x)return;
    if(x.login===eu.login){t.dataset.c='';t.textContent='Excluir';return toast('Você não pode excluir o seu próprio usuário enquanto está conectado')}
    if(x.perms?.includes('master')&&usuarios.filter(u=>u.perms?.includes('master')).length<=1&&!dono){t.dataset.c='';t.textContent='Excluir';return toast('Este é o último usuário master — cadastre outro master antes de excluir')}
    if(db){try{await db.collection('usuarios').doc(x.id).delete()}catch(err){return toast('Não foi possível excluir')}}else{usuarios=usuarios.filter(u=>u.login!==x.login)}
    cadMsg=`Usuário ${esc(x.nome||x.login)} excluído.`;renderCad()}
});
