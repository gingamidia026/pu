/*
 * Coleta de dados do site da Ginga Mídia e dos clientes: anônima e sem cookies.
 *
 * Instalação (uma tag, no fim do <body>; o valor de data-cliente é o nome do cliente combinado com a Ginga):
 *   <script src="/coleta-ginga.js" data-cliente="ginga" data-caixa="https://CAIXA.workers.dev/coleta" defer></script>
 *
 * O que avisa à caixa de correio (rota /coleta), por fetch com keepalive, sem cookies e sem o endereço da página (sendBeacon só se o
 * navegador não tiver fetch):
 *   pagina  ao abrir uma página: caminho (sem endereço de busca), se veio de fora (entrada), site de origem (só o domínio),
 *           utm_source, utm_medium e utm_campaign, se havia gclid e se havia fbclid (só sim ou não; o código nunca sai),
 *           tipo de tela (m, t, d)
 *   wa      clique em link ou botão do WhatsApp
 *   tel     clique em link de telefone (tel:)
 *   form    envio de formulário (nunca o conteúdo dos campos)
 *   saida   ao sair da aba: segundos com a aba aberta e a maior rolagem (0 a 100 por cento)
 *
 * Privacidade (LGPD): não grava cookie, não usa localStorage nem sessionStorage, não lê nem envia IP, nome, e-mail, telefone,
 * endereço de busca, gclid ou fbclid. O código da visita é aleatório, nasce a cada página aberta e não liga uma página à outra.
 * Respeita "Não rastrear" (Do Not Track) e o Global Privacy Control: com qualquer um ligado, não avisa nada.
 * Sem bibliotecas externas. Se algo falhar, o site continua normal.
 *
 * Elemento fora do padrão (botão que abre o WhatsApp por código): data-coleta="wa", "tel" ou "form" no próprio elemento.
 * Plataforma com endereço que carrega código ou convite (portal, PU): data-caminhos="/,/entrar,/blog" manda só as páginas que
 * começam por um desses caminhos; as outras viram "/outros". Em qualquer site, segmento do caminho com @, 6 dígitos seguidos ou
 * parecido com token vira ":id", e utm_* ou domínio com @ ou 6 dígitos seguidos é descartado.
 */
