/* Constantes, utilitários e leitura de endereço/GPS */
const ST=[
  {k:'novo',n:'Pedido com a logística',c:'var(--blue)'},
  {k:'corte',n:'Aguardando corte',c:'#7a5cff'},
  {k:'cortado',n:'Cortado',c:'#2bb3c0'},
  {k:'colagem',n:'Aguardando colagem',c:'#d6408b'},
  {k:'colado',n:'Colado',c:'#2bb3c0'},
  {k:'separacao',n:'Em separação',c:'#e07a10'},
  {k:'separado',n:'Separação pronta',c:'#2bb3c0'},
  {k:'rota',n:'Na rota',c:'var(--amber)'},
  {k:'entregue',n:'Entregue',c:'var(--green)'},
  {k:'cancelado',n:'Cancelado',c:'var(--red)'}];
const PERFIS={master:'Master',industria:'Indústria (corte)',colagem:'Colagem',vendedor:'Vendedor'};
const SETOR={
  industria:{tit:'Indústria — confirmar corte',lab:'Nº do pedido cortado',btn:'Confirmar corte',de:'corte',para:'cortado',fila:'Aguardando corte',feito:'cortado'},
  colagem:{tit:'Colagem — confirmar colagem',lab:'Nº do pedido colado',btn:'Confirmar colagem',de:'colagem',para:'colado',fila:'Aguardando colagem',feito:'colado'}};
const ROTAS=[
  {nome:'STI FOZ',cid:['Foz do Iguaçu','Santa Terezinha de Itaipu']},
  {nome:'SMI',cid:['São Miguel do Iguaçu']},
  {nome:'ITA MISS',cid:['Itaipulândia','Missal','Santa Helena']},
  {nome:'MED SERR MAT',cid:['Medianeira','Serranópolis do Iguaçu','Matelândia','Céu Azul','Ramilândia']}];
const CIDADES=[...ROTAS.flatMap(r=>r.cid),'Outra'];
const CAD={rotas:{padrao:ROTAS.map(r=>r.nome),extra:[],rem:[],nome:'rota'},veiculos:{padrao:[],extra:[],rem:[],nome:'veículo'},motoristas:{padrao:[],extra:[],rem:[],nome:'motorista'},vendedores:{padrao:[],extra:[],rem:[],nome:'vendedor'},coladores:{padrao:[],extra:[],rem:[],nome:'colador'},cortadores:{padrao:[],extra:[],rem:[],nome:'cortador'}};
const listaCad0=t=>[...new Set([...CAD[t].padrao,...CAD[t].extra])].filter(n=>!CAD[t].rem.includes(n));
const FUNC_DE={motoristas:['ent','entregas'],coladores:['colagem','colagem'],cortadores:['corte','industria']};
const nomesFuncao=t=>{const f=FUNC_DE[t];if(!f)return [];try{return usuariosLst().filter(u=>{const pm=Array.isArray(u.perms)?u.perms:[];return !pm.includes('master')&&pm.includes(f[1])&&(typeof modOk!=='function'||modOk(pm,f[0]))}).map(u=>tituloN(u.nome||u.login)).filter(Boolean)}catch(e){return []}};
const ordAlfa=(a,b)=>String(a).localeCompare(String(b),'pt-BR',{sensitivity:'base',numeric:true});
const listaCad=t=>(FUNC_DE[t]?[...new Set([...nomesFuncao(t),...listaCad0(t)])]:listaCad0(t)).sort(ordAlfa);
async function salvarCad(t){if(bloqueado())return;if(db){try{await db.doc('config/'+t).set({lista:CAD[t].extra,removidos:CAD[t].rem})}catch(e){toast('Não foi possível salvar')}}}
async function addCad(t,n){const c=CAD[t];c.rem=c.rem.filter(x=>x!==n);if(!c.padrao.includes(n)&&!c.extra.includes(n))c.extra=[...c.extra,n];await salvarCad(t)}
async function delCad(t,n){const c=CAD[t];c.extra=c.extra.filter(x=>x!==n);if(c.padrao.includes(n)&&!c.rem.includes(n))c.rem=[...c.rem,n];await salvarCad(t)}
const rotasLista=()=>listaCad('rotas').sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base',numeric:true}));
function fillSaida(v){const r=f.rota.value,d=f.data.value,ex=r&&r!=='__nova'&&d?saidasDe(r,d):[1],mx=Math.max(...ex,+v||1);
  f.saida.innerHTML=[...new Set([...ex,+v||1])].sort((a,b)=>a-b).map(x=>{const inf=infoRota(r,d,x);return `<option value="${x}">${x}ª saída${inf.veiculo?' · '+esc(placa(inf.veiculo)):''}</option>`}).join('')+`<option value="${mx+1}">${mx+1}ª saída (nova)</option>`;f.saida.value=String(+v||1)}
