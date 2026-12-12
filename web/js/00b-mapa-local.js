/* Mapa da região sem Mapbox: o fundo das ruas vem do arquivo mapa/regiao.pmtiles (OpenStreetMap, publicado junto com o app)
   e é desenhado com o MapLibre (gratuito). Fora da região, o app volta a usar o Mapbox. */
window.mapaLocal = (() => {
  const CAIXA = { o: -54.75, l: -53.70, s: -25.72, n: -24.72 };
  const dentro = (lng, lat) => lng >= CAIXA.o && lng <= CAIXA.l && lat >= CAIXA.s && lat <= CAIXA.n;
  // bibliotecas com versão fixa e conteúdo conferido (integrity): uma versão adulterada não roda
  const js = (u, h) => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = u; s.integrity = h; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + u)); document.head.appendChild(s); });
  let pronto = null;
  function carregar() {
    if (!pronto) pronto = (async () => {
      if (!window.maplibregl) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css'; l.integrity = 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK'; l.crossOrigin = 'anonymous'; document.head.appendChild(l);
        await js('https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js', 'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL');
      }
      if (!window.pmtiles) await js('https://cdn.jsdelivr.net/npm/pmtiles@4.5.0/dist/pmtiles.js', 'sha384-pbKNZbDshUsLnZMIVsn/t+j3xEY9PGfuX5Z22l5rcy/obXz3EwaMx1F5d9sRsJMn');
      if (!window.basemaps) await js('https://cdn.jsdelivr.net/npm/@protomaps/basemaps@5.7.2/dist/basemaps.js', 'sha384-fzuU7k7ZWwfZAe1+3h7plrSA6dNazJaM2NsKVwcrReJLK0gwVwyOSyPwROl9m1M0');
      const proto = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', proto.tile);
      const url = new URL('mapa/regiao.pmtiles', location.href).href;
      const h = await fetch(url, { method: 'HEAD' }).catch(() => null);
      if (!h || !h.ok) throw new Error('mapa da região não publicado');
      return {
        version: 8,
        glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
        sprite: 'https://protomaps.github.io/basemaps-assets/sprites/v4/light',
        sources: { protomaps: { type: 'vector', url: 'pmtiles://' + url, attribution: '© OpenStreetMap' } },
        layers: basemaps.layers('protomaps', basemaps.namedFlavor('light'), { lang: 'pt' }),
      };
    })().catch(e => { pronto = null; throw e; });
    return pronto;
  }
  // imagem parada (substitui a imagem estática do Mapbox): mesma posição, zoom e tamanho
  let mapa = null, caixa = null, fila = Promise.resolve();
  function imagem(lng, lat, zoom, w, h, hd) {
    const job = fila.then(async () => {
      const estilo = await carregar();
      const pr = hd ? 2 : 1;
      if (!mapa || mapa._pr !== pr) {
        if (mapa) { mapa.remove(); caixa.remove(); }
        caixa = document.createElement('div'); caixa.style.cssText = `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;pointer-events:none`;
        document.body.appendChild(caixa);
        mapa = new maplibregl.Map({ container: caixa, style: estilo, center: [lng, lat], zoom, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: pr, canvasContextAttributes: { preserveDrawingBuffer: true } });
        mapa._pr = pr;
        await new Promise(ok => mapa.once('load', ok));
      }
      if (caixa.offsetWidth !== w || caixa.offsetHeight !== h) { caixa.style.width = w + 'px'; caixa.style.height = h + 'px'; mapa.resize(); }
      mapa.jumpTo({ center: [lng, lat], zoom });
      await new Promise(ok => { const t = setTimeout(ok, 8000); mapa.once('idle', () => { clearTimeout(t); ok(); }); mapa.triggerRepaint(); });
      return await new Promise(ok => mapa.getCanvas().toBlob(ok, 'image/png'));
    });
    fila = job.catch(() => {});
    return job;
  }
  return { dentro, carregar, imagem };
})();
