/* BRad: procura versão nova ao abrir, ao voltar para o app e a cada 10 minutos.
   Se houver, recarrega sozinho (espera a pessoa terminar de digitar ou fechar uma janela). */
(function () {
  const atual = window.BRAD_VER || 'dev';
  if (atual === 'dev') return;
  let nova = '';
  const ocupado = () => document.querySelector('dialog[open]') || document.activeElement?.matches?.('input,textarea,select');
  const aplicar = () => {
    if (!nova || nova === atual) return;
    if (ocupado()) return setTimeout(aplicar, 5000);
    const u = new URL(location.href); u.searchParams.set('v', nova); location.replace(u.toString());
  };
  const verificar = async () => {
    try {
      const r = await fetch('versao.txt?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).trim();
      if (v && v !== atual) { nova = v; aplicar(); }
    } catch (e) {}
  };
  verificar();
  setInterval(verificar, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verificar(); });
})();
