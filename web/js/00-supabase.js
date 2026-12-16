/* Ponte entre o app e o Supabase.
   O app foi feito para o banco do Claude (window.claude.use('db'|'assets'|'sample'|'mcp'|'downloads'|'user')).
   Este arquivo oferece as mesmas funções em cima do Supabase, para o resto do app quase não mudar.
   As liberações são conferidas no servidor (políticas RLS em supabase/migrations). */
(() => {
  const CFG = window.BRAD_CFG || {};
  if (!CFG.supabaseUrl || !window.supabase) { console.warn('BRad: Supabase não configurado'); return; }

  // "Manter conectado": com a caixa marcada a sessão fica no aparelho; sem ela, some ao fechar o app.
  const guarda = {
    getItem: k => localStorage.getItem(k) ?? sessionStorage.getItem(k),
    setItem: (k, v) => { const lembrar = localStorage.getItem('bf_lembrar') !== '0'; (lembrar ? localStorage : sessionStorage).setItem(k, v); (lembrar ? sessionStorage : localStorage).removeItem(k); },
    removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
  };
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.anonKey, { auth: { persistSession: true, storage: guarda, autoRefreshToken: true } });
  window.sb = sb;
  const DOMINIO = 'brad.local';
  let sessao = null;

  // ---------- fotos e vídeos: o service worker busca no Supabase com o login de quem está usando ----------
  const passaToken = () => { try { navigator.serviceWorker?.controller?.postMessage({ tipo: 'token', token: sessao?.access_token || '', url: CFG.supabaseUrl, key: CFG.anonKey }); } catch (e) {} };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // depois de um "recarregar forçado" (Ctrl+Shift+R) a página fica sem o service worker: pede para ele assumir
    navigator.serviceWorker.ready.then(reg => { if (!navigator.serviceWorker.controller) reg.active?.postMessage({ tipo: 'assumir' }); }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', passaToken);
    navigator.serviceWorker.addEventListener('message', e => { if (e.data?.tipo === 'pede-token') passaToken(); });
  }

  // ---------- banco: coleção + id + dados (tabela docs) ----------
  const subs = new Map(); // col -> {mapa, cbs:Set, canal, carregado}
  const comoSnap = rows => ({ docs: rows.map(r => ({ id: r.id, data: () => r.data })) });
  async function lerTudo(col) {
    if (col === 'usuarios') {
      const { data, error } = await sb.from('perfis').select('id,login,nome,perms,vendedor,funcao,ativo,atualizado');
      if (error) throw error;
      // o app espera 'hash' para considerar o usuário válido; o login de verdade é feito pelo Supabase
      return (data || []).filter(u => u.ativo).map(u => ({ id: u.login, data: { ...u, uid: u.id, hash: 'supabase' } }));
    }
    const out = []; let de = 0; const PAG = 1000;
    for (;;) {
      const { data, error } = await sb.from('docs').select('id,data').eq('col', col).range(de, de + PAG - 1);
      if (error) throw error;
      out.push(...data); if (data.length < PAG) break; de += PAG;
    }
    return out;
  }
  // depois de gravar, já atualiza a cópia local (não espera o aviso em tempo real, que pode atrasar ou se perder)
  function localJa(col, id, fn) { const s = subs.get(col); if (!s || col === 'usuarios') return; const at = s.mapa.get(id); s.mapa.set(id, { id, data: fn(at && at.data) }); avisar(s); cacheGravar(col, s); }
  function avisar(s) { clearTimeout(s.t); s.t = setTimeout(() => { const snap = comoSnap([...s.mapa.values()]); for (const cb of s.cbs) try { cb(snap); } catch (e) { console.error(e); } }, 40); }
  // ---------- cópia dos dados no aparelho: o app abre sem internet com os últimos dados (ex.: motorista na zona rural) ----------
  const GUARDAR = new Set(['pedidos', 'rotasdia', 'usuarios', 'config', 'clientes', 'endpadrao']);
  let idb = null;
  const abrirIdb = () => idb || (idb = new Promise((ok, erro) => { try { const r = indexedDB.open('brad-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('cols'); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); } catch (e) { erro(e); } }));
  const idbFaz = (modo, fn) => abrirIdb().then(db => new Promise((ok, erro) => { const t = db.transaction('cols', modo), r = fn(t.objectStore('cols')); t.oncomplete = () => ok(r && r.result); t.onerror = () => erro(t.error); }));
  const cacheLer = col => idbFaz('readonly', st => st.get(col)).catch(() => null);
  function cacheGravar(col, s) { if (!GUARDAR.has(col) || !sessao) return; clearTimeout(s.tc); s.tc = setTimeout(() => { const rows = [...s.mapa.values()]; idbFaz('readwrite', st => st.put(rows, col)).catch(() => {}); }, 3000); }
  const cacheLimpar = () => idbFaz('readwrite', st => st.clear()).catch(() => {});
  async function carregar(col) {
    const s = subs.get(col);
    try { const rows = await lerTudo(col); s.mapa = new Map(rows.map(r => [r.id, r])); s.carregado = true; s.doCache = false; avisar(s); cacheGravar(col, s); }
    catch (e) {
      // sem conexão na abertura: usa a última cópia guardada no aparelho
      if (!s.carregado && GUARDAR.has(col)) { const rows = await cacheLer(col); if (rows && rows.length) { s.mapa = new Map(rows.map(r => [r.id, r])); s.carregado = true; s.doCache = true; avisar(s); return; } }
      for (const er of s.errs) try { er(e); } catch (_) {}
    }
  }
  function assinar(col, cb, err) {
    let s = subs.get(col);
    if (!s) {
      s = { mapa: new Map(), cbs: new Set(), errs: new Set(), carregado: false };
      subs.set(col, s);
      const tabela = col === 'usuarios' ? 'perfis' : 'docs';
      s.canal = sb.channel('c-' + col).on('postgres_changes',
        { event: '*', schema: 'public', table: tabela, ...(tabela === 'docs' ? { filter: 'col=eq.' + col } : {}) },
        ev => {
          if (tabela === 'perfis') return carregar(col); // poucas linhas: relê tudo
          const r = ev.new && ev.new.id ? ev.new : null, velho = ev.old;
          if (ev.eventType === 'DELETE') s.mapa.delete(velho.id); else if (r) s.mapa.set(r.id, { id: r.id, data: r.data });
          avisar(s); cacheGravar(col, s);
        }).subscribe(st => {
          // se a conexão em tempo real caiu (celular em repouso, internet oscilando), relê tudo ao voltar
          if (st === 'SUBSCRIBED') { if (s.caiu) { s.caiu = false; carregar(col); } }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') s.caiu = true;
        });
      carregar(col);
    }
    s.cbs.add(cb); if (err) s.errs.add(err);
    if (s.carregado) avisar(s);
    return () => { s.cbs.delete(cb); if (err) s.errs.delete(err); };
  }
  const recarregarTudo = () => { for (const col of subs.keys()) carregar(col); };
  // ao voltar para o app depois de um tempo fora, relê os dados (eventos podem ter se perdido)
  let saiuEm = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saiuEm = Date.now();
    else if (saiuEm && Date.now() - saiuEm > 15000) recarregarTudo();
  });
  window.addEventListener('online', () => recarregarTudo());

  function docRef(col, id) {
    return {
      async get() { const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw error; return { exists: !!data, data: () => data?.data }; },
      async set(d) {
        if (col === 'usuarios') return usuarioSalvar(d);
        const { error } = await sb.rpc('doc_gravar', { p_col: col, p_id: id, p_data: d }); if (error) throw error;
        localJa(col, id, () => ({ ...d }));
      },
      async update(d) { const { error } = await sb.rpc('doc_mesclar', { p_col: col, p_id: id, p_patch: d }); if (error) throw error;
        localJa(col, id, atual => { const n = { ...(atual || {}) }; for (const [k, v] of Object.entries(d)) { if (v === null) delete n[k]; else n[k] = v; } return n; }); },
      async delete() {
        if (col === 'usuarios') { const u = subs.get('usuarios')?.mapa.get(id)?.data; return usuarioChamar({ acao: 'excluir', login: u?.login || id }); }
        const { error } = await sb.from('docs').delete().eq('col', col).eq('id', id); if (error) throw error;
      },
    };
  }
  const db = {
    collection: col => ({ onSnapshot: (cb, err) => assinar(col, cb, err), doc: id => docRef(col, id) }),
    doc: caminho => { const [col, ...r] = caminho.split('/'); return docRef(col, r.join('/')); },
  };

  // ---------- usuários (função "usuarios" no servidor; só master) ----------
  async function usuarioChamar(corpo) {
    const { data, error } = await sb.functions.invoke('usuarios', { body: corpo });
    if (error || data?.erro) { const msg = data?.erro || error?.message || 'erro'; toastSeguro(msg); throw new Error(msg); }
    carregar('usuarios'); return data;
  }
  function usuarioSalvar(u) { return usuarioChamar({ acao: 'salvar', login: u.login, nome: u.nome, perms: u.perms, vendedor: u.vendedor || '', funcao: u.funcao || null, senha: u._senha || '' }); }
  const toastSeguro = m => { try { toast(m); } catch (e) {} };

  // ---------- login ----------
  window.sbAuth = {
    temUsu: true,
    async registrarAcesso(disp, aparelho) { const { data: r, error } = await sb.rpc('registrar_acesso', { p_disp: disp, p_aparelho: aparelho }); if (error) throw error; return r; },
    async rotaParadas(rota, data) { const { data: r, error } = await sb.rpc('rota_paradas', { p_rota: rota, p_data: data }); if (error) throw error; return r || []; },
    uid: () => sessao?.user?.id || null,
    async verificar() { const { data } = await sb.rpc('existem_usuarios'); this.temUsu = !!data; return this.temUsu; },
    async entrar(login, senha, lembrar = true) {
      localStorage.setItem('bf_lembrar', lembrar ? '1' : '0');
      const { data, error } = await sb.auth.signInWithPassword({ email: `${login}@${DOMINIO}`, password: senha });
      if (error) return false; sessao = data.session; passaToken(); recarregarTudo(); return true;
    },
    async sair() { cacheLimpar(); try { await sb.auth.signOut(); } catch (e) {} sessao = null; passaToken(); },
    async proximoNumero() { const { data, error } = await sb.rpc('proximo_numero'); if (error) throw error; return +data; },
    perfilPronto(login, ms = 8000) { // espera o perfil chegar na lista de usuários depois do login
      return new Promise(res => { const t0 = Date.now(); const ver = () => { const u = (typeof usuarios !== 'undefined' ? usuarios : []).find(x => x.login === login); if (u || Date.now() - t0 > ms) return res(u || null); setTimeout(ver, 120); }; ver(); });
    },
  };
  sb.auth.onAuthStateChange((ev, s) => { const antes = sessao?.user?.id; sessao = s; passaToken(); if ((s?.user?.id || null) !== (antes || null)) recarregarTudo(); });

  // ---------- fotos/vídeos ----------
  const assets = {
    async upload(blob) {
      const ext = (blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
      const id = crypto.getRandomValues(new Uint8Array(16)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '') + '.' + ext;
      const { error } = await sb.storage.from('midias').upload(id, blob, { contentType: blob.type || 'application/octet-stream', upsert: false });
      if (error) throw error; return { id };
    },
  };

  // ---------- IA (leitura das fotos): função "ia" no servidor ----------
  const b64 = blob => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = falha; r.readAsDataURL(blob); });
  const sample = {
    async json(prompt, opt = {}) {
      const imagens = await Promise.all((opt.images || []).map(async b => ({ data: await b64(b), tipo: b.type || 'image/jpeg' })));
      const { data, error } = await sb.functions.invoke('ia', { body: { prompt, imagens, modelTier: opt.modelTier || 'default' } });
      if (error || data?.erro) throw new Error(data?.erro || error?.message || 'IA indisponível');
      return data.resultado;
    },
    limits: async () => null,
  };

  // ---------- mapas: Mapbox direto (token público pk.) no lugar do conector do Claude ----------
  // o token do Mapbox fica no banco (config/mapbox), não no código publicado: só quem está logado o recebe
  const MB = 'https://api.mapbox.com';
  let mbToken = /^pk\./.test(CFG.mapboxToken || '') ? CFG.mapboxToken : '';
  async function tokenMapbox() {
    if (mbToken) return mbToken;
    const { data } = await sb.from('docs').select('data').eq('col', 'config').eq('id', 'mapbox').maybeSingle();
    mbToken = data?.data?.token || ''; if (!mbToken) throw new Error('Mapa sem token configurado'); return mbToken;
  }
  if (window.sbAuth) window.sbAuth.tokenMapbox = tokenMapbox;
  const tk = () => 'access_token=' + encodeURIComponent(mbToken);
  // busca de endereço gratuita (Nominatim/OpenStreetMap): no máximo 1 por segundo, como pede o serviço
  let nomFila = Promise.resolve();
  function nominatim(inp) {
    const job = nomFila.then(async () => {
      const p = new URLSearchParams({ q: inp.q, format: 'jsonv2', countrycodes: 'br', limit: '1', 'accept-language': 'pt' });
      if (inp.proximity) { const { longitude: x, latitude: y } = inp.proximity; p.set('viewbox', `${x - 0.6},${y + 0.6},${x + 0.6},${y - 0.6}`); }
      const r = await fetch('https://nominatim.openstreetmap.org/search?' + p); if (!r.ok) throw new Error('Nominatim ' + r.status);
      const l = await r.json();
      await new Promise(ok => setTimeout(ok, 1100));
      return { features: l.map(x => ({ geometry: { type: 'Point', coordinates: [+x.lon, +x.lat] }, properties: { name: x.display_name } })) };
    });
    nomFila = job.catch(() => {});
    return job;
  }
  async function mbJson(url) { const r = await fetch(url); if (!r.ok) throw new Error('Mapbox ' + r.status); return r.json(); }
  const mcp = {
    async callTool(_servidor, tool, inp) {
      await tokenMapbox();
      if (tool === 'search_and_geocode_tool') {
        const p = new URLSearchParams({ q: inp.q, country: (inp.country || ['BR']).join(',').toLowerCase(), language: inp.language || 'pt', limit: '5' });
        if (inp.proximity) p.set('proximity', inp.proximity.longitude + ',' + inp.proximity.latitude);
        try { return { structuredContent: await mbJson(`${MB}/search/geocode/v6/forward?${p}&${tk()}`), content: [] }; }
        catch (e) { return { structuredContent: await nominatim(inp), content: [] }; } // sem Mapbox: busca gratuita do OpenStreetMap
      }
      if (tool === 'directions_tool') {
        const c = inp.coordinates.map(x => x.longitude + ',' + x.latitude).join(';');
        // trajeto pelas ruas pelo serviço gratuito OSRM (OpenStreetMap); se falhar, tenta o Mapbox
        try { const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${c}?overview=full&geometries=geojson`); if (!r.ok) throw new Error('OSRM ' + r.status);
          const j = await r.json(); if (j.code !== 'Ok' || !j.routes?.length) throw new Error('OSRM ' + j.code); return { structuredContent: j, content: [] }; }
        catch (e) { console.warn('rota OSRM', e); }
        return { structuredContent: await mbJson(`${MB}/directions/v5/mapbox/driving/${c}?geometries=geojson&overview=full&${tk()}`), content: [] };
      }
      if (tool === 'static_map_image_tool') {
        const { center: ce, zoom, size, highDensity } = inp;
        // dentro da região: desenha com o mapa próprio (OpenStreetMap), sem gastar a cota do Mapbox
        if (window.mapaLocal && mapaLocal.dentro(ce.longitude, ce.latitude)) {
          try { const b = await mapaLocal.imagem(ce.longitude, ce.latitude, zoom, size.width, size.height, highDensity);
            if (b) return { content: [{ type: 'image', data: await b64(b), mimeType: 'image/png' }] }; } catch (e) { console.warn('mapa local', e); }
        }
        const base = `${MB}/styles/v1/mapbox/streets-v12/static/${ce.longitude},${ce.latitude},${zoom}/${size.width}x${size.height}${highDensity ? '@2x' : ''}?attribution=false&logo=false`;
        // guarda as imagens no aparelho: o mesmo mapa não é baixado de novo do Mapbox (economiza a cota gratuita)
        let cache = null; try { cache = await caches.open('brad-mapas-v1'); } catch (e) {}
        let r = cache && await cache.match(base).catch(() => null);
        if (!r) {
          r = await fetch(base + '&' + tk());
          if (!r.ok) { console.warn('Mapbox imagem', r.status, await r.text().catch(() => '')); throw new Error('Mapbox ' + r.status); }
          if (cache) try { await cache.put(base, r.clone()); } catch (e) {}
        }
        const blob = await r.blob();
        return { content: [{ type: 'image', data: await b64(blob), mimeType: blob.type || 'image/png' }] };
      }
      throw new Error('ferramenta de mapa desconhecida: ' + tool);
    },
  };

  // ---------- planilhas ----------
  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: filename }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
  };

  const user = { isOwner: async () => false, me: async () => ({ name: '' }) };
  const caps = { db, assets, sample, mcp, downloads, user };
  window.claude = { use: async nome => {
    if (nome === 'db') { try { const { data } = await sb.auth.getSession(); sessao = data.session; passaToken(); } catch (e) {}
      // sem internet o login guardado não consegue ser renovado: usa quem estava conectado só para abrir a cópia local
      if (!sessao && !navigator.onLine) { try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) { const j = JSON.parse(localStorage.getItem(k)); if (j?.user?.id) sessao = { user: j.user, access_token: j.access_token, offline: true }; } } catch (e) {} } }
    return caps[nome] ?? null;
  } };
})();
