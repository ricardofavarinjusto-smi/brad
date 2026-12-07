/* Migração para o BRad (Supabase).
   No app do Claude: "Exportar" baixa os dados e as fotos/vídeos em arquivos.
   No BRad: "Importar" lê esses arquivos e grava tudo no banco novo (só usuário master). */
const MIG_COLS = ['pedidos', 'config', 'rotasdia', 'endpadrao', 'clientes', 'avisos', 'processos'];
const MIG_LOTE = 20 * 1048576; // ~20 MB de mídia por arquivo
let migLog = [];
const migMsg = t => { migLog.push(t); const el = $('#migLog'); if (el) { el.textContent = migLog.join('\n'); el.scrollTop = el.scrollHeight; } };
const migUmaVez = col => new Promise((ok, falha) => { let u = null; u = db.collection(col).onSnapshot(s => { ok(toRows(s)); setTimeout(() => { try { u && u(); } catch (e) {} }, 0); }, falha); });
const migB64 = blob => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = falha; r.readAsDataURL(blob); });
function migIdsMidia(dados) {
  const ids = new Set();
  for (const p of dados.pedidos || []) { if (p.fotoId) ids.add(p.fotoId); for (const m of p.midias || []) if (m?.id) ids.add(m.id); }
  for (const r of dados.rotasdia || []) for (const m of r.midias || []) if (m?.id) ids.add(m.id);
  return [...ids].filter(id => !String(id).startsWith('blob:'));
}

function blocoMigracao() {
  if (eu.perms) return '<section class="box"><h2>Migração</h2><p class="meta">Só o usuário master faz a migração.</p></section>';
  const novo = !!window.sbAuth;
  return `<section class="box" id="cad-migracao"><h2>${novo ? 'Importar do app antigo' : 'Exportar para o BRad'}</h2>
    ${novo
      ? `<p class="meta" style="margin:0">Escolha <b>todos</b> os arquivos baixados no app antigo (brad-dados.json e brad-midias-*.json). Os pedidos, rotas, cadastros, histórico e fotos/vídeos são gravados aqui. Os usuários são criados com uma senha provisória, mostrada no fim.</p>
         <input type="file" id="migArq" accept=".json,application/json" multiple>
         <button class="btn pri" id="migImp">Importar</button>`
      : `<p class="meta" style="margin:0">Baixa todos os dados do app (pedidos, rotas, cadastros, Processos e usuários sem as senhas) e as fotos/vídeos dos pedidos, em arquivos para importar no BRad. Faça isso no dia da virada, depois de travar o app.</p>
         <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" id="migExp">Exportar tudo</button><button class="btn" id="migFotos">Exportar fotos/vídeos (próxima parte)</button></div>
         <p class="meta" style="margin:0">Se der "too many save prompts", use <b>Exportar fotos/vídeos</b>: cada clique baixa uma parte. Clique de novo até aparecer "todas as partes baixadas".</p>`}
    <pre id="migLog" style="max-height:320px;overflow:auto;background:var(--bg);border-radius:10px;padding:10px;white-space:pre-wrap;margin:0">${esc(migLog.join('\n'))}</pre>
  </section>`;
}

async function migExportar() {
  migLog = []; migMsg('Lendo os dados…');
  const dados = { versao: 1, exportado: new Date().toISOString() };
  for (const c of MIG_COLS) { dados[c] = await migUmaVez(c); migMsg(`${c}: ${dados[c].length}`); }
  dados.usuarios = usuarios.map(({ hash, ...u }) => u);
  migMsg(`usuarios: ${dados.usuarios.length} (sem senhas)`);
  const ids = migIdsMidia(dados);
  dados.midias = ids;
  await downloads.save({ filename: 'brad-dados.json', data: JSON.stringify(dados) });
  migMsg(`brad-dados.json baixado. Fotos/vídeos: ${ids.length}`);
  let lote = [], tam = 0, n = 0, falhas = 0;
  const fecha = async () => { if (!lote.length) return; n++; await downloads.save({ filename: `brad-midias-${String(n).padStart(2, '0')}.json`, data: JSON.stringify(lote) }); migMsg(`brad-midias-${n} baixado (${lote.length} arquivos)`); lote = []; tam = 0; };
  for (let i = 0; i < ids.length; i++) {
    try { const b = await (await fetch(imgOf(ids[i]))).blob(); lote.push({ id: ids[i], tipo: b.type, b64: await migB64(b) }); tam += b.size; }
    catch (e) { falhas++; migMsg(`falhou: ${ids[i]}`); }
    if (tam >= MIG_LOTE) await fecha();
    if (i % 25 === 0) migMsg(`mídias ${i + 1}/${ids.length}…`);
  }
  await fecha();
  migMsg(`Pronto. ${ids.length - falhas} mídias em ${n} arquivo(s)${falhas ? `, ${falhas} falharam` : ''}.`);
}

