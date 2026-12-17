/* Mapas (sequência, Mapbox e mini mapa) */
/* ---------- MAPA DA SEQUÊNCIA (master) ---------- */
const CIDADE_XY={'Foz do Iguaçu':[-25.5163,-54.5854],'Santa Terezinha de Itaipu':[-25.4392,-54.4003],'São Miguel do Iguaçu':[-25.3489,-54.2370],'Itaipulândia':[-25.1366,-54.3003],'Medianeira':[-25.2954,-54.0939],'Serranópolis do Iguaçu':[-25.3797,-54.0517],'Matelândia':[-25.2408,-53.9967],'Céu Azul':[-25.1489,-53.8417],'Ramilândia':[-25.1195,-54.0230],'Missal':[-25.0919,-54.2477],'Santa Helena':[-24.8603,-54.3321]};
const hashN=t=>{let h=0;for(const c of String(t))h=(h*31+c.charCodeAt(0))|0;return h};
function pontoDe(p){
  const c=coordsDe(p.localGps);if(c){const[a,b]=c.split(',').map(Number);return{lat:a,lng:b,aprox:false}}
  const cc=CIDADE_XY[p.cidade];if(!cc)return null;
  const h=hashN(p.id||p.cliente),r=0.006+((h>>>3)%7)*0.0012,ang=((h>>>8)%360)*Math.PI/180;
  return{lat:cc[0]+r*Math.sin(ang),lng:cc[1]+r*Math.cos(ang),aprox:true};
}
function pontoOrigem(ls){
  const o=origem(ls),c=coordsDe(o);if(c){const[a,b]=c.split(',').map(Number);return{lat:a,lng:b}}
  const l=lojaDaRota(ls);const cc=l==='Medianeira'?CIDADE_XY['Medianeira']:l==='Foz'?CIDADE_XY['Foz do Iguaçu']:CIDADE_XY['São Miguel do Iguaçu'];return{lat:cc[0],lng:cc[1],aprox:!c}
}
const kmEntre=(a,b)=>{const R=6371,dl=(b.lat-a.lat)*Math.PI/180,dg=(b.lng-a.lng)*Math.PI/180,x=Math.sin(dl/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
var mapa=null; // {grupos:[{ids,label,pt,num}], ordem:[gi...], nova:[gi...]|null, view:{x,y,w,h}}
// mapa ao vivo ao lado da ordem de entrega
// ===== Mapbox (via conector do usuário) =====
let mbx=null,mbxErr='';const MBS='Mapbox';
const mbGeo={},mbRota={},mbImg={},mbPend=new Set();let mvLast=null,mbTimer=0,mbCarreg=false;
try{Object.assign(mbGeo,JSON.parse(localStorage.getItem('mbGeo2')||'{}'))}catch(e){}
function mbSalvaGeo(){try{const o={};for(const k in mbGeo)if(mbGeo[k])o[k]=mbGeo[k];localStorage.setItem('mbGeo2',JSON.stringify(o))}catch(e){}}
function mbTextos(o,acc=[],img=[]){
  if(o==null)return{acc,img};
  if(typeof o==='string'){acc.push(o);if(/^(iVBOR|\/9j\/)/.test(o)&&o.length>500)img.push(o);return{acc,img}}
  if(Array.isArray(o)){o.forEach(x=>mbTextos(x,acc,img));return{acc,img}}
  if(typeof o==='object'){if((o.type==='image'||/^image\//.test(o.mimeType||''))&&typeof o.data==='string')img.push((o.mimeType||'image/png')+'|'+o.data);for(const k in o)if(k!=='data'||o.type!=='image')mbTextos(o[k],acc,img)}
  return{acc,img};
}
async function mbCall(tool,input){return await mbx.callTool(MBS,tool,input)}
function mbPonto1(o){let r=null;const w=x=>{if(r||!x||typeof x!=='object')return;if(Array.isArray(x)){for(const y of x)w(y);return}
  const g=x.geometry;if(g&&g.type==='Point'&&Array.isArray(g.coordinates)&&typeof g.coordinates[0]==='number'){r={lat:g.coordinates[1],lng:g.coordinates[0]};return}
  if(typeof x.latitude==='number'&&typeof x.longitude==='number'){r={lat:x.latitude,lng:x.longitude};return}
  for(const k in x)w(x[k])};w(o);return r}
function mbQ(p){const e=endEntrega(p);if(!e)return '';const c=cidEnt(p)||'';return (e+(c&&!e.toLowerCase().includes(c.toLowerCase())?', '+c:'')+' - PR').slice(0,190)}
async function mbGeocode(q,perto){
  if(!q)return null;if(q in mbGeo)return mbGeo[q];
  const pay=await mbCall('search_and_geocode_tool',{q,country:['BR'],language:'pt',...(perto?{proximity:{longitude:perto.lng,latitude:perto.lat}}:{})});
  const {acc}=mbTextos(pay),t=acc.join('\n');let m=t.match(/Coordinates:\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/),pt=null;
  if(m)pt={lat:+m[1],lng:+m[2]};else pt=mbPonto1(pay&&pay.structuredContent!==undefined?pay.structuredContent:pay);
  if(!pt){for(const x of acc){try{pt=mbPonto1(JSON.parse(x))}catch(e){}if(pt)break}}
  if(pt&&perto&&kmEntre(pt,perto)>80)pt=null; // resultado longe demais: descarta
  mbGeo[q]=pt;mbSalvaGeo();return pt;
}
async function mbDirecoes(pts){
  const k=pts.map(p=>p.lat.toFixed(5)+','+p.lng.toFixed(5)).join(';');if(mbRota[k])return mbRota[k];
  const pay=await mbCall('directions_tool',{coordinates:pts.slice(0,25).map(p=>({longitude:p.lng,latitude:p.lat})),routing_profile:'mapbox/driving',geometries:'geojson',overview:'full'});
  let geo=null,dist=null,dur=null;
  const achar=o=>{if(!o||typeof o!=='object')return;if(Array.isArray(o)){o.forEach(achar);return}
    if(!geo&&o.type==='LineString'&&Array.isArray(o.coordinates))geo=o.coordinates;
    if(dist==null&&typeof o.distance==='number'&&typeof o.duration==='number'&&o.geometry){dist=o.distance;dur=o.duration}
    for(const x in o)achar(o[x])};
  achar(pay);
  if(!geo){const {acc}=mbTextos(pay);for(const s of acc){try{const j=JSON.parse(s);achar(j);if(geo)break}catch(e){}}}
  const r={geo:geo?geo.map(c=>({lng:c[0],lat:c[1]})):null,km:dist!=null?dist/1000:null,min:dur!=null?dur/60:null};
  mbRota[k]=r;return r;
}
const MW=600,MH=720;
function mercX(lng,z){return (lng+180)/360*512*2**z}
function mercY(lat,z){const s=Math.sin(lat*Math.PI/180);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*512*2**z}
function mbVista(pts){
  let a=Math.min(...pts.map(p=>p.lng)),b=Math.max(...pts.map(p=>p.lng)),c=Math.min(...pts.map(p=>p.lat)),d=Math.max(...pts.map(p=>p.lat));
  const dx=Math.max(mercX(b,0)-mercX(a,0),1e-6),dy=Math.max(mercY(c,0)-mercY(d,0),1e-6);
  let z=Math.min(Math.log2(MW*0.82/dx),Math.log2(MH*0.82/dy),17);z=Math.floor(z*4)/4;
  return{z,lng:(a+b)/2,lat:(c+d)/2};
}
function mbXY(v,p){return{x:MW/2+mercX(p.lng,v.z)-mercX(v.lng,v.z),y:MH/2+mercY(p.lat,v.z)-mercY(v.lat,v.z)}}
const mbImgP={},mbFalhas={};
function mbImagem(v){const k=v.z+'|'+v.lng.toFixed(5)+'|'+v.lat.toFixed(5);if(k in mbImg)return Promise.resolve(mbImg[k]);if(!mbImgP[k])mbImgP[k]=mbImagem0(v,k).finally(()=>{delete mbImgP[k]});return mbImgP[k]}
async function mbImagem0(v,k){
  const pay=await mbCall('static_map_image_tool',{center:{longitude:+v.lng.toFixed(6),latitude:+v.lat.toFixed(6)},zoom:v.z,size:{width:MW,height:MH},style:'mapbox/streets-v12'});
  const {img}=mbTextos(pay);let u=null;
  if(img.length){const s=img[0],i=s.indexOf('|');u=i>0&&i<40?`data:${s.slice(0,i)};base64,${s.slice(i+1)}`:`data:image/${s.startsWith('/9j/')?'jpeg':'png'};base64,${s}`}
  if(u)u=await mbTestaImg(u);
  mbImg[k]=u;if(!u&&(mbFalhas[k]=(mbFalhas[k]||0)+1)<=3)setTimeout(()=>{delete mbImg[k];try{mbAgendar()}catch(e){}},20000*mbFalhas[k]); // falhou: não guarda, tenta de novo depois
  return u;
}
function mbCarrega(src){return new Promise(r=>{const i=new Image();i.onload=()=>r(true);i.onerror=()=>r(false);i.src=src;setTimeout(()=>r(false),8000)})}
async function mbTestaImg(u){
  if(await mbCarrega(u))return u;
  try{const [h,b64]=u.split(',');const mt=h.slice(5).split(';')[0];const bin=atob(b64),arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
    const bu=URL.createObjectURL(new Blob([arr],{type:mt}));if(await mbCarrega(bu))return bu}catch(e){}
  mbxErr='O fundo com as ruas não pôde ser exibido neste app.';return null;
}
// monta dados reais: geocodifica paradas e origem, rota pelas ruas e imagem
async function mbPreparar(ls,nums){
  if(!mbx)return;
  const orq=origem(ls),base=pontoOrigem(ls);
  const jobs=[];
  if(orq&&!coordsDe(orq)&&!(orq in mbGeo))jobs.push(mbGeocode(orq,base));
  ls.forEach(p=>{if(!coordsDe(p.localGps)){const q=mbQ(p);if(q&&!(q in mbGeo))jobs.push(mbGeocode(q,base))}});
  for(const j of jobs){try{await j}catch(e){mbxErr=mbMsg(e)}}
  const d=mbDados(ls,nums);
  try{if(d.cam.length>1)await mbDirecoes(d.cam)}catch(e){mbxErr=mbMsg(e)}
  const d2=mbDados(ls,nums);
  try{await mbImagem(d2.v)}catch(e){mbxErr=mbMsg(e)}
}
function mbMsg(e){const c=e?.code||'';return c==='server_not_connected'?'Conecte o Mapbox na sua conta do Claude para ver o mapa real.':c==='permission_denied'||c==='consent_denied'?'Permissão do Mapbox negada.':'Mapbox indisponível agora ('+(c||'erro')+').'}
// pedido/parada que não tem como aparecer no mapa (sem GPS e endereço não encontrado). Enquanto a busca não terminou, não marca.
function semPontoMapa(p){if(typeof mbx==='undefined'||!mbx||mbPonto(p))return false;const q=mbQ(p);return !q||mbGeo[q]===null}
// redespacho: o ponto do mapa vem só do que foi cadastrado no redespacho (1ª etapa = ponto de transbordo, 2ª = entrega final)
function gpsDoPonto(p){const r=p.redesp,e=rdE(p);if(r&&typeof r==='object'&&e){return coordsDe(e===1?r.gpsPonto:r.gpsFinal)||coordsDe(endEntrega(p))}return coordsDe(p.localGps)||coordsDe(endEntrega(p))}
function mbPonto(p){const c=gpsDoPonto(p);if(c){const[a,b]=c.split(',').map(Number);return{lat:a,lng:b,fonte:'gps'}}const q=mbQ(p),g=q&&mbGeo[q];return g?{...g,fonte:'end'}:null}
function mbDados(ls,nums){
  const g=[];ls.forEach((p,i)=>{let gr=g.find(x=>x.num===nums[i]);if(!gr){gr={num:nums[i],ps:[],pt:null};g.push(gr)}gr.ps.push(p);if(!gr.pt)gr.pt=mbPonto(p)});
  const orq=origem(ls);let o=null;const oc=coordsDe(orq);if(oc){const[a,b]=oc.split(',').map(Number);o={lat:a,lng:b}}else if(orq&&mbGeo[orq])o=mbGeo[orq];if(!o)o=pontoOrigem(ls);
  const cam=[o,...g.map(x=>x.pt).filter(Boolean)];
  const k=cam.map(p=>p.lat.toFixed(5)+','+p.lng.toFixed(5)).join(';'),rota=mbRota[k]||null;
  const fit=mbVista([...cam,...(rota&&rota.geo?rota.geo:[])]);
  const sig=ls.map(p=>p.id).sort().join(',');if(mbOver&&mbOver.sig!==sig)mbOver=null;
  const v=mbOver?{z:mbOver.z,lng:mbOver.lng,lat:mbOver.lat}:fit;
  return{g,o,cam,rota,v,fit,sig};
}
function mbAgendar(){clearTimeout(mbTimer);mbCarreg=true;mbTimer=setTimeout(async()=>{const a=mvLast;if(!a)return;const sig=JSON.stringify(a.ls.map(p=>p.id));
  if(mbPend.has(sig))return;mbPend.add(sig);try{await mbPreparar(a.ls,a.nums)}finally{mbPend.delete(sig);mbCarreg=false}
  if(mvLast&&JSON.stringify(mvLast.ls.map(p=>p.id))===sig){const el=rmapaAtual();if(el){const t=document.createElement('div');t.innerHTML=mapaVivo(mvLast.ls,mvLast.nums,true);el.replaceWith(t.firstElementChild)}marcarSemMapa()}},400)}
// depois que o mapa terminou de procurar os endereços, marca na lista quem ficou sem ponto
function marcarSemMapa(){if(mvLast){const k=document.querySelector('.rmini .rkm');if(k)k.textContent=kmRotaTxt(mvLast.ls,mvLast.nums)}document.querySelectorAll('.stops.mini [data-ped]').forEach(b=>{const p=todosPedidos.find(x=>x.id===b.dataset.ped);if(!p)return;const tem=b.parentElement.querySelector('.semmapa');if(semPontoMapa(p)&&!tem)b.insertAdjacentHTML('afterend','<span class="semmapa">⚠ Não aparece no mapa</span>');else if(tem&&!semPontoMapa(p))tem.remove()})}

let mbOver=null,mbUltImg=null,mbImgT=0;
function rmapaAtual(){return document.body.dataset.v==='entregas'?document.querySelector('#entregas .rmapa'):[...document.querySelectorAll('.rmapa')].find(x=>!x.closest('#entregas'))}
function mbRedesenhar(){if(!mvLast)return;const el=rmapaAtual();if(!el)return;const t=document.createElement('div');t.innerHTML=mapaVivo(mvLast.ls,mvLast.nums,true);el.replaceWith(t.firstElementChild)}
function mbImgAgendar(){clearTimeout(mbImgT);mbImgT=setTimeout(async()=>{if(!mvLast||!mbx)return;const d=mbDados(mvLast.ls,mvLast.nums);const k=d.v.z+'|'+d.v.lng.toFixed(5)+'|'+d.v.lat.toFixed(5);if(k in mbImg)return;try{await mbImagem(d.v)}catch(e){mbxErr=mbMsg(e)}mbRedesenhar()},350)}
function mbInvXY(v,x,y){const ws=512*2**v.z,X=mercX(v.lng,v.z)+x-MW/2,Y=mercY(v.lat,v.z)+y-MH/2;return{lng:X/ws*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*Y/ws)))*180/Math.PI}}
document.addEventListener('click',e=>{const b=e.target.closest('.rmapa [data-mz]');if(!b||!mvLast)return;e.preventDefault();e.stopPropagation();
  const d=mbDados(mvLast.ls,mvLast.nums),dz=+b.dataset.mz;
  if(dz===0)mbOver=null;else{const z=Math.max(5,Math.min(19,d.v.z+dz));mbOver={sig:d.sig,z,lng:d.v.lng,lat:d.v.lat}}
  mbRedesenhar()},true);
let mbArr=null;
document.addEventListener('pointerdown',e=>{const sv=e.target.closest('.rmapa svg.mreal');if(!sv||!mvLast||e.button>0)return;const r=sv.getBoundingClientRect();
  const k=Math.max(MW/r.width,MH/r.height);const pin=e.target.closest('.mpin');
  mbArr={sv,x:e.clientX,y:e.clientY,k,mov:false,id:e.pointerId,pin:pin&&!soProprios()&&!soLeitura()&&document.body.dataset.v!=='entregas'?pin:null}});
document.addEventListener('pointermove',e=>{if(!mbArr||e.pointerId!==mbArr.id)return;const dx=e.clientX-mbArr.x,dy=e.clientY-mbArr.y;if(!mbArr.mov&&Math.hypot(dx,dy)<6)return;
  if(!mbArr.mov){mbArr.mov=true;try{mbArr.sv.setPointerCapture(e.pointerId)}catch(_){}}
  e.preventDefault();const g=mbArr.pin||mbArr.sv.querySelector('.mpan');if(g){g.setAttribute('transform',`translate(${dx*mbArr.k} ${dy*mbArr.k})`);if(mbArr.pin)g.classList.add('arrast')}},{passive:false});
function mbSolta(e){if(!mbArr||e.pointerId!==mbArr.id)return;const a=mbArr;mbArr=null;if(!a.mov)return;
  if(a.pin){mbArrastou=Date.now();return mbSoltaPin(a,e)}
  const d=mbDados(mvLast.ls,mvLast.nums),c=mbInvXY(d.v,MW/2-(e.clientX-a.x)*a.k,MH/2-(e.clientY-a.y)*a.k);
  mbOver={sig:d.sig,z:d.v.z,lng:+c.lng.toFixed(5),lat:+c.lat.toFixed(5)};mbArrastou=Date.now();mbRedesenhar()}
let mbArrastou=0;

let mbUndo=null;
async function mbSoltaPin(a,e){
  const c=a.pin.querySelector('circle'),d=mbDados(mvLast.ls,mvLast.nums);
  const x=+c.getAttribute('cx')+(e.clientX-a.x)*a.k,y=+c.getAttribute('cy')+(e.clientY-a.y)*a.k,g=mbInvXY(d.v,x,y);
  const n=+a.pin.dataset.mg,ls=paradasSel(),nums=numParadas(ls),alvo=ls.filter((p,j)=>nums[j]===n);
  if(!alvo.length)return mbRedesenhar();
  const coord=`${g.lat.toFixed(6)},${g.lng.toFixed(6)}`;
  mbUndo={n,itens:alvo.map(p=>({id:p.id,localGps:p.localGps||''}))};
  for(const p of alvo)await salvar({...p,localGps:coord});
  toast(`Local da entrega ${n} atualizado`);
  mbBoxSt={n,html:`<label>Novo local da entrega ${n} salvo</label><small>${esc(alvo.map(p=>p.cliente).join(' / '))} · GPS ${esc(coord)}</small><div class="row" style="gap:6px"><button type="button" class="btn" data-mpundo>Desfazer</button><button type="button" class="btn pri" data-mpfecha>OK</button></div>`};
  mbReporBox();
}
let mbBoxSt=null;
function mbReporBox(){if(!mbBoxSt)return;const wr=document.querySelector('.rmapa .mwrap');if(!wr||wr.querySelector('.mped-local'))return;
  const pin=wr.querySelector(`.mpin[data-mg="${mbBoxSt.n}"]`);const rw=wr.getBoundingClientRect(),rc=pin?pin.getBoundingClientRect():{left:rw.left+rw.width/2,width:0,bottom:rw.top+60};
  const box=document.createElement('div');box.className='mped mped-local';box.style.left=Math.min(Math.max(4,rc.left-rw.left+rc.width/2-95),rw.width-194)+'px';box.style.top=Math.min(rc.bottom-rw.top+6,rw.height-140)+'px';
  box.innerHTML=mbBoxSt.html;wr.appendChild(box)}
new MutationObserver(()=>{if(mbBoxSt)mbReporBox()}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-mpfecha]')){mbBoxSt=null;e.target.closest('.mped')?.remove();return}
  if(!e.target.closest('[data-mpundo]')||!mbUndo)return;const u=mbUndo;mbUndo=null;mbBoxSt=null;e.target.closest('.mped')?.remove();
  for(const it of u.itens){const p=todosPedidos.find(x=>x.id===it.id);if(p)await salvar({...p,localGps:it.localGps})}
  toast(`Local da entrega ${u.n} voltou ao anterior`)});