function fillRota(v){const sel=f.rota;sel.innerHTML='<option value="">Escolha a rota…</option>'+rotasLista().map(n=>`<option>${esc(n)}</option>`).join('')+'<option value="__nova">+ Adicionar rota nova</option>';if(v&&!rotasLista().includes(v))sel.insertAdjacentHTML('afterbegin',`<option>${esc(v)}</option>`);sel.value=v||'';$('#nrL').hidden=true;$('#nrota').required=false}
const ehGps=p=>p.fonte==='gps'||/\b(gps|mapa)\b/i.test(p.obs||'');
const coordsDe=t=>{
  let x=String(t||'');try{x=decodeURIComponent(x)}catch(e){}
  x=x.replace(/[−–]/g,'-');
  const ok=(a,b)=>{a=+a;b=+b;if(a>15&&a<35&&Math.abs(b)>34&&Math.abs(b)<75)a=-a;if(b>34&&b<75&&a<0)b=-b; // sinal de menos esquecido (sul do Brasil: latitude e longitude negativas)
    return Math.abs(a)<=90&&Math.abs(b)<=180&&!(a===0&&b===0)?`${+a.toFixed(6)},${+b.toFixed(6)}`:''};
  let m=x.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/);if(m)return ok(m[1],m[2]);
  m=x.match(/(-?\d{1,2},\d{3,})\s*[;\s]\s*(-?\d{1,3},\d{3,})/);if(m)return ok(m[1].replace(',','.'),m[2].replace(',','.'));
  m=x.match(/(\d{1,2})\s*°\s*(\d{1,2})\s*['’′]\s*([\d.,]+)\s*(?:["”″]|'')?\s*([NS])[\s,]*(\d{1,3})\s*°\s*(\d{1,2})\s*['’′]\s*([\d.,]+)\s*(?:["”″]|'')?\s*([EWLO])/i);
  if(m){const d=(g,mi,se,h)=>(+g+ +mi/60+ +String(se).replace(',','.')/3600)*(/[SWO]/i.test(h)?-1:1);return ok(d(m[1],m[2],m[3],m[4]),d(m[5],m[6],m[7],m[8]))}
  return '';
};
const usaGps=p=>!!coordsDe(p.localGps)||ehGps(p);
const VEND=['Ana Paula','Gustavo','Bernardo','Leonardo','Sandra','Eloir','Ricardo'];
const usuariosLst=()=>{try{return usuarios}catch(e){return []}};
const tituloN=t=>String(t||'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
// vendedores = lista fixa + usuários cadastrados (nome ou "nome como vendedor")
function vendList(){const out=[...VEND,...listaCad('vendedores')].filter((x,i,a)=>a.indexOf(x)===i);for(const u of usuariosLst()){if(u.perms?.includes?.('master')&&!u.vendedor)continue;const n=u.vendedor||tituloN(u.nome);if(n&&!out.some(x=>normN(x)===normN(n)))out.push(n)}return out.sort(ordAlfa)}
// devolve o vendedor cadastrado que corresponde ao nome lido, ou '' se não reconhecer
function vendCasado(v){const n=normF(v);if(!n)return '';const l=vendList();return l.find(x=>normF(x)===n)||l.find(x=>normF(x).split(' ')[0]===n.split(' ')[0])||''}
// data de entrega anterior a hoje: aviso para escolher a data correta
// data de envio do pedido: dia em que foi lançado no app (pedido novo = hoje)
const dataEnvio=p=>p&&p.criado?isoD(p.criado):hoje();
const envioAtual=()=>dataEnvio(editId?todosPedidos.find(x=>x.id===editId):null);
const entregaAntesEnvio=p=>!!(p&&p.data&&p.criado&&p.data<dataEnvio(p)&&!['entregue','cancelado'].includes(p.status));
// conferência das telhas no formulário (ao enviar pela foto e ao editar)
function mostrarConf(c){const el=$('#confBox');if(!el)return;if(!c){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;el.className='full confbox '+(c.ok===false?'warn':c.ok?'gpsok':'num');el.innerHTML=`<b>Conferência das telhas:</b> ${esc(c.texto)}`}
function confForm(){const p=editId?todosPedidos.find(x=>x.id===editId):null,ped=p?.telhasPed||pend?.tped;
  if(!ped?.length)return mostrarConf(p?.confTelhas||pend?.conf||null);
  const tObs=telhasDaObs(f.obs.value);mostrarConf(conferirTelhas(ped,tObs)||p?.confTelhas||null)}
function avisoData(d){
  const el=$('#dataAviso');if(!el)return;const env=envioAtual();
  if(!d||d>=env){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;
  el.innerHTML=`<b>A data de entrega (${esc(dBRc(d))}) é anterior à data de envio do pedido (${esc(dBRc(env))}).</b> Escolha a data correta:
    <div class="vav"><label>Data de entrega<input type="date" id="davData" value="${env<hoje()?hoje():env}" min="${env}"></label>
    <button type="button" class="btn pri" id="davOk">Usar esta data</button><button type="button" class="btn" id="davHoje">Hoje</button>
    <button type="button" class="btn" id="davAm">Amanhã</button><button type="button" class="linkbtn" id="davMan">Manter ${esc(dBRc(d))}</button></div>`;
}
function avisoVend(lido){
  const el=$('#vendAviso');if(!el)return;
  if(lido===null){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;
  el.innerHTML=`<b>${lido?`Vendedor da nota: “${esc(lido)}” — não está entre os funcionários cadastrados.`:'Não encontrei o nome do vendedor (FUNCIONÁRIO) na nota.'}</b>
    <div class="vav"><label>Selecionar vendedor<select id="vavSel"><option value="">— escolher —</option>${vendList().map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>
    ${eu.perms&&!eu.perms.includes('cadastro')?'':`<label>Ou adicionar novo<input id="vavNovo" value="${esc(lido?tituloN(lido):'')}" placeholder="Nome do vendedor"></label><button type="button" class="btn" id="vavAdd">Adicionar vendedor</button>`}
    <button type="button" class="linkbtn" id="vavSem">Seguir sem vendedor</button></div>`;
}
function casarVend(v){const n=normF(v);if(!n)return '';const l=vendList();return l.find(x=>normF(x)===n)||l.find(x=>normF(x).split(' ')[0]===n.split(' ')[0])||tituloN(v)}
function fillVend(v){const cur=v??f.vendedor.value;f.vendedor.innerHTML='<option value=""></option>'+[...new Set([...vendList(),cur].filter(Boolean))].map(c=>`<option>${esc(c)}</option>`).join('');f.vendedor.value=cur}
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
const fdata=s=>{if(!s)return'';const[y,m,d]=s.split('-');return s===hoje()?'Hoje':`${d}/${m}`};
const money=v=>{const n=parseFloat(String(v||'').replace(/\./g,'').replace(',','.'));return isNaN(n)?'':n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})};
const stOf=k=>ST.find(s=>s.k===k)||ST[0];
// endereço de entrega escrito na observação (tem prioridade sobre o do cadastro/cabeçalho)
function endObs(o){
  o=String(o||'').replace(/\s+/g,' ');
  const m=o.match(/\b(RUA|R\.|AV\.?|AVENIDA|LINHA|ESTRADA|ESTR\.|RODOVIA|ROD\.|TRAVESSA|ALAMEDA|LOTEAMENTO|LOT\.)\s+[A-ZÀ-Ú0-9]/i);
  if(!m)return '';
  let t=o.slice(m.index);
  const ini=m[0].length;const corte0=t.slice(ini).search(/\s(--+|–|—|\|)\s?|\.\s|,?\s*\bGPS\b|\bTEM MAPAS?\b|\bLIGAR\b|\bPARA AVISAR\b|\bAVISAR\b|\bCONDI[ÇC][ÃA]O\b|\bPARCELA\b|\bENTREGA(R)?\s+(AT[ÉE]|DIA)\b|\bRECEBER\b/i);
  const corte=corte0>=0?corte0+ini:-1;if(corte>0)t=t.slice(0,corte);
  t=t.replace(/[\s,;:.\-–]+$/,'').trim();
  return t.length>=6&&t.length<=160?t:'';
}
const endEntrega0=p=>p.endManual?(p.endereco||''):(endObs(p.obs)||p.endereco||'');
const rdE=p=>p&&p.redesp&&!p.redesp.fim?p.redesp.etapa:0; // 1 = indo ao ponto de redespacho, 2 = saindo do ponto
const endEntrega=p=>rdE(p)===1?(p.redesp.ponto||''):rdE(p)===2&&p.redesp.final?p.redesp.final:endEntrega0(p);
const cidEnt=p=>rdE(p)===1?(p.redesp.cidade||p.cidade):p.cidade;
const endOf=p=>{const c=coordsDe(p.localGps);if(c)return c;if(ehGps(p)&&p.localGps)return p.localGps;return [endEntrega(p),cidEnt(p)&&cidEnt(p)!=='Outra'?cidEnt(p):'','PR'].filter(Boolean).join(', ')};
const waOf=t=>{t=String(t||'').replace(/\D/g,'');return t?`https://wa.me/${t.length<=11?'55'+t:t}`:''};
const CRM='https://crm3.link2bot.com.br/#/customer-service';
const mapOf=p=>{
  const dest=endOf(p);
  let o='';try{const ls=p.rota&&p.data?paradasRota(p.rota,p.data,undefined,sOf(p)):[];o=saidaLoja(lojaDaRota(ls.length?ls:[p]));o=coordsDe(o)||o}catch(e){}
  if(/^https?:\/\//.test(dest))return dest;
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving${o?'&origin='+encodeURIComponent(o):''}&destination=${encodeURIComponent(dest)}`;
};
const imgOf=id=>'/_blob/'+encodeURIComponent(id);
const dh=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
// senha: formato antigo (SHA-256 simples) e formato novo (PBKDF2 com sal por usuário, bem mais difícil de quebrar)
const hexDe=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashAntigo(login,senha){return hexDe(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`bf:${login.trim().toLowerCase()}:${senha}`)))}
const PBK_IT=150000;
async function pbkdf2(login,senha,sal,it){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(`bf:${login.trim().toLowerCase()}:${senha}`),'PBKDF2',false,['deriveBits']);
  return hexDe(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(sal),iterations:it},k,256))}
async function hash(login,senha){const sal=hexDe(crypto.getRandomValues(new Uint8Array(16)));return `pbkdf2$${PBK_IT}$${sal}$${await pbkdf2(login,senha,sal,PBK_IT)}`}
async function confereSenha(u,senha){const h=String(u.hash||'');
  if(h.startsWith('pbkdf2$')){const[,it,sal,v]=h.split('$');return (await pbkdf2(u.login,senha,sal,+it))===v}
  return (await hashAntigo(u.login,senha))===h}
const SENHA_MIN=6;

let downloads=null,pedidos=[],db=null,col=null,sample=null,assets=null,tab='ativos',editId=null;
let pend=null,lojasEnd={};
const f=$('#f'),dlg=$('#dlg');
f.cidade.innerHTML=CIDADES.map(c=>`<option>${c}</option>`).join('');
f.status.innerHTML=ST.map(s=>`<option value="${s.k}">${s.n}</option>`).join('');
try{const l=localStorage.getItem('bf_loja');if(l)$('#loja').value=l}catch(e){}


function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}
function msg(el,t,cls){el.hidden=!t;el.className='msg '+(cls||'');el.innerHTML=t||''}
const acharPedido=n=>{n=String(n||'').replace(/^#/,'').trim().toLowerCase();if(!n)return null;const pn=p=>String(p.nota||'').trim().toLowerCase()===n;return pedidos.find(p=>String(p.numero)===n)||pedidos.find(p=>pn(p)&&!['cancelado','entregue'].includes(p.status))||pedidos.find(pn)};