(function () {
  "use strict";
  try {
    if (window.__gmColeta) return;
    window.__gmColeta = true;

    var nav = window.navigator || {};
    if (nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.msDoNotTrack === "1" || nav.globalPrivacyControl === true) return;
    if (nav.webdriver === true) return; // navegador automatizado (teste, robô) não entra nos números

    var tag = document.currentScript || document.querySelector("script[data-cliente][src*='coleta-ginga']");
    if (!tag) return;
    var CLIENTE = String(tag.getAttribute("data-cliente") || "").toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(CLIENTE)) return;
    // Endereço da rota /coleta da caixa: data-caixa, ou (script servido pela própria caixa) a origem do src.
    var ENDERECO = String(tag.getAttribute("data-caixa") || "");
    if (!ENDERECO) {
      try { ENDERECO = new URL("/coleta", tag.src).href; } catch (e) { ENDERECO = ""; }
    }
    // Enquanto o endereço não for https (por exemplo, [DEFINIR]), nada é avisado.
    if (!/^https:\/\/[a-z0-9.-]+(:\d{1,5})?\/coleta$/.test(ENDERECO)) return;

    var CAMINHO_OK = /^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/]{0,199}$/;
    var PESSOAL = /@|%40|\d{6,}/i;
    var PERMITIDOS = String(tag.getAttribute("data-caminhos") || "").split(",").map(function (x) { return x.trim(); }).filter(function (x) { return x.charAt(0) === "/"; });
    var servidoresWhatsapp = { "wa.me": 1, "api.whatsapp.com": 1, "web.whatsapp.com": 1, "chat.whatsapp.com": 1 };

    function aleatorio(n) {
      var a = "", i;
      try {
        var v = new Uint8Array(n);
        window.crypto.getRandomValues(v);
        for (i = 0; i < n; i++) a += (v[i] % 16).toString(16);
      } catch (e) {
        for (i = 0; i < n; i++) a += Math.floor(Math.random() * 16).toString(16);
      }
      return a;
    }
    var VISITA = aleatorio(20);
    var contadores = {};

    function enviar(evento, campos) {
      try {
        var corpo = { v: 1, c: CLIENTE, e: evento, i: VISITA, p: caminho() };
        contadores[evento] = (contadores[evento] || 0) + 1;
        if (contadores[evento] > 1) corpo.q = Math.min(contadores[evento] - 1, 99);
        for (var k in campos) if (Object.prototype.hasOwnProperty.call(campos, k) && campos[k] !== "" && campos[k] != null) corpo[k] = campos[k];
        var texto = JSON.stringify(corpo);
        if (texto.length > 900) return;
        // fetch com keepalive sobrevive à saída da página como o sendBeacon, mas deixa tirar cookies (credentials omit) e o endereço
        // da página (referrerPolicy no-referrer). O corpo é texto simples: não precisa de pré-verificação do navegador.
        if (window.fetch) {
          window.fetch(ENDERECO, { method: "POST", body: texto, keepalive: true, credentials: "omit", referrerPolicy: "no-referrer", mode: "cors", cache: "no-store" }).catch(function () {});
        } else if (nav.sendBeacon) {
          nav.sendBeacon(ENDERECO, texto);
        }
      } catch (e) { /* o site segue */ }
    }

    function caminho() {
      var p = (window.location && window.location.pathname) || "/";
      if (p.length > 200) p = p.slice(0, 200);
      if (!CAMINHO_OK.test(p)) return "/";
      if (PERMITIDOS.length) {
        var dentro = false;
        for (var i = 0; i < PERMITIDOS.length; i++) {
          var base = PERMITIDOS[i];
          var raiz = base.charAt(base.length - 1) === "/" ? base : base + "/";
          if (p === base || (base !== "/" && p.indexOf(raiz) === 0)) { dentro = true; break; }
        }
        if (!dentro) return "/outros";
      }
      var partes = p.split("/");
      for (var j = 0; j < partes.length; j++) {
        var seg = partes[j];
        if (PESSOAL.test(seg) || (seg.length >= 24 && /[a-z]/i.test(seg) && /\d/.test(seg))) partes[j] = ":id";
      }
      return partes.join("/");
    }
    function etiqueta(v) {
      var bruto = String(v || "");
      if (PESSOAL.test(bruto)) return ""; // e-mail, telefone ou código no meio: o campo não sai
      return bruto.toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    }
    function dominioDe(url) {
      try {
        var h = new URL(url).hostname.toLowerCase();
        return /^[a-z0-9]([a-z0-9.-]{0,98}[a-z0-9])?$/.test(h) && !PESSOAL.test(h) ? h : "";
      } catch (e) { return ""; }
    }

    // ---------- página aberta ----------
    var busca = new URLSearchParams((window.location && window.location.search) || "");
    var referencia = dominioDe(document.referrer);
    var meuDominio = (window.location && window.location.hostname || "").toLowerCase();
    var entrada = !referencia || referencia !== meuDominio ? 1 : 0;
    var largura = window.innerWidth || 0;
    enviar("pagina", {
      ent: entrada,
      r: entrada ? referencia : "",
      s: etiqueta(busca.get("utm_source")),
      m: etiqueta(busca.get("utm_medium")),
      k: etiqueta(busca.get("utm_campaign")),
      g: busca.get("gclid") || busca.get("gbraid") || busca.get("wbraid") ? 1 : 0,
      f: busca.get("fbclid") ? 1 : 0,
      d: largura && largura < 768 ? "m" : largura && largura < 1100 ? "t" : "d"
    });

    // ---------- cliques e formulários ----------
    function tipoDoElemento(el) {
      var marcado = el.closest && el.closest("[data-coleta]");
      if (marcado) {
        var t = marcado.getAttribute("data-coleta");
        if (t === "wa" || t === "tel" || t === "form") return t;
      }
      var a = el.closest && el.closest("a[href]");
      if (!a) return "";
      var href = String(a.href || "");
      if (/^tel:/i.test(href)) return "tel";
      if (/^whatsapp:/i.test(href)) return "wa";
      try { if (servidoresWhatsapp[new URL(href).hostname.toLowerCase()]) return "wa"; } catch (e) { /* link estranho */ }
      return "";
    }
    document.addEventListener("click", function (ev) {
      try {
        if (ev.button != null && ev.button > 1) return;
        var t = ev.target && ev.target.closest ? tipoDoElemento(ev.target) : "";
        if (t) enviar(t, {});
      } catch (e) { /* o clique segue */ }
    }, true);
    document.addEventListener("submit", function () { enviar("form", {}); }, true);

    // ---------- tempo e rolagem ----------
    var maiorVista = 0; // maior posição da base da tela, em pixels (ler isto na rolagem é barato; a altura da página só na saída)
    var maiorRolagem = 0;
    function guardarVista() {
      try {
        var de = document.documentElement || {};
        var vista = (window.pageYOffset || de.scrollTop || 0) + (window.innerHeight || 0);
        if (vista > maiorVista) maiorVista = vista;
      } catch (e) { /* sem medida */ }
    }
    function medirRolagem() {
      try {
        guardarVista();
        var de = document.documentElement || {};
        var alto = Math.max(de.scrollHeight || 0, (document.body && document.body.scrollHeight) || 0);
        var p = alto > 0 ? Math.round((maiorVista / alto) * 100) : 0;
        if (p > 100) p = 100;
        if (p > maiorRolagem) maiorRolagem = p;
      } catch (e) { /* sem medida */ }
    }
    window.addEventListener("scroll", guardarVista, { passive: true });
    guardarVista();

    var segundos = 0;
    var desde = document.visibilityState === "hidden" ? 0 : Date.now();
    function sair() {
      try {
        if (desde) { segundos += Math.round((Date.now() - desde) / 1000); desde = 0; }
        medirRolagem();
        enviar("saida", { s: Math.min(segundos, 14400), x: maiorRolagem });
      } catch (e) { /* sem aviso */ }
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") sair();
      else if (!desde) desde = Date.now();
    });
    window.addEventListener("pagehide", function () { if (desde) sair(); });
  } catch (e) { /* o site segue sem coleta */ }
})();