function mbDeMerc(X,Y,z){const ws=512*2**z;return{lng:X/ws*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*Y/ws)))*180/Math.PI}}
document.addEventListener('wheel',e=>{const sv=e.target.closest('.rmapa svg.mreal');if(!sv||!mvLast||!mbx)return;e.preventDefault();
  const r=sv.getBoundingClientRect(),k=Math.max(MW/r.width,MH/r.height);
  const sx=(e.clientX-r.left-(r.width-MW/k)/2)*k,sy=(e.clientY-r.top-(r.height-MH/k)/2)*k;
  const d=mbDados(mvLast.ls,mvLast.nums),v=d.v,g=mbInvXY(v,sx,sy);
  const z=Math.max(5,Math.min(19,Math.round((v.z+(e.deltaY<0?0.5:-0.5))*4)/4));if(z===v.z)return;
  const c=mbDeMerc(mercX(g.lng,z)-(sx-MW/2),mercY(g.lat,z)-(sy-MH/2),z);
  mbOver={sig:d.sig,z,lng:+c.lng.toFixed(5),lat:+c.lat.toFixed(5)};mbRedesenhar()},{passive:false});
document.addEventListener('pointerup',mbSolta);document.addEventListener('pointercancel',e=>{if(mbArr&&e.pointerId===mbArr.id){const g=mbArr.sv.querySelector('.mpan');if(g)g.removeAttribute('transform');mbArr=null}});
document.addEventListener('click',e=>{if(Date.now()-mbArrastou<300&&e.target.closest('.rmapa svg')){e.stopPropagation();e.preventDefault()}},true);
function mapaReal(ls,nums){
  const {g,o,cam,rota,v}=mbDados(ls,nums);
  const kimg=v.z+'|'+v.lng.toFixed(5)+'|'+v.lat.toFixed(5);let img=mbImg[kimg],bg='';
  if(img){mbUltImg={u:img,v}}
  if(img)bg=`<image href="${img}" x="0" y="0" width="${MW}" height="${MH}"/>`;
  else if(mbUltImg){const c=mbXY(v,{lng:mbUltImg.v.lng,lat:mbUltImg.v.lat}),sc=2**(v.z-mbUltImg.v.z);bg=`<image href="${mbUltImg.u}" x="${c.x-MW*sc/2}" y="${c.y-MH*sc/2}" width="${MW*sc}" height="${MH*sc}" opacity=".75"/>`}
  if(!img&&!mbCarreg)mbImgAgendar();
  const P=p=>mbXY(v,p),op=P(o);
  const linha=(rota&&rota.geo?rota.geo:cam).map(P).map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
  const ocup=[];
  const pins=g.map(gr=>{if(!gr.pt)return '';let p=P(gr.pt);const p0=p;let k=0;while(ocup.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<22)&&k<12){k++;const a=k*2.1;p={x:p0.x+Math.cos(a)*24,y:p0.y+Math.sin(a)*24}}ocup.push(p);
    const cls=['mpin',rmSel===gr.num?'sel':'',gr.ps.every(x=>x.status==='entregue')?'ent':'',gr.ps.some(entParc)?'parc':''].join(' ');
    return `<g class="${cls}" data-mg="${gr.num}"><title>${esc(gr.num+'. '+gr.ps.map(x=>x.cliente).join(' / '))}</title><circle cx="${p.x}" cy="${p.y}" r="13" stroke-width="2"/><text x="${p.x}" y="${p.y+5}" font-size="14" text-anchor="middle">${gr.num}</text></g>`}).join('');
  const sem=g.filter(x=>!x.pt);
  const avisoSem=sem.length?`<div class="msg erro" style="margin:0 0 8px;font-size:13px">⚠ <b>${sem.length===1?'1 ponto de entrega não está indicado no mapa':sem.length+' pontos de entrega não estão indicados no mapa'}:</b> ${sem.map(x=>`<b>${x.num}</b> ${esc(x.ps[0].cliente||'')}`).join(' · ')}. Confira o endereço ou cole o GPS no pedido.</div>`:'';
  let km=rota&&rota.km!=null?rota.km:0;if(!(rota&&rota.km!=null))for(let i=1;i<cam.length;i++)km+=kmEntre(cam[i-1],cam[i]);
  const cab=rota&&rota.km!=null?`≈ ${km.toFixed(1).replace('.',',')} km · ${Math.round(rota.min)} min pelas ruas`:`≈ ${Math.round(km)} km em linha reta`;
  const carregando=mbCarreg?'<span class="num">carregando mapa…</span>':'';
  return `<aside class="rmapa"><div class="row"><b>Mapa da rota</b><span class="num">${cab}</span>${carregando}</div>${avisoSem}
    <div class="mwrap"><div class="mzoom"><button type="button" data-mz="1" title="Aproximar" aria-label="Aproximar">+</button><button type="button" data-mz="-1" title="Afastar" aria-label="Afastar">−</button><button type="button" data-mz="0" title="Ver a rota inteira" aria-label="Ver a rota inteira">⤢</button></div>
    <svg class="mreal" viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa da sequência de entregas"><g class="mpan">
      ${bg}
      <polyline class="mlin real" points="${linha}" stroke-width="${rota&&rota.geo?5:3}"${rota&&rota.geo?'':' stroke-dasharray="6 5"'}/>
      <g class="morig"><title>Saída da loja</title><rect x="${op.x-12}" y="${op.y-12}" width="24" height="24" rx="5"/><text x="${op.x}" y="${op.y+5}" font-size="14" text-anchor="middle">S</text></g>${pins}</g></svg></div>
    <p class="meta" style="margin:6px 0 0">S = saída da loja. Use + e − ou a rodinha do mouse para zoom e arraste para mover. ${document.body.dataset.v==='entregas'?'Toque num número para ver o pedido na lista.':'Clique num número para achá-lo na lista; clique 2 vezes para mudar a posição; segure e arraste a bolinha para corrigir o local da entrega.'} Mapa © Mapbox © OpenStreetMap.${sem.length?` <span class="warn">${sem.length} sem localização: ${esc(sem.map(x=>x.num).join(', '))} (confira o endereço)</span>`:''}${mbxErr?` <span class="warn">${esc(mbxErr)}</span>`:''}</p></aside>`;
}
/* ---------- mini mapa do pedido (lista inicial) ---------- */
var cmForm=null;
function cmGet(id){if(id==='ep:form')return cmForm;if(String(id).startsWith('ep:')){const e=padraoDe(id.slice(3));return e?epPseudo(e):null}return pedidos.find(x=>x.id===id)}
const epPseudo=e=>({id:'ep:'+e.cod,endereco:e.endereco||'',cidade:e.cidade||'',localGps:e.localGps||'',endManual:true});
var cmV={},cmImg={},cmUlt={},cmT={},cmFila=[],cmAtivos=0,cmObs=null,cmArr=null,cmSoltou=0;
const CMW=340,CMH=240;
function cmPonto(p){const c=gpsDoPonto(p);if(c){const[a,b]=c.split(',').map(Number);return{lat:a,lng:b,fonte:'gps'}}const q=mbQ(p),g=q&&mbGeo[q];return g?{...g,fonte:'end'}:null}
function cmVista(p,pt){const o=cmV[p.id];return o&&o.lat0===pt.lat&&o.lng0===pt.lng?o:{z:15,lng:pt.lng,lat:pt.lat}}
const cmK=v=>v.z+'|'+v.lng.toFixed(5)+'|'+v.lat.toFixed(5);
const cmXY=(v,p)=>({x:CMW/2+mercX(p.lng,v.z)-mercX(v.lng,v.z),y:CMH/2+mercY(p.lat,v.z)-mercY(v.lat,v.z)});
function cmHtml(p){
  try{
    const sem=t=>`<aside class="cmapa"><div class="cmload">${t}</div></aside>`;
    if(!mbx)return sem('Mapa disponível com o Mapbox conectado');
    if(!endEntrega(p)&&!coordsDe(p.localGps))return sem('Sem endereço de entrega');
    const pt=cmPonto(p),q=mbQ(p);
    if(!pt)return q&&mbGeo[q]===null?sem('Endereço não encontrado no mapa — confira o endereço ou cole o GPS'):`<aside class="cmapa" data-cm="${p.id}"><div class="cmload">carregando mapa…</div></aside>`;
    const v=cmVista(p,pt),img=cmImg[cmK(v)],c=cmXY(v,pt);
    let bg='';
    if(img){cmUlt[p.id]={u:img,v};bg=`<image href="${img}" x="0" y="0" width="${CMW}" height="${CMH}"/>`}
    else if(cmUlt[p.id]){const u=cmUlt[p.id],cc=cmXY(v,{lng:u.v.lng,lat:u.v.lat}),sc=2**(v.z-u.v.z);bg=`<rect width="100%" height="100%" fill="#eef2f7"/><image href="${u.u}" x="${cc.x-CMW*sc/2}" y="${cc.y-CMH*sc/2}" width="${CMW*sc}" height="${CMH*sc}" opacity=".8"/>`}
    else bg='<rect width="100%" height="100%" fill="#eef2f7"/>';
    return `<aside class="cmapa" data-cmid="${p.id}" ${img===undefined?`data-cm="${p.id}"`:''}><div class="mwrap">
      <div class="mzoom"><button type="button" data-cmz="1" data-id="${p.id}" aria-label="Aproximar">+</button><button type="button" data-cmz="-1" data-id="${p.id}" aria-label="Afastar">−</button><button type="button" data-cmz="0" data-id="${p.id}" aria-label="Centralizar no ponto" title="Centralizar no ponto">⌖</button></div>
      <svg class="cmsvg" viewBox="0 0 ${CMW} ${CMH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa do local de entrega"><g class="cmpan">
        ${bg}
        <g class="cmpin"><path d="M${c.x} ${c.y} c-3 -9 -13 -14 -13 -24 a13 13 0 1 1 26 0 c0 10 -10 15 -13 24z"/><circle cx="${c.x}" cy="${c.y-24}" r="5"/></g>
      </g></svg></div>
      <p class="meta" style="margin:4px 0 0">${pt.fonte==='gps'?(String(p.id).startsWith('ep:')?'Ponto pelo GPS':'Ponto pelo GPS do pedido'):'Ponto pelo endereço (aproximado)'}${img===null?' · <span class="warn">sem fundo de ruas</span>':''}</p></aside>`;
  }catch(e){return `<aside class="cmapa"><div class="cmload">Mapa indisponível</div></aside>`}
}
async function cmImagem(v){
  const k=cmK(v);if(k in cmImg)return cmImg[k];
  const r=await mbCall('static_map_image_tool',{center:{longitude:+v.lng.toFixed(6),latitude:+v.lat.toFixed(6)},zoom:v.z,size:{width:CMW,height:CMH},highDensity:true,style:'mapbox/streets-v12'});
  const {img}=mbTextos(r);let u=null;
  if(img.length){const s=img[0],i=s.indexOf('|');u=i>0&&i<40?`data:${s.slice(0,i)};base64,${s.slice(i+1)}`:`data:image/${s.startsWith('/9j/')?'jpeg':'png'};base64,${s}`;u=await mbTestaImg(u)}
  cmImg[k]=u;return u;
}
function cmRedesenhar(id){const p=cmGet(id);if(!p)return;document.querySelectorAll(`.cmapa[data-cmid="${CSS.escape(id)}"],.cmapa[data-cm="${CSS.escape(id)}"]`).forEach(el=>{const t=document.createElement('div');t.innerHTML=cmHtml(p);el.replaceWith(t.firstElementChild)})}
async function cmCarregar(id){
  const p=cmGet(id);if(!p||!mbx)return;
  try{
    let pt=cmPonto(p);
    if(!pt){const q=mbQ(p);if(q&&!(q in mbGeo)){const cc=CIDADE_XY[cidEnt(p)];await mbGeocode(q,cc?{lat:cc[0],lng:cc[1]}:null)}pt=cmPonto(p)}
    if(pt)await cmImagem(cmVista(p,pt));
  }catch(e){}
  cmRedesenhar(id);
}
function cmProx(){while(cmAtivos<2&&cmFila.length){const id=cmFila.shift();cmAtivos++;cmCarregar(id).finally(()=>{cmAtivos--;cmProx()})}}
function cmObservar(){
  if(!mbx)return;
  if(!cmObs)cmObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){cmObs.unobserve(e.target);const id=e.target.dataset.cm;if(id&&!cmFila.includes(id)){cmFila.push(id);cmProx()}}},{rootMargin:'300px'});
  document.querySelectorAll('#list .cmapa[data-cm],#eplist .cmapa[data-cm],#epPrev .cmapa[data-cm]').forEach(el=>cmObs.observe(el));
}
function cmMover(id,v){const p=cmGet(id);if(!p)return;const pt=cmPonto(p);if(!pt)return;
  cmV[id]={z:Math.max(10,Math.min(18,v.z)),lng:+v.lng.toFixed(5),lat:+v.lat.toFixed(5),lat0:pt.lat,lng0:pt.lng};cmRedesenhar(id);
  clearTimeout(cmT[id]);cmT[id]=setTimeout(()=>cmCarregar(id),350)}
