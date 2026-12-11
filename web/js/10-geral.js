/* Enviar pedido para…, botões gerais e foto ampliada */
/* ---------- ENVIAR PEDIDO PARA ---------- */
const DEST={novo:'Logística',corte:'Corte',cortado:'Corte pronto',colagem:'Colagem',colado:'Colagem pronta',separacao:'Separação',separado:'Separação pronta',rota:'Na rota',entregue:'Entregue'};
let envDest='';
function envRender(){
  for(const b of document.querySelectorAll('#envOps [data-dest]'))b.setAttribute('aria-pressed',b.dataset.dest===envDest);
  $('#envNumL').hidden=!envDest;$('#envOk').hidden=!envDest;
  $('#envOk').textContent=envDest?`Enviar para ${DEST[envDest]}`:'';
}
$('#envBtn').onclick=()=>{envDest='';$('#envNum').value='';$('#envLog').innerHTML='';envRender();$('#envD').showModal()};
$('#envOps').onclick=e=>{const b=e.target.closest('[data-dest]');if(!b)return;envDest=b.dataset.dest;envRender();$('#envNum').focus()};
$('#envFechar').onclick=()=>$('#envD').close();
$('#envF').addEventListener('submit',async e=>{
  e.preventDefault();if(!envDest)return;
  const nums=$('#envNum').value.split(/[\s,;]+/).filter(Boolean);if(!nums.length)return;
  const out=[];
  for(const n of nums){
    const p=acharPedido(n);
    if(!p){out.push(`<p class="msg err">Nº ${esc(n)}: pedido não encontrado.</p>`);continue}
    if(p.status===envDest){out.push(`<p class="msg">#${p.numero} — ${esc(p.cliente)} já está em ${esc(stOf(envDest).n)}.</p>`);continue}
    if(p.status==='cancelado'){out.push(`<p class="msg err">#${p.numero} — ${esc(p.cliente)} está ${esc(stOf(p.status).n)}; não foi enviado.</p>`);continue}
    const ok=await mudar(p,envDest);
    out.push(ok?`<p class="msg ok">✓ #${p.numero} — ${esc(p.cliente)} → <b>${esc(stOf(envDest).n)}</b></p>`:`<p class="msg err">#${p.numero}: não foi possível salvar.</p>`);
  }
  $('#envLog').innerHTML=out.join('')+$('#envLog').innerHTML;
  $('#envNum').value='';$('#envNum').focus();
});

/* ---------- GERAL ---------- */
$('#novo').onclick=()=>{pend=null;abrir()};
$('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){tab=b.dataset.tab;render()}};
$('#list').onclick=async e=>{
  const z=e.target.closest('[data-z]');if(z)return ampliar(imgOf(z.dataset.z));
  const ed=e.target.closest('[data-ed]');if(ed)return abrir(ed.dataset.ed);
  const b=e.target.closest('[data-st]');if(!b)return;
  const o=pedidos.find(x=>x.id===b.dataset.id);if(o)await mudar(o,b.dataset.st);
};
let zUrl=null;
function marcaCopia(c){
  const g=c.getContext('2d');
  const W=c.width,H=c.height,d=Math.hypot(W,H);
  g.save();g.translate(W/2,H/2);g.rotate(-Math.atan2(H,W));
  g.textAlign='center';g.textBaseline='middle';
  const big=Math.round(d/5.5);
  g.font=`900 ${big}px Figtree, Arial, sans-serif`;
  g.lineWidth=Math.max(4,big/14);g.strokeStyle='rgba(255,255,255,.55)';g.fillStyle='rgba(230,38,31,.42)';
  g.strokeText('CÓPIA',0,0);g.fillText('CÓPIA',0,0);
  {const quem=String(eu.nome||eu.login||'').trim().toUpperCase();if(quem){const nm=Math.round(big*.3);g.font=`900 ${nm}px Figtree, Arial, sans-serif`;g.lineWidth=Math.max(3,nm/10);g.strokeText(quem,0,big*.62);g.fillText(quem,0,big*.62)}}
  const sm=Math.round(big/3.2);g.font=`800 ${sm}px Figtree, Arial, sans-serif`;g.fillStyle='rgba(230,38,31,.22)';
  for(let y=-d/2;y<d/2;y+=sm*3.2)for(let x=-d/2+((y/(sm*3.2))%2?sm*2.5:0);x<d/2;x+=sm*5)if(Math.abs(y)>big*.95)g.fillText('CÓPIA',x,y);
  g.restore();
  g.fillStyle='rgba(230,38,31,.9)';g.fillRect(0,0,W,Math.max(28,H*.045));
  g.fillStyle='#fff';g.font=`800 ${Math.max(16,Math.round(H*.028))}px Figtree, Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.fillText('CÓPIA — NÃO REIMPRIMIR',W/2,Math.max(28,H*.045)/2);
}
async function ampliar(src,semMarca,tent=0){
  const zi=$('#zimg');zi.removeAttribute('src');zi.alt='Carregando…';$('#zoom').showModal();
  try{
    const img=new Image();await new Promise((ok,erro)=>{img.onload=ok;img.onerror=()=>erro(new Error('imagem'));img.src=src});
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    const g=c.getContext('2d');g.drawImage(img,0,0);
    if(!semMarca)marcaCopia(c);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));
    if(!blob)throw new Error('canvas');
    if(zUrl)URL.revokeObjectURL(zUrl);zUrl=URL.createObjectURL(blob);zi.src=zUrl;zi.alt='Foto do pedido (cópia)';
  }catch(e){console.warn('ampliar',src,e);if(tent<2&&!String(src).startsWith('data:')){zi.alt='Carregando…';await new Promise(r=>setTimeout(r,1200));return ampliar(src,semMarca,tent+1)}// último recurso: mostra a imagem original, com a marca "CÓPIA" por cima (sem desenhar em canvas)
    zi.onerror=()=>{zi.onerror=null;zi.alt='Não foi possível abrir a foto. Feche e abra o app de novo.'};$('#zoom').classList.toggle('zmarca',!semMarca);$('#zoom').dataset.quem=String(eu.nome||eu.login||'').trim().toUpperCase();zi.src=src;zi.alt='Foto do pedido (cópia)';return}
  $('#zoom').classList.remove('zmarca');
}
$('#fimg').onclick=()=>ampliar($('#fimg').src);
$('#zclose').onclick=()=>$('#zoom').close();
$('#q').oninput=render;
$('#loja').onchange=()=>{try{localStorage.setItem('bf_loja',$('#loja').value)}catch(e){}refresh()};
