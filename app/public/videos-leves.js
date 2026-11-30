// Vídeos leves da página inicial: só carregam quando se aproximam da tela; com movimento reduzido ficam no quadro de capa.
(() => {
  const base = new URL('videos/', document.currentScript.src).href;
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  const vistos = new IntersectionObserver(entradas => entradas.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) preparar(v); else if (v.dataset.pronto) v.pause();
  }), {rootMargin: '200px'});
  function preparar(v) {
    if (!v.dataset.pronto) {
      v.dataset.pronto = '1';
      v.poster = `${base}pu-${v.dataset.video}-poster.webp`;
      if (!reduzido.matches) v.src = `${base}pu-${v.dataset.video}.mp4`;
    }
    if (!reduzido.matches && !v.dataset.pausadoPorMim) v.play().catch(() => {});
  }
  function achar(raiz) { raiz.querySelectorAll?.('video[data-video]:not([data-observado])').forEach(v => { v.dataset.observado = '1'; vistos.observe(v); }); }
  // A página de entrada é refeita a partir do molde, então os vídeos novos também entram na observação.
  achar(document);
  new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1) achar(n); }))).observe(document.documentElement, {childList: true, subtree: true});
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.video-pausa'); if (!b) return;
    const v = b.closest('.video-leve').querySelector('video');
    if (reduzido.matches && !v.src) { v.src = `${base}pu-${v.dataset.video}.mp4`; }
    const parar = !v.paused && !v.ended && v.src;
    if (parar) { v.pause(); v.dataset.pausadoPorMim = '1'; } else { delete v.dataset.pausadoPorMim; v.play().catch(() => {}); }
    b.setAttribute('aria-pressed', String(Boolean(parar))); b.setAttribute('aria-label', parar ? 'Reproduzir a animação' : 'Pausar a animação');
  });
  // Se o arquivo não chegar (servidor sem os vídeos), o cartão some em vez de ficar como uma caixa vazia.
  document.addEventListener('error', e => { if (e.target.matches?.('video[data-video]')) e.target.closest('li').hidden = true; }, true);
  reduzido.addEventListener?.('change', () => document.querySelectorAll('video[data-video]').forEach(v => { if (reduzido.matches) v.pause(); }));
})();