function cmEscala(sv){const r=sv.getBoundingClientRect(),s=Math.max(r.width/CMW,r.height/CMH);return{r,s,ox:(r.width-CMW*s)/2,oy:(r.height-CMH*s)/2}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cmz]');if(!b)return;e.preventDefault();e.stopPropagation();const id=b.dataset.id,p=cmGet(id),pt=p&&cmPonto(p);if(!pt)return;
  const v=cmVista(p,pt),dz=+b.dataset.cmz;if(dz===0){delete cmV[id];cmRedesenhar(id);return cmCarregar(id)}cmMover(id,{...v,z:v.z+dz})},true);
document.addEventListener('wheel',e=>{const sv=e.target.closest('.cmapa svg.cmsvg');if(!sv)return;e.preventDefault();
  const id=sv.closest('.cmapa').dataset.cmid,p=cmGet(id),pt=p&&cmPonto(p);if(!pt)return;
  const v=cmVista(p,pt),z=Math.max(10,Math.min(18,v.z+(e.deltaY<0?1:-1)));if(z===v.z)return;
  const E=cmEscala(sv),sx=(e.clientX-E.r.left-E.ox)/E.s,sy=(e.clientY-E.r.top-E.oy)/E.s;
  const ws=512*2**v.z,g=mbDeMerc(mercX(v.lng,v.z)+sx-CMW/2,mercY(v.lat,v.z)+sy-CMH/2,v.z);
  const c=mbDeMerc(mercX(g.lng,z)-(sx-CMW/2),mercY(g.lat,z)-(sy-CMH/2),z);cmMover(id,{z,lng:c.lng,lat:c.lat})},{passive:false});