async function migImportar() {
  const arqs = [...($('#migArq')?.files || [])]; if (!arqs.length) return toast('Escolha os arquivos');
  migLog = []; const ler = f => f.text().then(JSON.parse);
  const dadosF = arqs.find(f => /dados/.test(f.name));
  const d = dadosF ? await ler(dadosF) : {}; if (!dadosF) migMsg('Sem brad-dados.json: importando só fotos/vídeos.');
  for (const c of dadosF ? MIG_COLS : []) {
    const rows = d[c] || []; let ok = 0;
    for (let i = 0; i < rows.length; i += 400) {
      const lote = rows.slice(i, i + 400).map(({ id, ...data }) => ({ col: c, id, data }));
      const { error } = await sb.from('docs').upsert(lote); if (error) { migMsg(`ERRO em ${c}: ${error.message}`); break; } ok += lote.length;
    }
    migMsg(`${c}: ${ok} de ${rows.length}`);
  }
  // usuários: senha provisória (as antigas não podem ser recuperadas)
  const novas = [];
  for (const u of d.usuarios || []) {
    if (usuarios.some(x => x.login === u.login)) { migMsg(`usuário ${u.login}: já existe`); continue; }
    const senha = 'brad' + Math.floor(100000 + Math.random() * 900000);
    try { await db.collection('usuarios').doc(u.login).set({ ...u, _senha: senha }); novas.push(`${u.nome} (${u.login}): ${senha}`); }
    catch (e) { migMsg(`usuário ${u.login}: ${e.message}`); }
  }
  // fotos e vídeos com o mesmo id, para os pedidos continuarem apontando para elas
  let enviados = 0, falhas = 0;
  for (const f of arqs.filter(f => /midias/.test(f.name))) {
    for (const m of await ler(f)) {
      const bin = Uint8Array.from(atob(m.b64), c => c.charCodeAt(0));
      const { error } = await sb.storage.from('midias').upload(m.id, new Blob([bin], { type: m.tipo }), { contentType: m.tipo || 'application/octet-stream', upsert: true });
      if (error) { falhas++; migMsg(`mídia ${m.id}: ${error.message}`); } else enviados++;
    }
    migMsg(`${f.name}: ok`);
  }
  migMsg(`Mídias: ${enviados} enviadas${d.midias ? ` de ${d.midias.length}` : ''}${falhas ? `, ${falhas} falharam` : ''}.`);
  if (novas.length) migMsg('\nSENHAS PROVISÓRIAS (passe a cada pessoa; ela pode trocar depois):\n' + novas.join('\n'));
  migMsg('\nImportação concluída.');
}

let migParte = 0, migIds = null;
async function migFotosParte() {
  if (!migIds) { migLog = []; migMsg('Lendo a lista de fotos/vídeos…'); const d = { pedidos: await migUmaVez('pedidos'), rotasdia: await migUmaVez('rotasdia') }; migIds = migIdsMidia(d); migParte = 0; migMsg(`${migIds.length} fotos/vídeos no total.`); }
  let i = migParte, lote = [], tam = 0;
  while (i < migIds.length && tam < 40 * 1048576) {
    try { const b = await (await fetch(imgOf(migIds[i]))).blob(); lote.push({ id: migIds[i], tipo: b.type, b64: await migB64(b) }); tam += b.size; } catch (e) { migMsg(`falhou: ${migIds[i]}`); }
    i++; if (i % 25 === 0) migMsg(`lendo ${i}/${migIds.length}…`);
  }
  if (!lote.length) return migMsg('Todas as partes já foram baixadas.');
  const nome = `brad-midias-p${String(migParte).padStart(4, '0')}.json`;
  await downloads.save({ filename: nome, data: JSON.stringify(lote) });
  migParte = i;
  migMsg(`${nome} baixado (${lote.length} arquivos). ${i < migIds.length ? `Faltam ${migIds.length - i}: clique de novo em "Exportar fotos/vídeos".` : 'Todas as partes baixadas.'}`);
}
document.addEventListener('click', async e => {
  const t = e.target.closest('#migExp,#migImp,#migFotos'); if (!t) return;
  t.disabled = true;
  try { await (t.id === 'migExp' ? migExportar() : t.id === 'migFotos' ? migFotosParte() : migImportar()); } catch (err) { migMsg('ERRO: ' + (err?.message || err)); } finally { t.disabled = false; }
});
