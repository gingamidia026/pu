'use strict';
/* Proteção contra enquadramento nas páginas de leitura (achado N5 da revisão de 14/11/2026, extensão de 22/11/2026).
   O GitHub Pages não manda X-Frame-Options nem frame-ancestors e a política em <meta> não aceita frame-ancestors.
   Dentro de quadro de outra origem a página some e tenta abrir na janela inteira; quadro da mesma origem
   (moldura de conferência em 390 px) continua visível. Mesma regra do início de app/public/app.js.
   Dominique-Oliveira-Claude🤖🧡. */
(() => {
  if (window.top === window.self) return;
  let mesmaOrigem = false;
  try { mesmaOrigem = window.top.location.origin === window.location.origin; } catch { /* outra origem: o navegador recusa a leitura */ }
  if (mesmaOrigem) return;
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch { /* quadro com sandbox: segue escondido */ }
})();
