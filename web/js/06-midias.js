/* Fotos e vídeos da carga e dos pedidos */
/* ---------- FOTOS E VÍDEOS (CARGA E PEDIDOS) ---------- */
const MAXV=20*1024*1024;
const midSrc=id=>String(id).startsWith('blob:')?id:imgOf(id);
function galeria(ms,ctx){
  ms=ms||[];if(!ms.length)return '';
  return `<div class="gal">${ms.map(m=>`<button class="gi" data-mv="${esc(m.id)}" data-ctx="${esc(ctx)}" aria-label="Abrir ${m.tipo==='video'?'vídeo':'foto'}">${m.tipo==='video'?`<video src="${midSrc(m.id)}#t=0.5" muted preload="metadata" playsinline></video><span class="play">▶</span>`:`<img src="${midSrc(m.id)}" alt="" loading="lazy">`}</button>`).join('')}</div>`;
}
let midAlvo=null;
function pedirMidia(ctx){midAlvo=ctx;$('#fmid').click()}
function midiasDe(ctx){if(ctx.startsWith('p:'))return pedidos.find(p=>p.id===ctx.slice(2))?.midias||[];return (rotasInfo[ctx.slice(2)]||{}).midias||[]}
async function gravarMidias(ctx,ms,txt){
  if(bloqueado())return;
  if(ctx.startsWith('p:')){const o=pedidos.find(p=>p.id===ctx.slice(2));if(!o)return;const p={...o,midias:ms,atualizado:new Date().toISOString()};log(p,txt);await salvar(p)}
  else{const k=ctx.slice(2),[nome,data]=[rotasInfo[k]?.nome||rSel?.nome,rotasInfo[k]?.data||rSel?.data];const d={...(rotasInfo[k]||{}),nome,data,saida:rotasInfo[k]?.saida||rSel?.saida||1,midias:ms,atualizado:new Date().toISOString()};
    rotasInfo={...rotasInfo,[k]:d};if(db){try{await db.collection('rotasdia').doc(k).set(d)}catch(e){toast('Não foi possível salvar')}}}
  refresh();
}
$('#fmid').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';const ctx=midAlvo;if(!files.length||!ctx)return;
  const novos=[];let i=0;
  for(const f of files){
    i++;const video=f.type.startsWith('video/');
    if(!video&&!f.type.startsWith('image/')){toast('Arquivo não é foto nem vídeo');continue}
    if(video&&f.size>MAXV){toast(`Vídeo de ${(f.size/1048576).toFixed(0)} MB é grande demais (máx. 20 MB). Grave um vídeo mais curto.`);continue}
    toast(`Enviando ${i} de ${files.length}…`);
    const blob=video?f:await reduzir(f);
    try{
      const id=assets?(await assets.upload(blob)).id:URL.createObjectURL(blob);
      novos.push({id,tipo:video?'video':'foto',t:new Date().toISOString(),por:eu.nome||''});
    }catch(err){toast('Falha ao enviar: '+(err?.message||'tente de novo'))}
  }
  if(!novos.length)return;
  await gravarMidias(ctx,[...midiasDe(ctx),...novos],`${novos.length} foto(s)/vídeo(s) ${ctx.startsWith('r:')?'da carga':'do pedido'} adicionado(s)`);
  toast(`${novos.length} arquivo(s) salvo(s)`);
};
let mvAtual=null;
function abrirMidia(id,ctx){
  const ms=midiasDe(ctx),i=ms.findIndex(m=>m.id===id);if(i<0)return;const m=ms[i];mvAtual={id,ctx};
  $('#mvBody').innerHTML=(m.tipo==='video'?`<video src="${midSrc(m.id)}" controls autoplay playsinline></video>`:`<img src="${midSrc(m.id)}" alt="Foto">`)+
    `<p class="meta" style="margin:8px 12px">${m.tipo==='video'?'Vídeo':'Foto'} ${i+1} de ${ms.length} · ${dh(m.t)}${m.por?' · '+esc(m.por):''}</p>`;
  $('#mvDel').textContent='Excluir';$('#mvDel').dataset.c='';
  $('#mvPrev').disabled=i===0;$('#mvNext').disabled=i===ms.length-1;
  if(!$('#mv').open)$('#mv').showModal();
}
$('#mvClose').onclick=()=>{$('#mvBody').innerHTML='';$('#mv').close()};
$('#mv').addEventListener('close',()=>{$('#mvBody').innerHTML=''});
$('#mvPrev').onclick=()=>{const ms=midiasDe(mvAtual.ctx),i=ms.findIndex(m=>m.id===mvAtual.id);if(i>0)abrirMidia(ms[i-1].id,mvAtual.ctx)};
$('#mvNext').onclick=()=>{const ms=midiasDe(mvAtual.ctx),i=ms.findIndex(m=>m.id===mvAtual.id);if(i<ms.length-1)abrirMidia(ms[i+1].id,mvAtual.ctx)};
$('#mvDel').onclick=async()=>{
  const b=$('#mvDel');if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Confirmar exclusão';return}
  const {id,ctx}=mvAtual;await gravarMidias(ctx,midiasDe(ctx).filter(m=>m.id!==id),'Foto/vídeo excluído');
  $('#mv').close();toast('Excluído');
};
document.addEventListener('click',e=>{
  const w=e.target.closest('a[data-tel]');if(w){const t=w.dataset.tel.replace(/\D/g,'');if(t){try{navigator.clipboard.writeText(t).then(()=>toast(`Telefone ${t} copiado — cole na busca do CRM`),()=>{})}catch(err){}}return}
  const z=e.target.closest('.thumbw[data-z]');if(z&&!z.closest('#list,#slist')){e.stopPropagation();return ampliar(imgOf(z.dataset.z))}
  const g=e.target.closest('[data-mv]');if(g){e.stopPropagation();return abrirMidia(g.dataset.mv,g.dataset.ctx)}
  const a=e.target.closest('[data-mid]');if(a){e.stopPropagation();return pedirMidia(a.dataset.mid)}
},true);
