/* Módulos, tela do motorista, navegação e login de usuários */
/* ---------- MÓDULOS ---------- */
let setorAtual='industria';
const eu={nome:'',perfil:'master',perms:null,login:''};
let todosPedidos=[];
const normN=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const VER_SO={industria:'verCorte',colagem:'verColagem'}; // ver o setor sem poder confirmar, só os pedidos próprios
const soVerSetor=k=>!!eu.perms&&!eu.perms.includes(k)&&eu.perms.includes(VER_SO[k]);
const soProprios=()=>!!eu.perms&&(eu.perms.includes('proprios')||Object.values(VER_SO).some(x=>eu.perms.includes(x)));
const meuPedido=p=>(eu.login&&p.criadoPor===eu.login)||(normF(p.vendedor)&&(normF(p.vendedor)===normF(eu.vendedor||eu.nome)||normF(p.vendedor).split(' ')[0]===normF(eu.vendedor||eu.nome).split(' ')[0]&&!(eu.vendedor||eu.nome).trim().includes(' ')));
let idxVer=0; // muda a cada alteração nos pedidos: os índices de busca (dupsDe, ligados) se refazem
// paradas avulsas (endereços extras da rota) não são pedidos: ficam fora das listas, contagens e relatórios
function aplicarFiltro(){idxVer++;const reais=todosPedidos.filter(p=>!p.avulsa);pedidos=soProprios()?reais.filter(meuPedido):reais}
const soLeitura=()=>!!eu.perms?.includes('leitura')||(document.body.dataset.v==='setor'&&VER_SO[setorAtual]&&soVerSetor(setorAtual));
const podeIncluir=()=>!soLeitura()&&(!eu.perms||eu.perms.includes('incluir'));
function bloqueado(){if(soLeitura()){toast('Usuário somente visualização — não pode alterar');return true}return false}
const permsDe=u=>Array.isArray(u.perms)?(u.perms.includes('master')?null:u.perms):[];
const PERM_MODS=[
  {k:'log',n:'Logística',subs:[['lista','Pedidos'],['incluir','Incluir pedidos'],['rota','Rotas'],['consulta','Consulta']]},
  {k:'corte',n:'Corte',subs:[['industria','Equipe do corte — confirmar corte'],['verCorte','Somente visualizar — só os pedidos próprios (ex.: vendedor)']]},
  {k:'colagem',n:'Colagem',subs:[['colagem','Equipe da colagem — confirmar colagem (aparece nos nomes da colagem)'],['verColagem','Somente visualizar — só os pedidos próprios (ex.: vendedor)']]},
  {k:'ent',n:'Entregas',subs:[['entregas','Motorista — rota do dia / modo entrega (aparece na lista de motoristas)']]},
  {k:'ger',n:'Gerencial',subs:[['relatorio','Relatório'],['cadastro','Cadastro']]}]; // Processos: liberado junto com o acesso ao módulo Gerencial
const MODS=[['lista','Pedidos'],['rota','Rota'],['entregas','Entregas (motorista)'],['industria','Corte'],['colagem','Colagem'],['consulta','Consulta'],['relatorio','Relatório'],['cadastro','Cadastro'],['processos','Processos']];
const VIEW_MOD={lista:'log',rota:'log',consulta:'log',industria:'corte',colagem:'colagem',entregas:'ent',relatorio:'ger',cadastro:'ger',processos:'ger'};
const modOk=(perms,k)=>!perms.some(x=>String(x).startsWith('mod:'))||perms.includes('mod:'+k); // usuários antigos (sem mod:) seguem só pelas liberações internas
const pode=m=>!eu.perms||(m==='processos'?modOk(eu.perms,'ger')&&(eu.perms.includes('mod:ger')||eu.perms.includes('relatorio')||eu.perms.includes('cadastro')):(eu.perms.includes(m)||(VER_SO[m]&&eu.perms.includes(VER_SO[m])))&&(!VIEW_MOD[m]||modOk(eu.perms,VIEW_MOD[m])));
let liberado=false;
/* ---------- MÓDULOS ---------- */
const MODULOS=[
  {k:'log',n:'Logística',d:'Pedidos, rotas e entregas',views:['lista','rota','consulta'],ico:'lista'},
  {k:'corte',n:'Corte',d:'Indústria — confirmar corte',views:['industria'],ico:'industria'},
  {k:'colagem',n:'Colagem',d:'Confirmar colagem das telhas',views:['colagem'],ico:'colagem'},
  {k:'ent',n:'Entregas',d:'Rota do dia do motorista',views:['entregas'],ico:'entregue'},
  {k:'ger',n:'Gerencial',d:'Relatórios e cadastros',views:['relatorio','cadastro','processos'],ico:'ger'}];
