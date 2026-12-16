/* ---------- FILA OFFLINE DE ENTREGAS ----------
   Sem internet, a entrega marcada pelo motorista fica guardada no aparelho (com a hora em que foi feita)
   e é enviada sozinha quando a conexão volta. Só vale para pedido "Na rota" que vira "Entregue"
   (ou chegada ao ponto de redespacho). */
const FILA_K='brad_fila_ent';
const lerFila=()=>{try{return JSON.parse(localStorage.getItem(FILA_K)||'[]')}catch(e){return[]}};
const gravarFila=f=>{try{localStorage.setItem(FILA_K,JSON.stringify(f))}catch(e){}mostrarFila()};
const naFila=id=>lerFila().some(x=>x.id===id);
// erro de rede (sem sinal, sinal fraco, servidor fora do ar) — não é erro de permissão
const erroRede=e=>!navigator.onLine||e==='tempo'||/fetch|network|load failed|timeout|tempo|conex/i.test(String(e?.message||e||''));
// gravação com limite de tempo: com sinal fraco a requisição pode ficar presa por minutos
const comTempo=(pr,ms=15000)=>Promise.race([pr,new Promise((_,r)=>setTimeout(()=>r('tempo'),ms))]);
const entregaDeRota=(antes,p)=>!!antes&&antes.status==='rota'&&(p.status==='entregue'||(!!p.redesp?.chegou&&!antes.redesp?.chegou));
function enfileirar(antes,p){
  const f=lerFila().filter(x=>x.id!==p.id);
  f.push({id:p.id,antes,depois:p,t:new Date().toISOString(),por:eu.login||''});
  gravarFila(f);
}
// coloca por cima dos dados do servidor as entregas que ainda não subiram
function aplicarFila(lista){
  const f=lerFila();if(!f.length)return lista;
  return lista.map(s=>{const q=f.find(x=>x.id===s.id);if(!q||s.status!=='rota')return s;return{...q.depois,id:s.id}});
}
let enviandoFila=false;
async function enviarFila(){
  if(enviandoFila||!col||!navigator.onLine)return;
  let f=lerFila();if(!f.length)return;
  enviandoFila=true;let ok=0;
  try{
    for(const q of [...f]){
      try{
        const g=await comTempo(col.doc(q.id).get());
        const dd=g&&(typeof g.data==='function'?g.data():g.data),S=dd?{...dd,id:q.id}:null;
        // já foi entregue (ou o pedido não existe mais): nada a enviar
        if(!S||S.status!=='rota'){f=f.filter(x=>x!==q);gravarFila(f);continue}
        const d=difPedido(q.antes,q.depois),m={...S};
        for(const[k,v]of Object.entries(d)){if(k==='hist')continue;if(v===null)delete m[k];else m[k]=v}
        const velhos=new Set((q.antes.hist||[]).map(h=>JSON.stringify(h)));
        m.hist=(S.hist||[]).concat((q.depois.hist||[]).filter(h=>!velhos.has(JSON.stringify(h)))).slice(-30);
        const d2=difPedido(S,m);
        if(Object.keys(d2).length)await comTempo(col.doc(q.id).update(d2));
        f=f.filter(x=>x!==q);gravarFila(f);ok++;
        try{regProc(S,m,null)}catch(e){}
      }catch(e){if(erroRede(e))break; // continua sem sinal: tenta de novo depois
        console.warn('fila de entregas',e);}
    }
  }finally{enviandoFila=false}
  if(ok)toast(`✓ ${ok} entrega${ok>1?'s':''} guardada${ok>1?'s':''} sem internet ${ok>1?'foram enviadas':'foi enviada'}`);
}
function mostrarFila(){
  const n=lerFila().length;let b=$('#filaEnt');
  if(!n){if(b)b.remove();return}
  if(!b){b=document.createElement('div');b.id='filaEnt';b.className='filaent';document.body.appendChild(b);b.onclick=()=>enviarFila()}
  b.innerHTML=`⏳ <b>${n}</b> entrega${n>1?'s':''} aguardando internet para enviar${navigator.onLine?' — <u>enviar agora</u>':''}`;
}
window.addEventListener('online',()=>{mostrarFila();setTimeout(enviarFila,1500)});
window.addEventListener('offline',mostrarFila);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')enviarFila()});
setInterval(enviarFila,30000);
mostrarFila();
