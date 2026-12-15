/* Conexão com o banco de dados e início do app */
const toRows=snap=>{const d=snap?.docs||(Array.isArray(snap)?snap:[]);return d.map(x=>({...(typeof x.data==='function'?x.data():(x.data||x)),id:x.id}))}; // o id do documento sempre vence um 'id' guardado dentro dos dados
setView('login');
const timer=setTimeout(()=>{if(!usuOk){if(!db){usuOk=donoOk=true;liberarTudo()}else $('#lcarr').textContent='Demorando para carregar… verifique a internet e reabra o app.'}if(!col)$('#mode').textContent='Modo de teste: os dados não estão sendo salvos. Abra o app pelo link do claude.ai, logado, para usar de verdade.'},10000);
(async()=>{
  try{
    if(!window.claude?.use){usuOk=donoOk=true;return liberarTudo()}
    claude.use('sample').then(s=>{sample=s}).catch(()=>{});
    claude.use('mcp').then(m=>{if(!m)return;mbx=m;try{render()}catch(e){}if(mvLast&&rmapaAtual()){const t=document.createElement('div');t.innerHTML=mapaVivo(mvLast.ls,mvLast.nums);rmapaAtual().replaceWith(t.firstElementChild)}}).catch(()=>{});
    claude.use('assets').then(a=>{assets=a}).catch(()=>{});
    claude.use('downloads').then(d=>{downloads=d;refresh()}).catch(()=>{});
    claude.use('user').then(async u=>{try{dono=!!(await u?.isOwner())}catch(e){}try{const me=await u?.me();if(me?.name&&!eu.login)eu.nome=me.name}catch(e){}donoOk=true;decidir()}).catch(()=>{donoOk=true;decidir()});
    db=await claude.use('db');
    if(db&&window.sbAuth){try{await sbAuth.verificar()}catch(e){}}
    if(!db){clearTimeout(timer);usuOk=donoOk=true;liberarTudo();$('#mode').textContent='Modo de teste: entre na sua conta do claude.ai para usar o app de verdade.';return}
    db.collection('usuarios').onSnapshot(snap=>{usuarios=toRows(snap).filter(u=>u.login&&u.hash);usuOk=true;fillVend();decidir();if(document.body.dataset.v==='cadastro')renderCad()},()=>{usuOk=true;decidir()});
    db.collection('config').onSnapshot(snap=>{for(const d of toRows(snap)){
      if(d.id==='lojas'){const{id,...v}=d;lojasEnd=v}
      else if(d.id==='funcoes'){funcoes=Array.isArray(d.lista)?d.lista:[];if(document.body.dataset.v==='cadastro'&&!document.activeElement?.closest?.('#cadBody'))renderCad()}
      else if(CAD[d.id]){CAD[d.id].extra=Array.isArray(d.lista)?d.lista:[];CAD[d.id].rem=Array.isArray(d.removidos)?d.removidos:[]}}
      if(!$('#dlg').open)fillVend();
      if(!document.activeElement?.closest?.('#rbody,#f'))refresh()},()=>{});
    db.collection('avisos').onSnapshot(snap=>{avisos=toRows(snap);renderAvisos()},()=>{});
    db.collection('rotasdia').onSnapshot(snap=>{rotasInfo=Object.fromEntries(toRows(snap).map(x=>[x.id,x]));if(document.body.dataset.v==='rota'&&!document.activeElement?.closest?.('#rbody select,#rbody input'))renderRota()},()=>{});
    db.collection('endpadrao').onSnapshot(snap=>{endPadrao=toRows(snap);if(((rTab==='padrao'&&document.body.dataset.v==='rota')||(document.body.dataset.v==='cadastro'&&$('#cadPadrao')))&&!document.activeElement?.closest?.('#epF'))renderPadrao(true)},()=>{});
    db.collection('clientes').onSnapshot(snap=>{clientes=toRows(snap);sugerirClientes();if(rTab==='clientes'&&document.body.dataset.v==='rota')renderClientes()},()=>{});
    col=db.collection('pedidos');
    ouvirPedidos();
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')ouvirPedidos()});
    window.addEventListener('online',ouvirPedidos);window.addEventListener('focus',()=>{if(Date.now()-ultSnap>60000)ouvirPedidos()});
  }catch(e){clearTimeout(timer);col=null;if(!db){usuOk=donoOk=true;if(!liberado)liberarTudo()}else $('#lcarr').textContent='Não consegui carregar o app. Verifique a internet e reabra.';$('#mode').textContent='Modo de teste: os dados não estão sendo salvos.'}
})();