const modsUsuario=()=>MODULOS.filter(m=>m.views.some(v=>pode(v)));
const modDe=(v,setor)=>v==='setor'?(setor==='industria'?'corte':'colagem'):v==='modulos'||v==='login'?'':['relatorio','cadastro','processos'].includes(v)?'ger':v==='entregas'?'ent':'log';
function entrarModulo(k){const m=MODULOS.find(x=>x.k===k);if(!m)return;
  if(k==='corte')return setView('setor','industria');if(k==='colagem')return setView('setor','colagem');
  tab='novo';setView(m.views.find(v=>pode(v))||'lista')}
/* ---------- MÓDULO ENTREGAS (motorista) ---------- */
let entData=null;
/* ---------- ENTREGA TOTAL / PARCIAL ---------- */
const entParc=p=>!!(p&&p.entParcial&&p.status==='entregue');
const seloEntParcial=p=>p.entParcial&&p.status==='entregue'?`<div class="parcsel entparc">◐ Entrega PARCIAL em ${esc(dh(p.entParcial.t))} por ${esc(p.entParcial.por||'')}${p.entParcial.falta?' — faltou: '+esc(p.entParcial.falta):''}</div>`:'';
function escolherEntrega(o){return new Promise(res=>{
  if(rdE(o)===1||o.avulsa)return res({tipo:'total'}); // chegada no ponto de redespacho / parada avulsa concluída
  const d=document.createElement('dialog');d.className='entdlg';document.body.appendChild(d);
  const fim=v=>{d.close();d.remove();res(v)};
  const passo1=()=>{d.innerHTML=`<div class="colwrap"><h2>Confirmar entrega</h2><p class="meta">#${o.numero}${o.nota?' · Nº '+esc(o.nota):''} — ${esc(o.cliente)}</p>
    <div class="colbig"><button type="button" class="btn ok" data-et="total">Entrega TOTAL<small>tudo foi entregue</small></button><button type="button" class="btn" data-et="parcial">Entrega PARCIAL<small>faltou algum item</small></button></div>
    <div class="fa"><button type="button" class="btn" data-et="x">Cancelar</button></div></div>`};
  const passo2=()=>{d.innerHTML=`<div class="colwrap"><h2>Entrega PARCIAL</h2><p class="meta">#${o.numero}${o.nota?' · Nº '+esc(o.nota):''} — ${esc(o.cliente)}</p>
    <label style="display:grid;gap:4px;font-weight:700">O que ficou faltando?<textarea id="etFalta" rows="3" placeholder="Ex.: 10 telhas sanduíche 6,00 m e 1 cumeeira"></textarea></label>
    <div class="fa"><button type="button" class="btn" data-et="voltar">Voltar</button><button type="button" class="btn ok" data-et="okparc">Confirmar entrega parcial</button></div></div>`;setTimeout(()=>d.querySelector('#etFalta')?.focus(),50)};
  d.addEventListener('click',e=>{const b=e.target.closest('[data-et]');if(!b)return;const k=b.dataset.et;
    if(k==='x')return fim(null);if(k==='total')return fim({tipo:'total'});if(k==='parcial')return passo2();if(k==='voltar')return passo1();
    if(k==='okparc'){const t=d.querySelector('#etFalta'),v=(t.value||'').trim();if(!v){t.focus();return toast('Escreva o que ficou faltando')}return fim({tipo:'parcial',falta:v})}});
  d.addEventListener('cancel',e=>{e.preventDefault();fim(null)});
  passo1();d.showModal();
})}
async function confirmarEntrega(o){
  const r=await escolherEntrega(o);if(!r)return null;
  if(r.tipo==='parcial'){const ep={t:new Date().toISOString(),por:eu.nome||'',falta:r.falta};
    const o2={...o,entParcial:ep,hist:(o.hist||[]).concat({t:ep.t,txt:'Entrega PARCIAL — faltou: '+r.falta,por:ep.por}).slice(-30)};
    return mudar(o2,'entregue')}
  const o2={...o};delete o2.entParcial;return mudar(o2,'entregue');
}
let entAberta=null;
const waDireto=t=>{const u=waOf(t);return u};
function renderEntregas(){
  const n0=x=>normN(x||''),eun=n0(eu.nome);
  const meu=r=>{const m=n0(infoRota(r.nome,r.data,r.saida).motorista);return !!(m&&eun&&(m===eun||m.split(' ')[0]===eun.split(' ')[0]))};
  const chave=r=>r.nome+'|'+r.data+'|'+r.saida;
  const todas=rotasDias().filter(r=>r.ls.some(p=>p.status==='rota'));
  const minhas=todas.filter(meu).sort((a,b)=>a.data.localeCompare(b.data)||a.nome.localeCompare(b.nome,'pt-BR')||a.saida-b.saida);
  const outras=pode('lista')?todas.filter(r=>!meu(r)).sort((a,b)=>a.data.localeCompare(b.data)||a.nome.localeCompare(b.nome,'pt-BR')||a.saida-b.saida):[];
  const lista=[...minhas,...outras];
  if(!lista.some(r=>chave(r)===entAberta))entAberta=lista.length?chave(lista[0]):null;
  const cardRota=r=>{
    const k=chave(r),ab=k===entAberta,inf=infoRota(r.nome,r.data,r.saida);
    // o entregador só recebe os pedidos que já estão "Na rota" (e os já entregues, para acompanhar); a numeração é a da rota inteira
    const lsT=paradasRota(r.nome,r.data,undefined,r.saida),numT=numParadas(lsT),ok=p=>p.status==='rota'||p.status==='entregue';
    const ls=lsT.filter(ok),nums=lsT.map((p,i)=>ok(p)?numT[i]:null).filter(x=>x!==null);
    const ent=ls.filter(p=>p.status==='entregue').length,falta=ls.length-ent,pct=ls.length?Math.round(paradasFeitas(ls)/nParadas(ls)*100):0;
    const cab=`<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0;font-size:22px">${esc(r.nome)}${esc(rotSaida(r.nome,r.data,r.saida))}</h2>${meu(r)?'<span class="st" style="--c:#16a34a">Sua rota</span>':''}</div>
      <div class="meta">${r.data===hoje()?'Hoje':esc(dBRc(r.data))} · ${inf.veiculo?'Veículo '+esc(placa(inf.veiculo)):'<span class="warn">Sem veículo</span>'} · ${inf.motorista?esc(inf.motorista):'<span class="warn">Sem motorista</span>'}</div>
      <div class="meta">Saída: ${esc(origem(ls).replace(/ - PR$/,''))} · ${txtParadas(ls)} · ${txtFeitas(ls)}</div>
      <div class="pbar"><i style="width:${pct}%"></i></div>`;
    if(!ab)return `<div class="entcard ${meu(r)?'meu':''}">${cab}<button class="btn" data-entab="${esc(k)}">Abrir rota, mapa e pedidos</button></div>`;
    const pts=ls.filter(p=>p.status!=='entregue'&&!semLocal(p)).map(p=>{const c=coordsDe(p.localGps);return c||endOf(p)});
    let o='';try{o=saidaLoja(lojaDaRota(ls));o=coordsDe(o)||o}catch(e){}
    const ped=ls.map((p,i)=>{const dest=endOf(p),c=coordsDe(p.localGps),wa=waDireto(p.telefone);
      const gm=/^https?:/.test(dest)?dest:`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(c||dest)}`;
      const waze=c?`https://waze.com/ul?ll=${encodeURIComponent(c)}&navigate=yes`:`https://waze.com/ul?q=${encodeURIComponent(dest)}&navigate=yes`;
      const feito=p.status==='entregue';
      return `<div class="entped ${feito?'feito':''}${entParc(p)?' parc':''}" data-entp="${nums[i]}" style="--c:${stOf(p.status).c}">
        <div class="entinfo">
          <div class="row" style="gap:8px;align-items:center"><span class="entn">${nums[i]}</span><span class="st" style="--c:${stOf(p.status).c}">${stOf(p.status).n}</span>${naFila(p.id)?'<span class="st filast">⏳ aguardando envio</span>':''}${seloRedesp?seloRedesp(p):''}</div>
          ${numHtml(p)}
          <h3 style="margin:2px 0;font-size:20px">${esc(p.cliente)}</h3>
          <p style="margin:0;font-size:15px">${semLocal(p)?'<span class="warn">Sem endereço/GPS</span>':esc(coordsDe(p.localGps)&&rdE(p)!==1?'GPS: '+coordsDe(p.localGps)+(cidEnt(p)?' · '+cidEnt(p):''):(endEntrega(p)||'')+' · '+(cidEnt(p)||''))}</p>
          ${p.telefone?`<div class="meta">Tel.: ${esc(p.telefone)}</div>`:''}
          ${p.obs?`<p class="itens" style="color:var(--mut)">Obs.: ${esc(p.obs)}</p>`:''}
          ${seloEntParcial(p)}
          <div class="ract">
            ${wa?`<a class="btn wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>`:'<span class="meta">Sem telefone</span>'}
            ${semLocal(p)?'':`<a class="btn pri" href="${esc(gm)}" target="_blank" rel="noopener">Mapa</a><a class="btn" href="${esc(waze)}" target="_blank" rel="noopener">Waze</a>`}
            ${p.status==='rota'?`<button class="btn ok" data-entok="${p.id}">✓ Entregue</button>`:''}
          </div>
        </div>
        ${p.fotoId?`<div class="entfoto">${fotoSetorHtml(p)}</div>`:''}
      </div>`}).join('');
    return `<div class="entcard ${meu(r)?'meu':''}">${cab}
      <div class="ract">${falta?`<button class="btn ok entgo" data-entgo="${esc(r.nome)}|${r.data}|${r.saida}">▶ ${ent?'Continuar':'Iniciar'} entregas (${falta} pendente${falta>1?'s':''})</button>`:'<p class="msg ok" style="margin:0">✓ Rota concluída</p>'}${pts.length?gmapsLinks(pts,o).replace(/>Google Maps/g,'>Rota completa no Google Maps'):''}</div>
      <div class="entmapa">${mapaVivo(ls,nums)}</div>
      <h3 class="sub" style="margin:6px 0 0">Pedidos da rota</h3>
      <div class="entlista">${ped}</div></div>`};
  $('#entregas').innerHTML=lista.length?`${minhas.length?'':`<div class="box"><p class="meta" style="margin:0">${outras.length?'Nenhuma rota na rua com você como motorista. Abaixo, as rotas na rua dos outros motoristas.':''}</p></div>`}
    ${minhas.map(cardRota).join('')}${outras.length&&minhas.length?'<h3 class="sub">Outras rotas na rua</h3>':''}${outras.map(cardRota).join('')}`
    :`<div class="box"><h2 style="margin:0">Minhas entregas</h2><p class="empty">Nenhum pedido na rota para você agora. Quando um pedido da sua rota mudar para <b>Na rota</b>, ele aparece aqui.</p></div>`;
}
document.addEventListener('click',async e=>{
  if(!e.target.closest('#entregas,#drv'))return;
  const ab=e.target.closest('[data-entab]');if(ab){entAberta=ab.dataset.entab;renderEntregas();return}
  const g=e.target.closest('[data-entgo]');if(g){const [nome,data,sd]=g.dataset.entgo.split('|');rSel={nome,data,saida:+sd||1};drvI=null;return abrirDrive()}
  const ok=e.target.closest('[data-entok]');if(ok){const o=todosPedidos.find(x=>x.id===ok.dataset.entok);if(o){ok.disabled=true;if(await confirmarEntrega(o))renderEntregas();else ok.disabled=false}return}
  const pg=e.target.closest('#entregas [data-mg]');if(pg&&Date.now()-mbArrastou>300){const el=$(`#entregas [data-entp="${pg.dataset.mg}"]`);if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('pisca');setTimeout(()=>el.classList.remove('pisca'),1600)}}
});


function renderModulos(){
  const ms=modsUsuario();
  $('#modulos').innerHTML=`<div class="modwrap"><h2>Olá${eu.nome?', '+esc(eu.nome.split(' ')[0]):''}! Escolha o módulo</h2><div class="modgrid">${ms.map(m=>`<button type="button" class="modbtn" data-modk="${m.k}"><span class="ico">${ICO[m.ico]||''}</span><b>${esc(m.n)}</b><small>${esc(m.d)}</small></button>`).join('')}</div>${ms.length?'':'<p class="meta">Seu usuário não tem acesso a nenhum módulo. Fale com o administrador.</p>'}</div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('.modbtn[data-modk]');if(b){e.preventDefault();return entrarModulo(b.dataset.modk)}if(e.target.closest('#modBtn')){e.preventDefault();setView('modulos')}});
let ultView=null,ultSetor=null;
function setView(v,setor){
  {const nv=v+'|'+(v==='setor'?(setor||setorAtual):'');if(nv!==ultView){ultView=nv;requestAnimationFrame(()=>window.scrollTo(0,0));setTimeout(()=>window.scrollTo(0,0),60)}}
  if(setor)setorAtual=setor;
  if(v!=='login'){
    if(!liberado){v='login'}
    else if(v!=='modulos'){const m=v==='setor'?setorAtual:v;if(!pode(m)){const p=MODS.find(([k])=>pode(k));if(!p){v='login'}else if(SETOR[p[0]]){v='setor';setorAtual=p[0]}else v=p[0]}}
  }
  const md=modDe(v,setor||setorAtual);document.body.dataset.modulo=md;
  for(const b of document.querySelectorAll('#nav [data-m]'))b.hidden=!liberado||!pode(b.dataset.m)||modDe(b.dataset.m)!==md;
  {const mb=$('#modBtn');if(mb)mb.hidden=!liberado||modsUsuario().length<2||v==='modulos'||v==='login';const mt=$('#modTit');if(mt)mt.textContent=v==='modulos'?'Módulos':v==='login'?'BR Ferro e Aço':(MODULOS.find(x=>x.k===md)?.n||'Pedidos e Entregas')}
  $('#sair').hidden=!eu.login;$('#quem').textContent=eu.login?eu.nome:'';
  document.body.dataset.v=v;document.body.dataset.r=pode('lista')?'master':'restrito';document.body.classList.toggle('ro',soLeitura());document.body.classList.toggle('seminc',!podeIncluir());document.body.classList.toggle('naomaster',!!eu.perms);document.body.classList.toggle('soproprios',soProprios());if(typeof renderAvisos==='function')setTimeout(renderAvisos,0);
  $('#vrota').textContent=v==='rota'?'Pedidos':'Rota do dia';
  for(const b of document.querySelectorAll('#nav [data-m]'))b.setAttribute('aria-pressed',b.dataset.m===(v==='setor'?setorAtual:v));
  try{history.replaceState(null,'',v==='lista'?location.pathname:'#'+(v==='setor'?setorAtual:v))}catch(e){}
  refresh();
}
$('#sum').onclick=e=>{const b=e.target.closest('[data-go]');if(!b)return;if(b.dataset.mod&&!pode(b.dataset.mod))return toast('Você só pode ver a quantidade. Este módulo não está liberado para você.');const m=b.dataset.go;if(m==='separacao'||m==='entregue'){tab=m;return setView('lista')}if(m==='lista')tab='novo';SETOR[m]?setView('setor',m):setView(m)};
$('#nav').onclick=e=>{if(e.target.id==='sair')return sair();const b=e.target.closest('[data-m]');if(!b)return;const m=b.dataset.m;SETOR[m]?setView('setor',m):setView(m)};
/* ---------- USUÁRIOS E LIBERAÇÕES ---------- */
let usuarios=[],dono=false,usuOk=false,donoOk=false;
// identifica o aparelho (fica guardado nele) e registra o acesso; aparelho novo avisa o master
function idAparelho(){try{let d=localStorage.getItem('brad_disp');if(!d){d=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));localStorage.setItem('brad_disp',d)}return d}catch(e){return ''}}
function nomeAparelho(){const u=navigator.userAgent;const so=/Android/i.test(u)?'Android':/iPhone|iPad|iPod/i.test(u)?'iPhone/iPad':/Windows/i.test(u)?'Windows':/Mac OS X/i.test(u)?'Mac':/Linux/i.test(u)?'Linux':'Outro';
  const nav=/Edg\//.test(u)?'Edge':/OPR\/|Opera/.test(u)?'Opera':/SamsungBrowser/.test(u)?'Samsung Internet':/Firefox\//.test(u)?'Firefox':/CriOS|Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Navegador';
  const app=matchMedia('(display-mode: standalone)').matches||/; wv\)/.test(u)?' (app instalado)':'';return `${so} · ${nav}${app}`}
function registrarAcesso(){if(!window.sbAuth?.registrarAcesso)return;const d=idAparelho();if(d)sbAuth.registrarAcesso(d,nomeAparelho()).catch(()=>{})}
function liberarTudo(nome){liberado=true;eu.perms=null;eu.login='';if(nome)eu.nome=nome;registrarAcesso();irInicio()}
function irInicio(){const h=location.hash.slice(1),ms=modsUsuario();if(SETOR[h]&&pode(h))return setView('setor',h);if(['rota','consulta','relatorio','cadastro','processos','lista','entregas'].includes(h)&&pode(h))return setView(h);if(ms.length===1)return entrarModulo(ms[0].k);setView('modulos')}
function lerSess(){try{return JSON.parse(localStorage.getItem('bf_sess')||sessionStorage.getItem('bf_sess')||'null')}catch(e){return null}}
function entrarUsuario(u,lembrar){liberado=true;setTimeout(registrarAcesso,500);eu.login=u.login;eu.nome=u.nome||u.login;eu.vendedor=u.vendedor||'';eu.perms=permsDe(u);aplicarFiltro();
  if(lembrar!==undefined){const v=JSON.stringify({login:u.login,hash:u.hash});try{localStorage.removeItem('bf_sess');sessionStorage.removeItem('bf_sess');(lembrar?localStorage:sessionStorage).setItem('bf_sess',v)}catch(e){}}
  irInicio()}
function sair(){if(window.sbAuth)sbAuth.sair();eu.vendedor='';eu.perms=null;aplicarFiltro();try{localStorage.removeItem('bf_sess');sessionStorage.removeItem('bf_sess')}catch(e){}liberado=false;eu.login='';eu.perms=null;$('#lsen').value='';$('#lmsg').hidden=true;telaLogin()}
function decidir(){
  if(!usuOk||!donoOk)return;
  if(eu.login){const u=usuarios.find(x=>x.login===eu.login);if(!u)return sair();eu.perms=permsDe(u);eu.nome=u.nome||u.login;eu.vendedor=u.vendedor||'';aplicarFiltro();setView(document.body.dataset.v);return}
  if(liberado&&!eu.login)return refresh();
  const s=lerSess(),u=window.sbAuth?(sbAuth.uid()&&usuarios.find(x=>x.uid===sbAuth.uid())):(s&&usuarios.find(x=>x.login===s.login&&x.hash===s.hash));if(u)return entrarUsuario(u);
  telaLogin();
}
function telaLogin(){
  liberado=false;$('#lcarr').hidden=true;
  const semUsu=window.sbAuth?!sbAuth.temUsu:!usuarios.length,podeCriar=dono||!!window.sbAuth;
  $('#flogin').hidden=semUsu;$('#fsetup').hidden=!(semUsu&&podeCriar);
  $('#lvazio').hidden=!(semUsu&&!podeCriar);$('#ldono').hidden=!(dono&&!semUsu);
  setView('login');
  setTimeout(()=>{(semUsu&&dono?$('#snome'):$('#lusr'))?.focus()},50);
}
$('#ldonoBtn').onclick=()=>liberarTudo();
$('#fsetup').addEventListener('submit',async e=>{
  e.preventDefault();
  const nome=$('#snome').value.trim(),login=$('#slog').value.trim().toLowerCase().replace(/\s+/g,''),sen=$('#ssen').value;
  if(!nome||!login||!sen)return;
  if(sen.length<SENHA_MIN){$('#smsg2').hidden=false;$('#smsg2').textContent=`A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`;return}
  if(window.sbAuth){try{await db.collection('usuarios').doc(login).set({login,nome,perms:['master'],_senha:sen});await sbAuth.entrar(login,sen,true);await sbAuth.verificar();const u=await sbAuth.perfilPronto(login);if(u){entrarUsuario(u);toast('Usuário master criado')}}catch(err){$('#smsg2').hidden=false;$('#smsg2').textContent='Não foi possível criar: '+(err.message||'tente de novo')}return}
  const u={login,nome,perms:['master'],hash:await hash(login,sen),criado:new Date().toISOString()};
  try{if(db)await db.collection('usuarios').doc(login.replace(/[^a-z0-9_-]/g,'_')).set(u);else usuarios=[{...u,id:login}]}catch(err){$('#smsg2').hidden=false;$('#smsg2').textContent='Não foi possível salvar. Tente de novo.';return}
  entrarUsuario(u,true);toast('Usuário master criado');
});
$('#flogin').addEventListener('submit',async e=>{
  e.preventDefault();const lg=$('#lusr').value.trim().toLowerCase();
  if(window.sbAuth){const bt=$('#flogin button[type=submit]');if(bt)bt.disabled=true;
    try{const ok=await sbAuth.entrar(lg,$('#lsen').value,$('#llembrar').checked);const u=ok&&await sbAuth.perfilPronto(lg);
      if(!u){$('#lmsg').hidden=false;$('#lmsg').className='msg err';$('#lmsg').textContent=ok?'Usuário sem cadastro ativo. Fale com o administrador.':'Usuário ou senha incorretos.';return}
      // usuário master nunca fica gravado no aparelho: o login some ao fechar o app
      if(u.perms?.includes('master')){try{localStorage.setItem('bf_lembrar','0');for(const k of Object.keys(localStorage))if(/^sb-/.test(k)){sessionStorage.setItem(k,localStorage.getItem(k));localStorage.removeItem(k)}}catch(e){}}
      $('#lmsg').hidden=true;return entrarUsuario(u)}finally{if(bt)bt.disabled=false}}
  const cand=usuarios.find(x=>x.login===lg);
  const u=cand&&await confereSenha(cand,$('#lsen').value)?cand:null;
  if(!u){$('#lmsg').hidden=false;$('#lmsg').className='msg err';$('#lmsg').textContent='Usuário ou senha incorretos.';return}
  $('#lmsg').hidden=true;entrarUsuario(u,$('#llembrar').checked);
});