document.addEventListener('pointerdown',e=>{const sv=e.target.closest('.cmapa svg.cmsvg');if(!sv||e.button>0)return;cmArr={sv,x:e.clientX,y:e.clientY,id:e.pointerId,mov:false,s:cmEscala(sv).s}});
document.addEventListener('pointermove',e=>{if(!cmArr||e.pointerId!==cmArr.id)return;const dx=e.clientX-cmArr.x,dy=e.clientY-cmArr.y;if(!cmArr.mov&&Math.hypot(dx,dy)<5)return;
  if(!cmArr.mov){cmArr.mov=true;try{cmArr.sv.setPointerCapture(e.pointerId)}catch(_){}}e.preventDefault();cmArr.sv.querySelector('.cmpan')?.setAttribute('transform',`translate(${dx/cmArr.s} ${dy/cmArr.s})`)},{passive:false});
document.addEventListener('pointerup',e=>{if(!cmArr||e.pointerId!==cmArr.id)return;const a=cmArr;cmArr=null;if(!a.mov)return;cmSoltou=Date.now();
  const id=a.sv.closest('.cmapa').dataset.cmid,p=cmGet(id),pt=p&&cmPonto(p);if(!pt)return;const v=cmVista(p,pt);
  const c=mbDeMerc(mercX(v.lng,v.z)-(e.clientX-a.x)/a.s,mercY(v.lat,v.z)-(e.clientY-a.y)/a.s,v.z);cmMover(id,{z:v.z,lng:c.lng,lat:c.lat})});
