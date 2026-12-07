/* Supabase de mentira para testar a ponte (js/00-supabase.js) sem internet.
   Imita só o que a ponte usa. As permissões de verdade (RLS) são testadas à parte, no Postgres. */
(() => {
  const S = window.__SB = { docs: new Map(), perfis: [], senhas: {}, arquivos: {}, chans: [], numero: 1000, sessao: null, ia: [] };
  const k = (c, i) => c + '\u0000' + i;
  const emit = (tabela, ev) => setTimeout(() => { for (const ch of S.chans) for (const h of ch.hs) if (h.f.table === tabela && (!h.f.filter || h.f.filter === 'col=eq.' + (ev.new?.col || ev.old?.col))) h.cb(ev) }, 5);
  function q(tabela) {
    const st = { tabela, filtros: [], faixa: null, op: 'select' };
    const run = async () => {
      if (st.op === 'select') {
        let rows = tabela === 'perfis' ? S.perfis.map(p => ({ ...p })) : [...S.docs.values()].map(r => ({ ...r }));
        if (tabela !== 'perfis' && !S.sessao) rows = []; if (tabela === 'perfis' && !S.sessao) rows = [];
        for (const [c, v] of st.filtros) rows = rows.filter(r => r[c] === v);
        if (st.faixa) rows = rows.slice(st.faixa[0], st.faixa[1] + 1);
        if (st.um) return { data: rows[0] || null, error: null };
        return { data: rows, error: null };
      }
      if (st.op === 'upsert') { for (const r of [].concat(st.val)) { S.docs.set(k(r.col, r.id), { col: r.col, id: r.id, data: JSON.parse(JSON.stringify(r.data)) }); emit('docs', { eventType: 'INSERT', new: S.docs.get(k(r.col, r.id)) }); } return { error: null }; }
      if (st.op === 'delete') { const c = st.filtros.find(f => f[0] === 'col')[1], i = st.filtros.find(f => f[0] === 'id')[1]; const old = S.docs.get(k(c, i)); S.docs.delete(k(c, i)); if (old) emit('docs', { eventType: 'DELETE', old: { col: c, id: i } }); return { error: null }; }
    };
    const api = {
      select() { return api; }, eq(c, v) { st.filtros.push([c, v]); return api; }, range(a, b) { st.faixa = [a, b]; return api; },
      maybeSingle() { st.um = true; return api; }, upsert(v) { st.op = 'upsert'; st.val = v; return api; }, delete() { st.op = 'delete'; return api; },
      then(ok, er) { return run().then(ok, er); },
    };
    return api;
  }
  const cli = {
    from: q,
    async rpc(nome, a) {
      if (nome === 'existem_usuarios') return { data: S.perfis.length > 0, error: null };
      if (nome === 'proximo_numero') return { data: ++S.numero, error: null };
      if (nome === 'doc_gravar') { S.docs.set(k(a.p_col, a.p_id), { col: a.p_col, id: a.p_id, data: JSON.parse(JSON.stringify(a.p_data)) }); emit('docs', { eventType: 'INSERT', new: S.docs.get(k(a.p_col, a.p_id)) }); return { error: null }; }
      if (nome === 'doc_mesclar') {
        const r = S.docs.get(k(a.p_col, a.p_id)); if (!r) return { error: { message: 'não encontrado' } };
        for (const [kk, v] of Object.entries(a.p_patch)) { if (v === null) delete r.data[kk]; else r.data[kk] = JSON.parse(JSON.stringify(v)); }
        emit('docs', { eventType: 'UPDATE', new: r }); return { error: null };
      }
      return { error: { message: 'rpc ' + nome } };
    },
    channel() { const ch = { hs: [], on(_t, f, cb) { ch.hs.push({ f, cb }); return ch; }, subscribe() { S.chans.push(ch); return ch; } }; return ch; },
    auth: {
      _cbs: [],
      async getSession() { return { data: { session: S.sessao } }; },
      async signInWithPassword({ email, password }) {
        const login = email.split('@')[0], p = S.perfis.find(x => x.login === login);
        if (!p || S.senhas[login] !== password) return { data: {}, error: { message: 'inválido' } };
        S.sessao = { access_token: 'tok-' + login, user: { id: p.id } }; for (const cb of cli.auth._cbs) cb('SIGNED_IN', S.sessao);
        return { data: { session: S.sessao }, error: null };
      },
      async signOut() { S.sessao = null; for (const cb of cli.auth._cbs) cb('SIGNED_OUT', null); },
      onAuthStateChange(cb) { cli.auth._cbs.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
    },
    functions: {
      async invoke(nome, { body }) {
        if (nome === 'usuarios') {
          if (body.acao === 'excluir') { S.perfis = S.perfis.filter(p => p.login !== body.login); emit('perfis', {}); return { data: { ok: true } }; }
          let p = S.perfis.find(x => x.login === body.login);
          const perms = S.perfis.length ? body.perms : ['master'];
          if (!p) { if (!body.senha) return { data: { erro: 'informe a senha' } }; p = { id: 'u-' + body.login, login: body.login, ativo: true }; S.perfis.push(p); }
          Object.assign(p, { nome: body.nome, perms, vendedor: body.vendedor, funcao: body.funcao });
          if (body.senha) S.senhas[body.login] = body.senha; emit('perfis', {}); return { data: { ok: true } };
        }
        if (nome === 'ia') { S.ia.push(body); return { data: { resultado: S.iaResposta || {} } }; }
        return { error: { message: 'função ' + nome } };
      },
    },
    storage: { from: () => ({ async upload(id, blob) { S.arquivos[id] = blob; return { error: null }; } }) },
  };
  window.supabase = { createClient: () => cli };
})();