document.addEventListener('pointercancel',e=>{if(cmArr&&e.pointerId===cmArr.id){cmArr.sv.querySelector('.cmpan')?.removeAttribute('transform');cmArr=null}});
let rmSel=null;
function mapaVivo(ls,nums,doAsync){
  if(!ls.length)return '';
  mvLast={ls,nums};
  if(mbx){if(!doAsync)mbAgendar();return mapaReal(ls,nums)}
  const g=[];ls.forEach((p,i)=>{let gr=g.find(x=>x.num===nums[i]);if(!gr){gr={num:nums[i],ps:[],pt:pontoDe(p)};g.push(gr)}gr.ps.push(p);if(!gr.pt)gr.pt=pontoDe(p)});
  const o=pontoOrigem(ls),cam=[o,...g.map(x=>x.pt).filter(Boolean)],pts=cam.map(proj);
  let x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
  const w=Math.max(x1-x0,4),h=Math.max(y1-y0,4),pad=Math.max(w,h)*0.1+1.5,v={x:x0-pad,y:y0-pad,w:w+2*pad,h:h+2*pad},u=Math.max(v.w,v.h)/100;
  let km=0;for(let i=1;i<cam.length;i++)km+=kmEntre(cam[i-1],cam[i]);
  const cid=Object.entries(CIDADE_XY).map(([n,c])=>{const p=proj({lat:c[0],lng:c[1]});if(p.x<v.x||p.x>v.x+v.w||p.y<v.y||p.y>v.y+v.h)return '';return `<g class="mcid"><circle cx="${p.x}" cy="${p.y}" r="${u*0.7}"/><text x="${p.x+u*1.2}" y="${p.y-u*1.2}" font-size="${u*2.6}">${esc(n)}</text></g>`}).join('');
  const op=proj(o);
  const ocup=[];const pins=g.map((gr,i)=>{if(!gr.pt)return '';const p0=proj(gr.pt);let p={x:p0.x,y:p0.y},k=0;while(ocup.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<u*5)&&k<12){k++;const a=k*2.1;p={x:p0.x+Math.cos(a)*u*5.4*Math.ceil(k/6),y:p0.y+Math.sin(a)*u*5.4*Math.ceil(k/6)}}ocup.push(p);const cls=['mpin',gr.pt.aprox?'aprox':'',rmSel===gr.num?'sel':'',gr.ps.every(x=>x.status==='entregue')?'ent':''].join(' ');
    return `<g class="${cls}" data-mg="${gr.num}"><title>${esc(gr.num+'. '+gr.ps.map(x=>x.cliente).join(' / '))}</title><circle cx="${p.x}" cy="${p.y}" r="${u*2.6}" stroke-width="${u*0.35}"/><text x="${p.x}" y="${p.y+u*1}" font-size="${u*2.9}" text-anchor="middle">${gr.num}</text></g>`}).join('');
  const sem=g.filter(x=>!x.pt).length,aprox=g.filter(x=>x.pt&&x.pt.aprox).length;
  return `<aside class="rmapa"><div class="row"><b>Mapa da rota</b><span class="num">≈ ${Math.round(km)} km em linha reta</span></div>
    <svg viewBox="${v.x} ${v.y} ${v.w} ${v.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa da sequência de entregas">
      <polyline class="mlin" points="${pts.map(p=>p.x+','+p.y).join(' ')}" stroke-width="${u*0.5}"/>${cid}
      <g class="morig"><title>Saída da loja</title><rect x="${op.x-u*2.2}" y="${op.y-u*2.2}" width="${u*4.4}" height="${u*4.4}" rx="${u*0.8}"/><text x="${op.x}" y="${op.y+u*1}" font-size="${u*2.6}" text-anchor="middle">S</text></g>${pins}</svg>
    <p class="meta" style="margin:6px 0 0">S = saída da loja. ${document.body.dataset.v==='entregas'?'Toque num número para ver o pedido na lista.':'Atualiza a cada mudança na ordem. Clique num número para achá-lo na lista; clique 2 vezes para mudar a posição; segure e arraste a bolinha para corrigir o local da entrega.'}${aprox?` <span class="warn">${aprox} sem GPS — posição aproximada (contorno tracejado)</span>`:''}${sem?` <span class="warn">${sem} sem localização</span>`:''}</p></aside>`;
}
function gruposDaRota(){
  const ls=paradasSel(),nums=numParadas(ls),g=[];
  ls.forEach((p,i)=>{let gr=g.find(x=>x.num===nums[i]);if(!gr){gr={num:nums[i],ids:[],ps:[],pt:pontoDe(p)};g.push(gr)}gr.ids.push(p.id);gr.ps.push(p);if(!gr.pt)gr.pt=pontoDe(p)});
  return{ls,g};
}
function abrirMapa(){
  const {ls,g}=gruposDaRota();
  mapa={g,ordem:g.map((_,i)=>i),nova:null,origem:pontoOrigem(ls),sel:null};
  mapaAjustar();$('#mapaD').showModal();renderMapa();
}
function proj(pt){const k=Math.cos(-25.3*Math.PI/180);return{x:pt.lng*k*1000,y:-pt.lat*1000}}
function mapaAjustar(){
  const pts=[mapa.origem,...mapa.g.map(x=>x.pt).filter(Boolean)].map(proj);
  let x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
  const w=Math.max(x1-x0,8),h=Math.max(y1-y0,8),pad=Math.max(w,h)*0.12+2;
  mapa.view={x:x0-pad,y:y0-pad,w:w+2*pad,h:h+2*pad};
}
function renderMapa(){
  if(!mapa)return;
  const {g,origem:o,view:v}=mapa,seq=mapa.nova||mapa.ordem,u=v.w/100;
  const svg=$('#mapaSvg');svg.setAttribute('viewBox',`${v.x} ${v.y} ${v.w} ${v.h}`);
  const cid=Object.entries(CIDADE_XY).map(([n,c])=>{const p=proj({lat:c[0],lng:c[1]});return `<g class="mcid"><circle cx="${p.x}" cy="${p.y}" r="${u*0.6}"/><text x="${p.x+u}" y="${p.y-u}" font-size="${u*2.1}">${esc(n)}</text></g>`}).join('');
  const caminho=[o,...seq.map(i=>g[i].pt).filter(Boolean)].map(proj);
  let km=0;{const ps=[o,...seq.map(i=>g[i].pt).filter(Boolean)];for(let i=1;i<ps.length;i++)km+=kmEntre(ps[i-1],ps[i])}
  const linha=mapa.nova&&mapa.nova.length<g.length?'':`<polyline class="mlin" points="${caminho.map(p=>p.x+','+p.y).join(' ')}" stroke-width="${u*0.45}"/>`;
  const op=proj(o);
  const pins=g.map((gr,i)=>{if(!gr.pt)return '';const p=proj(gr.pt),pos=mapa.nova?mapa.nova.indexOf(i):seq.indexOf(i),n=mapa.nova?(pos>=0?pos+1:''):gr.num;
    const cls=['mpin',gr.pt.aprox?'aprox':'',mapa.nova&&pos>=0?'feito':'',mapa.sel===i?'sel':'',gr.ps.every(x=>x.status==='entregue')?'ent':''].join(' ');
    return `<g class="${cls}" data-gi="${i}"><circle cx="${p.x}" cy="${p.y}" r="${u*2.4}" stroke-width="${u*0.35}"/><text x="${p.x}" y="${p.y+u*0.9}" font-size="${u*2.6}" text-anchor="middle">${n}</text></g>`}).join('');
  svg.innerHTML=`<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" class="mfundo"/>${cid}${linha}<g class="morig"><rect x="${op.x-u*2}" y="${op.y-u*2}" width="${u*4}" height="${u*4}" rx="${u*0.8}"/><text x="${op.x}" y="${op.y+u*0.9}" font-size="${u*2.4}" text-anchor="middle">S</text></g>${pins}`;
  const sem=g.filter(x=>!x.pt).length,aprox=g.filter(x=>x.pt&&x.pt.aprox).length;
  $('#mapaInfo').innerHTML=mapa.nova?`<b>Toque nas entregas na ordem desejada.</b> ${mapa.nova.length} de ${g.length} numeradas.`:
    `${g.length} parada(s) · ≈ ${Math.round(km)} km em linha reta${aprox?` · <span class="warn">${aprox} sem GPS (posição aproximada pela cidade)</span>`:''}${sem?` · <span class="warn">${sem} sem localização</span>`:''}`;
  $('#mapaNum').hidden=!!mapa.nova;$('#mapaSalvar').hidden=!mapa.nova;$('#mapaCancelar').hidden=!mapa.nova;$('#mapaDesf').hidden=!mapa.nova;
  $('#mapaLista').innerHTML=(mapa.nova?[...mapa.nova,...g.map((_,i)=>i).filter(i=>!mapa.nova.includes(i))]:seq).map((i,k)=>{const gr=g[i],n=mapa.nova?(k<mapa.nova.length?k+1:'–'):gr.num;
    return `<li class="${mapa.sel===i?'sel':''}" data-gi="${i}"><span class="mn ${gr.pt?.aprox?'aprox':''}">${n}</span><span><b>${esc(gr.ps.map(p=>p.cliente).join(' / '))}</b><small>${esc(endEntrega(gr.ps[0])||'')} · ${esc(gr.ps[0].cidade||'')}</small></span></li>`}).join('');
}
function mapaClique(i){
  if(!mapa)return;
  if(mapa.nova){if(!mapa.nova.includes(i))mapa.nova.push(i);mapa.sel=i;renderMapa();if(mapa.nova.length===mapa.g.length)toast('Todas numeradas — toque em Salvar ordem');return}
  mapa.sel=mapa.sel===i?null:i;renderMapa();
  const gr=mapa.g[i];if(mapa.sel!=null)toast(`${gr.num}. ${gr.ps.map(p=>p.cliente).join(' / ')}`);
}
async function mapaSalvar(){
  if(bloqueado())return;
  const {ls}=gruposDaRota(),fim=[...mapa.nova,...mapa.g.map((_,i)=>i).filter(i=>!mapa.nova.includes(i))];
  const pos={};fim.forEach((gi,k)=>mapa.g[gi].ids.forEach(id=>pos[id]=k));
  const vals=ls.map(p=>pos[p.id]??999);
  await gravarValores(ls,vals);
  const r=gruposDaRota();mapa.g=r.g;mapa.ordem=r.g.map((_,i)=>i);mapa.nova=null;mapa.sel=null;renderMapa();toast('Nova sequência salva');
}
$('#mapaSvg').addEventListener('click',e=>{if(mapa?.arrastou)return;const t=e.target.closest('[data-gi]');if(t)mapaClique(+t.dataset.gi)});
$('#mapaLista').onclick=e=>{const t=e.target.closest('[data-gi]');if(t)mapaClique(+t.dataset.gi)};
$('#mapaNum').onclick=()=>{mapa.nova=[];mapa.sel=null;renderMapa()};
$('#mapaDesf').onclick=()=>{mapa.nova.pop();renderMapa()};
$('#mapaCancelar').onclick=()=>{mapa.nova=null;renderMapa()};
$('#mapaSalvar').onclick=mapaSalvar;
$('#mapaFechar').onclick=()=>{$('#mapaD').close()};
$('#mapaD').addEventListener('close',()=>{mapa=null});
function mapaZoom(f,cx,cy){const v=mapa.view;cx=cx??v.x+v.w/2;cy=cy??v.y+v.h/2;mapa.view={x:cx-(cx-v.x)*f,y:cy-(cy-v.y)*f,w:v.w*f,h:v.h*f};renderMapa()}
$('#mapaMais').onclick=()=>mapaZoom(0.7);$('#mapaMenos').onclick=()=>mapaZoom(1/0.7);$('#mapaTudo').onclick=()=>{mapaAjustar();renderMapa()};
$('#mapaSvg').addEventListener('wheel',e=>{if(!mapa)return;e.preventDefault();const s=$('#mapaSvg'),r=s.getBoundingClientRect(),v=mapa.view,sc=Math.max(v.w/r.width,v.h/r.height);
  const cx=v.x+(e.clientX-r.left-(r.width-v.w/sc)/2)*sc,cy=v.y+(e.clientY-r.top-(r.height-v.h/sc)/2)*sc;mapaZoom(e.deltaY>0?1.15:0.87,cx,cy)},{passive:false});
{let pan=null;
 $('#mapaSvg').addEventListener('pointerdown',e=>{if(!mapa||e.target.closest('[data-gi]'))return;pan={x:e.clientX,y:e.clientY,v:{...mapa.view}};mapa.arrastou=false;try{$('#mapaSvg').setPointerCapture(e.pointerId)}catch(err){}});
 $('#mapaSvg').addEventListener('pointermove',e=>{if(!pan||!mapa)return;const r=$('#mapaSvg').getBoundingClientRect(),sc=Math.max(pan.v.w/r.width,pan.v.h/r.height),dx=(e.clientX-pan.x)*sc,dy=(e.clientY-pan.y)*sc;if(Math.abs(dx)+Math.abs(dy)>0.5)mapa.arrastou=true;mapa.view={...pan.v,x:pan.v.x-dx,y:pan.v.y-dy};renderMapa()});
 $('#mapaSvg').addEventListener('pointerup',()=>{pan=null;setTimeout(()=>{if(mapa)mapa.arrastou=false},30)});}
