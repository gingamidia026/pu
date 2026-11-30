// Teste de navegador da plataforma fluida do PU, sem gastar tokens e sem tocar no banco real.
// Sobe o servidor com banco e catálogo temporários, abre o Chrome sem janela e percorre os fluxos de estudo.
// Uso: node tests/fluida-navegador.mjs [pasta-de-capturas]. Saída: uma linha "OK" ou "FALHA" por item.
// Dominique-Oliveira-Claude🤖🧡, 12/11/2026.
import {spawn, spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {abrirChrome, dormir} from './cdp.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURAS = process.argv[2] || '';
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pu-fluida-'));
const portaLivre = () => new Promise(ok => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const {port} = s.address(); s.close(() => ok(port)); }); });

// ---------- Catálogo sintético: quatro matérias, uma figura, um conjunto e texto quebrado como no PDF ----------
function png(largura, altura) {
  const crc = dados => { let c = ~0; for (const b of dados) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; } return ~c >>> 0; };
  const bloco = (tipo, dados) => { const corpo = Buffer.concat([Buffer.from(tipo), dados]); const tamanho = Buffer.alloc(4); tamanho.writeUInt32BE(dados.length); const soma = Buffer.alloc(4); soma.writeUInt32BE(crc(corpo)); return Buffer.concat([tamanho, corpo, soma]); };
  const cabecalho = Buffer.alloc(13); cabecalho.writeUInt32BE(largura, 0); cabecalho.writeUInt32BE(altura, 4); cabecalho[8] = 8; cabecalho[9] = 2;
  const linhas = Buffer.alloc((largura * 3 + 1) * altura, 0x99);
  for (let y = 0; y < altura; y++) linhas[y * (largura * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cabecalho), bloco('IDAT', zlib.deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}
const figura = png(120, 60); const hashFigura = crypto.createHash('sha256').update(figura).digest('hex');
fs.mkdirSync(path.join(pasta, 'catalogo/imagens'), {recursive: true});
fs.writeFileSync(path.join(pasta, 'catalogo/imagens', hashFigura + '.png'), figura);
const MATERIAS = [['Português', 'Linguagens'], ['Matemática', 'Matemática'], ['Física', 'Ciências da Natureza'], ['História', 'Ciências Humanas']];
const PLACEBO = 'Gabarito registrado no cofre a partir do caderno oficial. Ainda não há solução comentada para esta questão.';
const questoes = [];
for (let id = 1; id <= 24; id++) {
  const [materia, area] = MATERIAS[id % 4];
  questoes.push({id, chave: 'teste:' + id, area, materia, topico: `Assunto ${id % 2 ? 'ímpar' : 'par'} de ${materia}`, titulo: `Enem 2099 · Questão ${String(id).padStart(2, '0')}`, ano: 2099, numero: id, oficial: true, extrator: 2,
    enunciado: `Enunciado curto da questão ${id}.`, alternativas: ['alternativa um', 'alternativa dois', 'alternativa três', 'alternativa quatro', 'alternativa cinco'], correta: id % 5, explicacao: PLACEBO, imagens: [], textoParcial: false, textoComum: '', grupo: '', fonte: 'https://example.com/prova.pdf'});
}
const q = id => questoes.find(x => x.id === id);
q(2).explicacao = 'Explicação comentada da questão 2.';
q(5).enunciado = 'Observe a figura.\n[[midia:0]]\nO que a figura mostra?'; q(5).imagens = [{hash: hashFigura, tipo: 'image/png', partes: 1}];
q(7).enunciado = 'Texto longo copiado do caderno da prova, com linhas quebradas\npela coluna do PDF, que precisam voltar a ser um parágrafo só\nquando aparecem na tela do celular de quem estuda.\nSOBRENOME, N. Obra de teste. São Paulo: Editora, 2020.\nQual é o comando desta questão?';
for (const id of [21, 22]) Object.assign(q(id), {grupo: 'grupo-teste', grupoIds: [21, 22], textoComum: 'Texto comum às duas perguntas do conjunto.', materia: 'História', area: 'Ciências Humanas', topico: 'Conjunto de História'});
// Cinco provas no contrato (docs/PROVAS.md): as 24 acima são do Enem; 25 a 27 da Fuvest e 28 a 30 da Unicamp (quatro alternativas).
for (const x of questoes) Object.assign(x, {prova: 'enem', edicao: 'Enem 2099', fonteNome: 'Inep'});
for (let id = 25; id <= 30; id++) {
  const [materia, area] = MATERIAS[id % 4]; const unicamp = id >= 28; const nome = unicamp ? 'Unicamp 2097' : 'Fuvest 2098';
  questoes.push({id, chave: 'teste:' + id, prova: unicamp ? 'unicamp' : 'fuvest', edicao: nome, fonteNome: unicamp ? 'Comvest' : 'Fuvest', area, materia, topico: `Assunto ${id % 2 ? 'ímpar' : 'par'} de ${materia}`, titulo: `${nome} · Questão ${String(id).padStart(2, '0')}`, ano: unicamp ? 2097 : 2098, numero: id, oficial: true, extrator: 2,
    enunciado: `Enunciado curto da questão ${id}.`, alternativas: ['alternativa um', 'alternativa dois', 'alternativa três', 'alternativa quatro', ...(unicamp ? [] : ['alternativa cinco'])], correta: id % (unicamp ? 4 : 5), explicacao: PLACEBO, imagens: [], textoParcial: false, textoComum: '', grupo: '', fonte: 'https://example.com/prova-' + id + '.pdf'});
}
for (const [id, prova, nome] of [[31, 'unesp', 'Unesp 2096'], [32, 'unesp', 'Unesp 2096'], [33, 'famerp', 'Famerp 2095'], [34, 'famerp', 'Famerp 2095']]) {
  const [materia, area] = MATERIAS[id % 4];
  questoes.push({id, chave: 'teste:' + id, prova, edicao: nome, fonteNome: 'Vunesp', area, materia, topico: `Assunto ${id % 2 ? 'ímpar' : 'par'} de ${materia}`, titulo: `${nome} · Questão ${id}`, ano: Number(nome.slice(-4)), numero: id, oficial: true, extrator: 2,
    enunciado: `Enunciado curto da questão ${id}.`, alternativas: ['alternativa um', 'alternativa dois', 'alternativa três', 'alternativa quatro', 'alternativa cinco'], correta: id % 5, explicacao: PLACEBO, imagens: [], textoParcial: false, textoComum: '', grupo: '', fonte: 'https://example.com/prova-' + id + '.pdf'});
}
const PROVA_DE = id => id >= 33 ? 'famerp' : id >= 31 ? 'unesp' : id >= 28 ? 'unicamp' : id >= 25 ? 'fuvest' : 'enem';
const TODAS = ['enem', 'fuvest', 'unesp', 'unicamp', 'famerp'];
fs.writeFileSync(path.join(pasta, 'catalogo/atual.json'), JSON.stringify({formato: 1, questoes, anuladas: 0, revisar: 0, versao: 'fluida'}));

// ---------- Servidor do PU e servidor estático da entrada pública ----------
const porta = await portaLivre(); const portaPublica = await portaLivre();
const URL_LOCAL = `http://127.0.0.1:${porta}`; const URL_PUBLICA = `http://127.0.0.1:${portaPublica}`;
fs.mkdirSync(path.join(pasta, 'dados'));
const servidor = spawn('python3', [path.join(RAIZ, 'app/servidor.py')], {stdio: 'ignore', env: {...process.env, DADOS: path.join(pasta, 'dados'), CATALOGO: path.join(pasta, 'catalogo/atual.json'), PORTA: String(porta), ESCUTA: '127.0.0.1', ORIGEM: URL_LOCAL, PERFIL_TESTE: '0', AMBIENTES_INDIVIDUAIS: '0'}});
const INTERMEDIARIO = 'https://intermediario.teste';
const estatico = http.createServer((pedido, resposta) => {
  const caminho = decodeURIComponent(new URL(pedido.url, URL_PUBLICA).pathname);
  if (caminho === '/configuracao-publica.js') { resposta.writeHead(200, {'Content-Type': 'text/javascript'}); return resposta.end(`window.ENEM_PUBLICO = Object.freeze({habilitado: true, intermediario: '${INTERMEDIARIO}'});`); }
  // Também as páginas de paginas/gerar.py: a porta do cadastro, as de leitura e a folha delas (docs/PAGINAS.md).
  const entradaOuPorta = caminho === '/' || caminho === '/criar-conta/';
  const arquivo = path.join(RAIZ, caminho.endsWith('/') ? caminho + 'index.html' : caminho);
  if (!arquivo.startsWith(RAIZ) || !/^\/(index\.html)?$|^\/[a-z0-9-]+\/$|^\/paginas\/(?:estilo\.css|quadro\.js|medicao\.js)$|^\/app\/public\/(?:(?:fontes|ilustracoes|videos|mascotes)\/)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9]+)+$|^\/coleta-ginga\.js$|^\/manifest\.webmanifest$|^\/icones\/[a-z0-9.-]+$/.test(caminho) || !fs.existsSync(arquivo)) { resposta.writeHead(404); return resposta.end(); }
  resposta.writeHead(200, {'Content-Type': {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'}[path.extname(arquivo)]});
  // A política de conteúdo da entrada pública aponta para o intermediário real; no teste, para o simulado.
  resposta.end(entradaOuPorta ? fs.readFileSync(arquivo, 'utf8').replace('https://enem-ginga-conexao.sabrinaconradoadv.chatgpt.site', INTERMEDIARIO) : fs.readFileSync(arquivo));
}).listen(portaPublica, '127.0.0.1');
for (let i = 0; i < 100; i++) { try { await fetch(URL_LOCAL + '/api/saude'); break; } catch { await dormir(50); } }

const sql = comando => { const r = spawnSync('python3', ['-c', `import sqlite3,sys,json\nc=sqlite3.connect(sys.argv[1])\nr=c.execute(sys.argv[2]).fetchall()\nc.commit()\nprint(json.dumps(r))`, path.join(pasta, 'dados/estudos.sqlite3'), comando], {encoding: 'utf8'}); if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout); };

// ---------- Roteiro ----------
const resultados = [];
const chrome = await abrirChrome();
let p = await chrome.novaPagina({largura: 390, altura: 844});
// O tema automático depende da hora. Os itens que conferem as cores do diurno rodam num fuso em que agora é dia (das 9h às 15h).
const FUSO_DE_DIA = Intl.supportedValuesOf('timeZone').find(f => { const h = Number(new Intl.DateTimeFormat('en-US', {timeZone: f, hour: 'numeric', hourCycle: 'h23'}).format(new Date())) % 24; return h >= 9 && h < 15; });
await p.s('Emulation.setTimezoneOverride', {timezoneId: FUSO_DE_DIA});
async function item(nome, passos) {
  try { await passos(); resultados.push([nome, true]); console.log('OK     ' + nome); }
  catch (e) { resultados.push([nome, false]); console.log('FALHA  ' + nome + ' :: ' + e.message.split('\n')[0]); if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'falha-' + nome.replace(/[^a-z0-9]+/gi, '-').slice(0, 50) + '.png')).catch(() => {}); }
}
const igual = (obtido, esperado, nome) => { if (JSON.stringify(obtido) !== JSON.stringify(esperado)) throw new Error(`${nome}: esperado ${JSON.stringify(esperado)}, veio ${JSON.stringify(obtido)}`); };
const certo = (condicao, nome) => { if (!condicao) throw new Error(nome); };
const trocou = '(id => { const e = document.querySelector(".questao:not(.esqueleto)"); return Boolean(e) && Number(e.dataset.id) !== id; })';
const idAtual = () => p.avaliar('Number(document.querySelector(".questao")?.dataset.id || 0)');
const questaoPronta = () => p.esperar('document.querySelector(".questao:not(.esqueleto) #conferir, .questao:not(.esqueleto) #proxima")', 8000, 'questão pronta');
const marcar = (id, alternativa) => p.clicar(`input[name="alternativa-${id}"][value="${alternativa}"]`);
const errada = id => (q(id).correta + 1) % q(id).alternativas.length;
const letraDe = id => String.fromCharCode(65 + q(id).correta);
const hoje = async () => (await p.texto('.ritmo-hoje strong')).trim();
async function responder({acertar = true, chute = false} = {}) {
  await questaoPronta(); const id = await idAtual(); const ids = q(id).grupo ? q(id).grupoIds : [id];
  for (const cada of ids) await marcar(cada, acertar ? q(cada).correta : errada(cada));
  await p.clicar(chute ? '#chutei' : '#conferir');
  await p.esperar('document.querySelector("#proxima, #ver-resposta")');
  if (await p.existe('#ver-resposta')) await p.clicar('#ver-resposta');
  await p.esperar('document.querySelector("#proxima")');
  return id;
}
// Abre uma questão escolhida pelo teste, mesmo que a conta já a tenha respondido.
const abrir = async id => { await p.avaliar(`(() => { estado.primeira = ${id}; estado.puladas.clear(); estado.feitasSessao.delete(${id}); if (!painel.densidade.pendentes.includes(${id})) painel.densidade.pendentes.unshift(${id}); prefs.alvo.valor = 999; verEstudo(); })()`); await p.esperar(`Number(document.querySelector(".questao:not(.esqueleto)")?.dataset.id) === ${id}`, 8000, 'abrir a questão ' + id); };
const seguinte = async () => { const antes = await idAtual(); await p.clicar('#proxima'); await p.esperar(`document.querySelector(".marco") || (document.querySelector(".questao:not(.esqueleto)") && Number(document.querySelector(".questao").dataset.id) !== ${antes})`, 8000, 'próxima questão ou marco'); };
async function cadastrar(nome) {
  await p.ir(URL_LOCAL); await p.esperar('document.querySelector("#acesso")');
  await p.clicar('#trocar'); await p.preencher('#nome', nome); await p.preencher('#email', nome.toLowerCase().replace(/\W+/g, '') + '@example.com'); await p.preencher('#senha', 'Senha longa de teste 123!');
  await p.clicar('#acesso button[type=submit]'); await questaoPronta();
}

await item('entrada explica o PU antes do cadastro e deixa experimentar uma questão', async () => {
  await p.ir(URL_LOCAL); await p.esperar('document.querySelector("#acesso")');
  certo((await p.texto('.apresentacao')).includes('uma questão por vez'), 'apresentação');
  igual(await p.avaliar('document.querySelector("#menu").hidden'), true, 'menu escondido sem sessão');
  await p.clicar('#demonstracao input[value="0"]');
  certo((await p.texto('#retorno-demonstracao')).includes('A certa é a D'), 'correção da demonstração');
  igual(await p.avaliar('document.querySelector("#demonstracao .alternativa:nth-of-type(4)").dataset.correcao'), 'correta', 'alternativa certa marcada');
  await p.clicar('#quero-conta'); await p.esperar('document.querySelector("#nome")');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'entrada-390.png'));
});
await item('entrada sem rolagem lateral em 320, 360, 390, 412, 768 e 1280', async () => {
  for (const largura of [320, 360, 412, 768, 1280, 390]) { await p.tamanho(largura, 844); await dormir(120); certo(await p.semRolagemLateral(), 'rolagem lateral em ' + largura); }
});
// Nome acessível calculado pelo próprio Chrome (árvore de acessibilidade), para provar que o rótulo que vira não duplica.
const nomeAcessivel = async seletor => {
  const {root} = await p.s('DOM.getDocument', {depth: 0}); const {nodeId} = await p.s('DOM.querySelector', {nodeId: root.nodeId, selector: seletor});
  const {nodes} = await p.s('Accessibility.getPartialAXTree', {nodeId, fetchRelatives: false}); return nodes[0]?.name?.value ?? null;
};
await item('entrada nova: faixa que corre, selos fora da leitura e botão principal com um nome só', async () => {
  await p.tamanho(390, 844); await p.clicar('#trocar'); await p.esperar('document.querySelector("#acesso") && !document.querySelector("#nome")');
  igual(await p.avaliar('document.querySelectorAll(".faixa-corre").length'), 1, 'uma faixa que corre');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".trilho")).animationName'), 'correr-faixa', 'faixa correndo');
  const velocidade = await p.avaliar('document.querySelector(".frases").offsetWidth / parseFloat(getComputedStyle(document.querySelector(".trilho")).animationDuration)');
  certo(velocidade > 30 && velocidade < 50, 'cerca de 40 px/s, veio ' + velocidade);
  igual(await p.avaliar('[...document.querySelectorAll(".frases")].map(l => l.getAttribute("aria-hidden"))'), [null, 'true'], 'cópia da faixa fora da leitura de tela');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".faixa-corre")).overflowX'), 'clip', 'faixa recortada');
  const selos = await p.avaliar('[...document.querySelectorAll(".selos-cartaz")].map(s => ({oculto: s.getAttribute("aria-hidden"), desenhos: s.querySelectorAll("svg").length, noTitulo: Boolean(s.closest("h1"))}))');
  igual(selos, [{oculto: 'true', desenhos: 3, noTitulo: true}], 'selos encostados no título e fora da leitura');
  igual(await nomeAcessivel('.apresentacao h1'), 'Estude para o vestibular, uma questão por vez.', 'título sem os selos no nome');
  const botao = '#acesso button[type=submit]';
  igual(await p.avaliar(`[...document.querySelector("${botao}").querySelectorAll(".vira-a, .vira-b")].map(e => e.className + ":" + e.getAttribute("aria-hidden"))`), ['vira-a:null', 'vira-b:true'], 'rótulo duplicado com aria-hidden na cópia');
  igual(await nomeAcessivel(botao), 'Entrar', 'nome acessível único'); igual((await p.texto(botao)).trim(), 'Entrar', 'innerText único');
  igual(await p.avaliar('[...document.querySelectorAll("#menu a")].every(a => a.querySelector(".vira-b[aria-hidden=true]"))'), true, 'menu com o rótulo que vira');
  for (const largura of [320, 360, 390, 412, 768, 1280]) { await p.tamanho(largura, 844); await dormir(120); certo(await p.semRolagemLateral(), 'rolagem lateral na entrada nova em ' + largura); }
  // Com ponteiro fino, passar sobre o botão troca o rótulo; o nome acessível continua um só.
  if (await p.avaliar('matchMedia("(hover:hover) and (pointer:fine)").matches')) {
    const centro = await p.avaliar(`(() => { const e = document.querySelector("${botao}"); e.scrollIntoView({block: "center"}); const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
    await p.s('Input.dispatchMouseEvent', {type: 'mouseMoved', x: centro.x, y: centro.y}); await dormir(900);
    igual(await p.avaliar(`getComputedStyle(document.querySelector("${botao} .vira-b")).visibility`), 'visible', 'cópia aparece no passar do ponteiro');
    igual(await nomeAcessivel(botao), 'Entrar', 'nome único com o rótulo virado');
    await p.s('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 1, y: 1});
  }
  // Foco pelo teclado também vira o rótulo (o Chrome sem janela não tem ponteiro fino).
  await p.tecla('x'); await p.avaliar(`document.querySelector("${botao}").focus()`); await dormir(900);
  igual(await p.avaliar(`[getComputedStyle(document.querySelector("${botao} .vira-b")).visibility, getComputedStyle(document.querySelector("${botao} .vira-a")).opacity]`), ['visible', '0'], 'rótulo virado no foco pelo teclado');
  igual(await nomeAcessivel(botao), 'Entrar', 'nome único com o rótulo virado'); igual((await p.texto(botao)).trim().startsWith('Entrar'), true, 'texto do botão');
  await p.avaliar('document.activeElement.blur()');
  await p.s('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
  try {
    await dormir(100);
    igual(await p.avaliar('getComputedStyle(document.querySelector(".trilho")).animationName'), 'none', 'faixa parada com movimento reduzido');
    igual(await p.avaliar('getComputedStyle(document.querySelector(".trilho")).transform'), 'none', 'faixa no início');
    igual(await p.avaliar('[...new Set([...document.querySelectorAll(".entrada > *, .entrada *")].map(e => getComputedStyle(e).animationName))]'), ['none'], 'entrada sem animação, inclusive a boia e o livro da cena');
  } finally { await p.s('Emulation.setEmulatedMedia', {features: []}); }
  await p.tamanho(390, 844); await dormir(100);
});
// Página de entrada de 14/11/2026: texto no HTML, seções na ordem do plano de páginas, provas de um lugar só, endereços do formulário,
// duas fontes, contraste AA, formulário limpo e cabeçalho de compartilhamento igual nos dois index.html.
const SECOES_ENTRADA = ['apresentacao', 'experimente', 'como-funciona', 'em-movimento', 'o-que-voce-ganha', 'provas', 'por-que', 'perguntas', 'entrar'];
await item('entrada de 14/11: texto da apresentação no HTML, seções na ordem, provas no ar de um lugar só, duas fontes e contraste AA', async () => {
  const bloco = arquivo => { const t = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'); const i = t.indexOf('<!-- entrada:inicio'), f = t.indexOf('<!-- entrada:fim -->'); certo(i > 0 && f > i, 'bloco da entrada em ' + arquivo); return t.slice(i, f); };
  const [raiz, aplicacao] = ['index.html', 'app/public/index.html'].map(bloco);
  igual(raiz, aplicacao, 'mesmo bloco nos dois index.html');
  certo(raiz.includes('<div class="entrada" data-estatica>'), 'bloco marcado como molde');
  for (const id of SECOES_ENTRADA) certo(raiz.includes(`id="${id}"`), 'seção no HTML: ' + id);
  const fonteApp = fs.readFileSync(path.join(RAIZ, 'app/public/app.js'), 'utf8');
  for (const trecho of ['Como funciona', 'O que você ganha', 'Perguntas frequentes', 'Por que estudar assim', 'Quanto custa?']) { certo(raiz.includes(trecho), 'texto no HTML: ' + trecho); certo(!fonteApp.includes(trecho), 'texto só no HTML, fora do app.js: ' + trecho); }
  const cabeca = arquivo => { const t = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'); return [(t.match(/<title>[^<]+<\/title>/) || [''])[0]].concat(['name="description"', 'rel="canonical"', 'og:title', 'og:description', 'og:image"', 'og:url', 'twitter:card'].map(c => (t.match(new RegExp('<[^>]*' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^>]*>')) || [''])[0])); };
  const [c1, c2] = ['index.html', 'app/public/index.html'].map(cabeca);
  certo(c1.every(Boolean), 'título, descrição e compartilhamento: ' + JSON.stringify(c1)); igual(c1, c2, 'cabeçalho igual nos dois index.html');
  // Sem JavaScript o molde fica escondido: quem tem sessão guardada não vê a apresentação antes da questão.
  await p.s('Emulation.setScriptExecutionDisabled', {value: true});
  try { await p.ir(URL_LOCAL); igual(await p.avaliar('getComputedStyle(document.querySelector(".entrada[data-estatica]")).display'), 'none', 'molde escondido até o app.js decidir'); }
  finally { await p.s('Emulation.setScriptExecutionDisabled', {value: false}); }
  await p.tamanho(390, 844); await p.ir(URL_LOCAL); await p.esperar('document.querySelector("#acesso")'); await p.avaliar('document.fonts.ready');
  igual(await p.avaliar('[...document.querySelectorAll(".entrada section[id]")].map(s => s.id)'), SECOES_ENTRADA, 'seções na ordem do plano de páginas');
  igual(await p.avaliar('document.querySelectorAll(".entrada[data-estatica], [data-lugar=faixa-que-corre]").length'), 0, 'molde trocado pela página desenhada');
  const provas = await p.avaliar(`({lista: PROVAS_NO_AR.map(x => x.prova), total: PROVAS_NO_AR.reduce((s, x) => s + x.questoes, 0),
    itens: [...document.querySelectorAll('.provas-lista li strong')].map(e => e.textContent), numero: document.querySelector('.numero-cartaz strong').textContent,
    detalhes: [...document.querySelectorAll('.provas-lista li span')].map(e => e.textContent)})`);
  igual(provas.itens, provas.lista, 'provas desenhadas a partir de PROVAS_NO_AR'); igual(provas.numero, provas.total.toLocaleString('pt-BR'), 'total do banco');
  // Catálogo da frente provas (dados/catalogo/atual.json, 2.452 questões), que entra no ar com esta versão.
  igual(provas.lista, ['Enem', 'Fuvest (USP)', 'Unesp', 'Unicamp', 'Famerp'], 'as cinco provas do catálogo novo'); igual(provas.numero, '2.452', 'total do catálogo novo');
  igual(provas.detalhes[0], '5 edições, 2021 a 2025 · 887 questões', 'edições e questões do Enem'); igual(provas.detalhes[4], '4 edições, 2023 a 2026 · 320 questões', 'edições e questões da Famerp');
  const fontes = await p.avaliar(`({usadas: [...new Set([...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')))].sort(),
    baixadas: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')))].sort()})`);
  igual(fontes.usadas, ['Atkinson Hyperlegible Next', 'Bricolage Grotesque'], 'só Bricolage e Atkinson na entrada'); igual(fontes.baixadas, ['Atkinson Hyperlegible Next', 'Bricolage Grotesque'], 'Newsreader e JetBrains Mono não baixam');
  for (const largura of [390, 768, 1440]) {
    await p.tamanho(largura, 900); await dormir(150);
    const fracos = await p.avaliar(`(() => { const cor = t => (t.match(/[\\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
      const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return Math.round((x + 0.05) / (y + 0.05) * 100) / 100; };
      const fundo = e => { for (let x = e; x; x = x.parentElement) { const v = cor(getComputedStyle(x).backgroundColor); if (v.length === 3 || v[3] > 0.5) return v.slice(0, 3); } return [255, 255, 255]; };
      return [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && !e.closest('.oculto, button:disabled') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
        .map(e => [e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 24) + '"', razao(cor(getComputedStyle(e).color).slice(0, 3), fundo(e))]).filter(([, r]) => r < 4.5); })()`);
    igual(fracos, [], 'contraste AA em ' + largura);
    // Formulário limpo: nenhum selo, tarja, cena ou pegada sobre ele ou a menos de 16 px.
    const encostados = await p.avaliar(`(() => { const f = document.querySelector('.formulario').getBoundingClientRect();
      return [...document.querySelectorAll('.selo-desenho, .selo-novo, .tarja, .cena-mar, .pegadas, .faixa-corre')].filter(e => { const r = e.getBoundingClientRect(); return r.right > f.left - 16 && r.left < f.right + 16 && r.bottom > f.top - 16 && r.top < f.bottom + 16; }).map(e => e.className.baseVal ?? e.className); })()`);
    igual(encostados, [], 'formulário limpo em ' + largura);
    certo(await p.semRolagemLateral(), 'rolagem lateral em ' + largura);
    // Frente sobras: o mar do topo vai de uma borda à outra da tela, logo abaixo da cena; o pescador ocupa a caixa reservada.
    const mar = await p.avaliar(`(() => { const m = document.querySelector('.mar-topo').getBoundingClientRect(), c = document.querySelector('.cena-mar').getBoundingClientRect(), e = document.querySelector('.pescador');
      return {esquerda: Math.round(m.left), direita: Math.round(m.right - document.documentElement.clientWidth), colado: Math.round(m.top - c.bottom), imagem: getComputedStyle(e).backgroundImage.split('/ilustracoes/')[1]?.split('"')[0], proporcao: Math.round(c.width / c.height * 100) / 100}; })()`);
    igual([mar.esquerda, mar.direita], [0, 0], 'mar do topo até as duas bordas em ' + largura);
    certo(mar.colado >= 0 && mar.colado <= 8, 'mar logo abaixo da cena em ' + largura + ' (' + mar.colado + ' px)');
    igual([mar.imagem, mar.proporcao], ['pescador-gelo.webp', 1.22], 'pescador na cena, caixa de proporção fixa em ' + largura);
  }
  // Frente sobras: imagem de compartilhamento de 1200 × 630, servida pelo site, com texto alternativo e cartão grande.
  // O endereço é o do GitHub Pages (a aplicação em Docker não serve icones/): o arquivo é conferido no repositório, pelo cabeçalho do PNG.
  const og = await p.avaliar(`(() => { const m = n => document.querySelector('meta[property="' + n + '"], meta[name="' + n + '"]')?.content;
    return {imagem: m('og:image'), largura: m('og:image:width'), altura: m('og:image:height'), alt: (m('og:image:alt') || '').length > 40, cartao: m('twitter:card')}; })()`);
  const png = fs.readFileSync(path.join(RAIZ, 'icones/pu-compartilhamento.png'));
  og.real = [png.toString('ascii', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20), png.length < 60000];
  igual(og, {imagem: 'https://pu.gingamidia.com/icones/pu-compartilhamento.png', largura: '1200', altura: '630', alt: true, cartao: 'summary_large_image', real: ['PNG', 1200, 630, true]}, 'imagem de compartilhamento 1200 × 630, abaixo de 60 KB');
  await p.tamanho(390, 844); await dormir(100);
  // Cores de decoração da página: azul-mar, amarelo-sol e laranja-boia; nada de rosa-goiaba nem roxo-ipê.
  const decoracao = await p.avaliar(`(() => { const sonda = document.createElement('span'); document.body.append(sonda); const valor = v => { sonda.style.color = 'var(' + v + ')'; return getComputedStyle(sonda).color; };
    const proibidas = ['--rosa-goiaba', '--roxo-ipe', '--rosa-claro', '--roxo-claro'].map(valor); sonda.remove();
    const usadas = new Set([...document.querySelectorAll('.entrada, .entrada *')].flatMap(e => { const c = getComputedStyle(e); return [c.backgroundColor, c.fill, c.color]; }));
    return proibidas.filter(c => usadas.has(c)); })()`);
  igual(decoracao, [], 'sem rosa-goiaba nem roxo-ipê na entrada');
});
await item('entrada de 14/11: ?criar-conta, #entrar e o link Entrar do topo levam ao formulário; o formulário continua igual', async () => {
  const noFormulario = () => p.avaliar('(() => { const r = document.querySelector("#entrar").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; })()');
  await p.tamanho(390, 844); await p.ir(URL_LOCAL + '/?criar-conta'); await p.esperar('document.querySelector("#nome")'); await dormir(300);
  certo(await noFormulario(), '?criar-conta rola até o formulário'); igual(await p.avaliar('document.activeElement.id'), 'nome', 'foco no primeiro campo do cadastro');
  igual(await p.texto('#titulo-acesso'), 'Crie sua conta', 'título do cadastro');
  await p.ir(URL_LOCAL + '/#entrar'); await p.esperar('document.querySelector("#acesso") && !document.querySelector("#nome")'); await dormir(300);
  certo(await noFormulario(), '#entrar rola até o formulário'); igual(await p.avaliar('document.activeElement.id'), 'email', 'foco no e-mail');
  await p.ir(URL_LOCAL + '/#criar-conta'); await p.esperar('document.querySelector("#nome")'); await dormir(300); certo(await noFormulario(), '#criar-conta rola até o formulário');
  await p.ir(URL_LOCAL); await p.esperar('document.querySelector("#acesso")'); await p.avaliar('scrollTo(0, 0)');
  certo(await p.avaliar('getComputedStyle(document.querySelector(".entrar-topo")).display !== "none" && document.querySelector(".entrar-topo").getBoundingClientRect().height >= 44'), 'link Entrar no topo da entrada, com 44 px de toque');
  await p.clicar('.entrar-topo'); await dormir(900); certo(await noFormulario(), 'link Entrar do topo leva ao formulário'); igual(await p.avaliar('document.activeElement.id'), 'email', 'foco no e-mail pelo topo');
  // Responder a demonstração e pedir a conta troca só o formulário: a demonstração respondida continua.
  await p.clicar('#demonstracao input[value="3"]'); await p.clicar('#quero-conta'); await p.esperar('document.querySelector("#nome")'); await dormir(600);
  igual(await p.avaliar('document.querySelector("#demonstracao").disabled'), true, 'demonstração continua respondida'); certo(await noFormulario(), 'Criar minha conta leva ao formulário');
  await p.clicar('#trocar'); await p.esperar('!document.querySelector("#nome")'); igual(await p.texto('#titulo-acesso'), 'Entre para estudar', 'troca para entrar');
  igual(await p.avaliar('[...document.querySelectorAll("#acesso input")].map(i => i.name + ":" + i.type + ":" + i.autocomplete)'), ['email:text:username', 'senha:password:current-password'], 'campos da entrada iguais');
  await p.clicar('#trocar'); await p.esperar('document.querySelector("#nome")');
  igual(await p.avaliar('[...document.querySelectorAll("#acesso input")].map(i => i.name + ":" + i.type + ":" + i.autocomplete + ":" + i.minLength)'), ['nome:text:name:2', 'email:email:username:-1', 'senha:password:new-password:12'], 'campos do cadastro iguais');
  await p.clicar('#trocar'); await p.esperar('!document.querySelector("#nome")');
  await p.preencher('#email', 'digitado@example.com'); await p.clicar('#trocar'); await p.esperar('document.querySelector("#nome")');
  igual(await p.avaliar('document.querySelector("#email").value'), 'digitado@example.com', 'trocar de modo mantém o e-mail digitado');
  await p.clicar('#trocar'); await p.esperar('!document.querySelector("#nome")');
  // Faixa que corre com botão de pausa (no celular não há ponteiro para pará-la).
  await p.clicar('.pausar-faixa');
  igual(await p.avaliar('[getComputedStyle(document.querySelector(".trilho")).animationPlayState, document.querySelector(".pausar-faixa").getAttribute("aria-pressed")]'), ['paused', 'true'], 'faixa pausada pelo botão');
  await p.clicar('.pausar-faixa'); await p.avaliar('document.activeElement.blur()');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".trilho")).animationPlayState'), 'running', 'faixa segue de novo');
  // Foco visível no link do topo, com contraste de pelo menos 3:1 sobre o branco.
  await p.tecla('x'); await p.avaliar('document.querySelector(".entrar-topo").focus()');
  igual(await p.avaliar('[getComputedStyle(document.querySelector(".entrar-topo")).outlineStyle, getComputedStyle(document.querySelector(".entrar-topo")).outlineColor]'), ['solid', 'rgb(39, 71, 245)'], 'foco azul-mar no link do topo');
  await p.avaliar('document.activeElement.blur(); scrollTo(0, 0)');
});
await item('cadastro cai direto numa questão curta, sem clique a mais', async () => {
  await cadastrar('Primeira');
  const id = await idAtual(); certo(id > 0 && !q(id).imagens.length && !q(id).grupo, 'primeira questão curta, veio ' + id);
  igual(await hoje(), '0 de 5', 'ritmo do dia');
  igual(await p.avaliar('document.querySelector("#conferir").disabled'), true, 'Conferir só depois de marcar');
  certo(!(await p.avaliar('fetch("/api/painel").then(r => r.text())')).includes('"correta"'), 'painel sem gabarito');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".entrar-topo")).display'), 'none', 'link Entrar do topo some com a conta aberta');
});
await item('menu embaixo no celular e no cabeçalho no computador, com cinco destinos', async () => {
  igual(await p.avaliar('[...document.querySelectorAll("#menu a")].map(a => a.innerText.trim())'), ['Estudar', 'Progresso', 'Simulado', 'Nota', 'Conta'], 'destinos');
  igual(await p.avaliar('getComputedStyle(document.querySelector("#menu")).position'), 'fixed', 'menu fixo no celular');
  certo(await p.avaliar('[...document.querySelectorAll("#menu a")].every(a => a.getBoundingClientRect().height >= 44)'), 'toque de 44 px');
  await p.tamanho(1280, 900); await dormir(100);
  igual(await p.avaliar('getComputedStyle(document.querySelector("#menu")).position'), 'static', 'menu no cabeçalho');
  await p.tamanho(390, 844); await dormir(100);
});
await item('erro: marca a escolhida, deixa tentar de novo e só então mostra a certa', async () => {
  const id = await idAtual(); await marcar(id, errada(id)); await p.clicar('#conferir');
  await p.esperar('document.querySelector("#ver-resposta")');
  certo((await p.texto('.correcao')).includes('Não foi essa'), 'aviso de erro');
  igual(await p.avaliar(`document.querySelectorAll('.alternativa[data-correcao=correta]').length`), 0, 'gabarito ainda escondido');
  await marcar(id, q(id).correta);
  await p.esperar('document.querySelector("#proxima")');
  certo((await p.texto('.correcao')).includes('Agora sim'), 'segunda tentativa certa');
  igual(await p.avaliar(`[...document.querySelectorAll('.alternativa[data-correcao]')].map(a => a.dataset.correcao).sort()`), ['correta', 'errada'], 'escolhida e certa marcadas');
  // Erro não depende só da cor: borda tracejada de 2 px e X dentro da letra.
  igual(await p.avaliar('(() => { const a = document.querySelector(".alternativa[data-correcao=errada]"), c = getComputedStyle(a); return [c.borderTopStyle, c.borderTopWidth, getComputedStyle(a.querySelector(".letra"), "::after").maskImage.includes("data:image/svg")]; })()'), ['dashed', '2px', true], 'borda tracejada e X');
  certo((await p.texto('.correcao')).includes('volta na sua revisão amanhã'), 'aviso de revisão');
  igual(await hoje(), '1 de 5', 'ritmo');
  igual(sql('SELECT COUNT(*) FROM respostas')[0][0], 1, 'segunda tentativa não é registrada');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'correcao-390.png'));
});
await item('acerto mostra Certa e a próxima questão já vem pronta', async () => {
  await seguinte(); const id = await responder();
  certo((await p.texto('.correcao')).includes('Certa!'), 'acerto'); igual(await hoje(), '2 de 5', 'ritmo');
  await dormir(350);
  igual(await p.avaliar('getComputedStyle(document.querySelector(".alternativa[data-correcao=correta]")).backgroundColor'), 'rgb(210, 239, 234)', 'alternativa certa em verde-alga, mesmo marcada');
  // Acerto não depende só da cor: borda sólida de 2 px e visto dentro da letra, que continua escrita.
  igual(await p.avaliar('(() => { const a = document.querySelector(".alternativa[data-correcao=correta]"), c = getComputedStyle(a), l = a.querySelector(".letra"); return [c.borderTopStyle, c.borderTopWidth, l.textContent, getComputedStyle(l, "::after").maskImage.includes("data:image/svg")]; })()'), ['solid', '2px', 'C', true].map((v, i) => i === 2 ? letraDe(id) : v), 'borda sólida, letra e visto');
  certo((await p.texto('#anuncio')).includes('Certa'), 'resultado anunciado ao leitor de tela');
  certo(id !== 0, 'id');
});
await item('Chutei: acerto no chute vai para a revisão', async () => {
  await seguinte(); await responder({chute: true});
  certo((await p.texto('.correcao')).includes('Como foi chute'), 'aviso do chute');
  igual(sql('SELECT COUNT(*) FROM respostas WHERE chute=1 AND acerto=1')[0][0], 1, 'chute gravado');
  await p.avaliar('location.hash = "#progresso"'); await p.esperar('document.querySelector(".passo")');
  certo((await p.texto('#conteudo')).includes('2 questões estão no seu caderno de revisão'), 'caderno com erro e chute');
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
});
await item('alternativa marcada continua lá ao sair e voltar', async () => {
  const id = await idAtual(); await marcar(id, 3);
  await p.avaliar('location.hash = "#conta"'); await p.esperar('document.querySelector("#sair")');
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  igual(await idAtual(), id, 'mesma questão'); igual(await p.avaliar(`document.querySelector('input[name="alternativa-${id}"][value="3"]').checked`), true, 'marcação preservada');
});
await item('Pular troca de questão sem registrar resposta', async () => {
  const id = await idAtual(); const antes = sql('SELECT COUNT(*) FROM respostas')[0][0];
  await p.clicar('#pular'); await p.esperar(`${trocou}(${id})`, 8000, "troca de questão");
  igual(sql('SELECT COUNT(*) FROM respostas')[0][0], antes, 'nada registrado');
});
await item('falha de rede não perde a marcação nem conta a resposta duas vezes', async () => {
  await questaoPronta(); const id = await idAtual(); const antes = sql('SELECT COUNT(*) FROM respostas')[0][0];
  await marcar(id, q(id).correta);
  await p.s('Network.emulateNetworkConditions', {offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1});
  await p.clicar('#conferir'); await p.esperar('document.querySelector("#retorno .engano")');
  certo((await p.texto('#retorno')).includes('não foi enviada'), 'aviso de envio');
  igual(await p.avaliar(`document.querySelector('input[name="alternativa-${id}"][value="${q(id).correta}"]').checked`), true, 'marcação mantida');
  await p.s('Network.emulateNetworkConditions', {offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1});
  await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
  igual(sql('SELECT COUNT(*) FROM respostas')[0][0], antes + 1, 'uma resposta só');
});
await item('meta do dia: ponto de parada com Mais 5, sem empurrar', async () => {
  await seguinte(); await responder(); igual(await hoje(), '5 questões', 'meta'); await seguinte();
  certo((await p.texto('.marco')).includes('Meta de hoje cumprida'), 'marco');
  certo((await p.texto('.marco')).includes('Encerrar por hoje'), 'opção de parar');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'meta-390.png'));
  await p.clicar('#mais-cinco'); await questaoPronta(); igual(await hoje(), '5 de 10', 'novo bloco');
  certo(await p.existe('.ritmo .selo.certo'), 'selo de meta cumprida');
});
await item('foco por matéria mostra só a matéria escolhida e mantém a densidade', async () => {
  await p.clicar('#abrir-foco'); await p.clicar('#painel-foco [data-materia="Física"]'); await questaoPronta();
  certo((await p.texto('.questao-topo .rotulo')).startsWith('Física'), 'questão de Física');
  const feitas = sql('SELECT feitos FROM ciclos')[0][0]; await responder();
  certo(JSON.parse(sql('SELECT feitos FROM ciclos')[0][0]).length === JSON.parse(feitas).length + 1, 'densidade andou no foco');
  await seguinte(); certo((await p.texto('.questao-topo .rotulo')).startsWith('Física'), 'segue em Física');
  await p.clicar('.modos [data-modo="misturado"]'); await questaoPronta();
});
await item('figura carrega sozinha e libera o Conferir', async () => {
  await abrir(5);
  await p.esperar('document.querySelector(".figura img")?.naturalWidth === 120', 8000, 'figura carregada');
  await marcar(5, q(5).correta); igual(await p.avaliar('document.querySelector("#conferir").disabled'), false, 'Conferir liberado');
  await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
});
await item('texto do PDF vira parágrafo, com referência e comando separados', async () => {
  await abrir(7);
  igual(await p.avaliar('document.querySelector(".enunciado .paragrafo").innerText.includes("\\n")'), false, 'parágrafo sem quebra do PDF');
  igual(await p.texto('.enunciado .comando'), 'Qual é o comando desta questão?', 'comando'); certo((await p.texto('.enunciado .fonte')).startsWith('SOBRENOME'), 'referência');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'questao-390.png'));
  await responder();
  certo(!(await p.texto('.correcao')).includes('solução comentada'), 'acerto seguro não pede explicação');
});
await item('conjunto: duas perguntas respondidas juntas e corrigidas uma a uma', async () => {
  await abrir(21);
  certo((await p.texto('.texto-comum')).includes('Texto comum'), 'texto comum');
  await marcar(21, q(21).correta); igual(await p.avaliar('document.querySelector("#conferir").disabled'), true, 'falta a segunda');
  await marcar(22, errada(22)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
  igual(await p.avaliar('[...document.querySelectorAll(".correcao")].map(c => c.innerText.includes("Certa!"))'), [true, false], 'correção por pergunta');
});
await item('explicação comentada aparece quando existe', async () => {
  await abrir(2);
  await marcar(2, errada(2)); await p.clicar('#conferir'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")');
  certo((await p.texto('.correcao')).includes('Explicação comentada da questão 2.'), 'explicação');
  certo(await p.existe('[data-treinar]'), 'atalho para treinar o assunto');
});
await item('progresso leva à próxima ação e ao treino por assunto', async () => {
  await p.avaliar('location.hash = "#progresso"'); await p.esperar('document.querySelector(".passo")');
  certo((await p.texto('h1')).includes('Seu progresso'), 'título'); certo(await p.existe('details.materia'), 'matérias');
  certo((await p.texto('#conteudo')).includes('não são nota TRI'), 'aviso de TRI mantido');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'progresso-390.png'));
  await p.avaliar('document.querySelector("details.materia").open = true'); await p.clicar('[data-treinar-materia]');
  await questaoPronta(); igual(await p.avaliar('document.querySelector("#abrir-foco").hasAttribute("data-ativo")'), true, 'foco ligado');
  certo((await p.texto('#abrir-foco')).includes(':'), 'foco no assunto');
  await p.clicar('.modos [data-modo="misturado"]'); await questaoPronta();
});
await item('revisão espaçada: o erro de ontem volta hoje com selo de revisão', async () => {
  sql('UPDATE respostas SET criada = criada - 86400');
  await p.recarregar(); await questaoPronta();
  const vencidas = await p.avaliar('painel.estudo.revisao.vencidas.length'); certo(vencidas >= 3, 'vencidas: ' + vencidas);
  certo((await p.texto('.modos [data-modo="revisao"]')).includes(String(vencidas)), 'contagem na ficha');
  igual(await hoje(), '0 de 5', 'dia novo começa do zero');
  await p.clicar('.modos [data-modo="revisao"]'); await questaoPronta();
  certo(await p.existe('.questao .selo.revisao'), 'selo de revisão');
  await responder(); igual(await p.avaliar('painel.estudo.revisao.vencidas.length'), vencidas - 1, 'revisão feita sai da fila do dia');
  await p.clicar('.modos [data-modo="misturado"]'); await questaoPronta();
});
await item('abre na hora com o que ficou guardado, mesmo com o servidor fora', async () => {
  await p.recarregar(); await questaoPronta(); const id = await idAtual();
  certo(await p.avaliar('Boolean(JSON.parse(localStorage.getItem("pu.painel.v2")).conta)'), 'painel guardado');
  certo(!(await p.avaliar('localStorage.getItem("pu.painel.v2") + localStorage.getItem("pu.questoes.v2")')).includes('"correta"'), 'sem gabarito no aparelho');
  await p.s('Network.setBlockedURLs', {urls: ['*/api/*']});
  try {
    await p.recarregar();
    await p.esperar('document.querySelector(".questao:not(.esqueleto) #conferir")', 3000, 'questão na tela sem rede');
    igual(await idAtual(), id, 'mesma questão de antes');
    await p.esperar('document.querySelector("#aviso").textContent.includes("conectar")', 4000, 'aviso de conexão');
  } finally { await p.s('Network.setBlockedURLs', {urls: []}); }
  await p.recarregar(); await questaoPronta();
});
await item('simulado: correção só no fim, retomada depois de recarregar e revisão das questões', async () => {
  await p.avaliar('location.hash = "#simulado"'); await p.clicar('#comecar');
  await p.esperar('document.querySelector(".simulado-topo")'); await questaoPronta();
  const ids = await p.avaliar('simulado.ids'); igual(ids.length, 10, 'dez questões'); certo(!ids.includes(21) && !ids.includes(22), 'sem conjuntos');
  certo(new Set(ids.slice(0, 4).map(id => q(id).area)).size === 4, 'quatro áreas nas quatro primeiras');
  for (let n = 0; n < 3; n++) { const id = await idAtual(); await marcar(id, n === 0 ? errada(id) : q(id).correta); await p.clicar('#conferir'); await p.esperar(`${trocou}(${id})`, 8000, "troca de questão"); igual(await p.existe('.alternativa[data-correcao]'), false, 'sem correção durante'); }
  await p.recarregar(); await p.esperar('document.querySelector("#continuar")');
  certo((await p.texto('#conteudo')).includes('questão 4 de 10'), 'retomada no ponto certo');
  await p.clicar('#continuar'); await questaoPronta();
  for (let n = 3; n < 9; n++) { const id = await idAtual(); await marcar(id, q(id).correta); await p.clicar('#conferir'); await p.esperar(`document.querySelector(".resultado-simulado, #tentar") || ${trocou}(${id})`, 12000, "troca de questão"); }
  // Última resposta com o servidor fora e a página recarregada no meio do envio: não pode travar nem perder a rodada.
  await dormir(600); const ultima = await idAtual(); await marcar(ultima, q(ultima).correta);
  await p.s('Network.setBlockedURLs', {urls: ['*/api/questoes/*']});
  try { await p.clicar('#conferir'); await p.esperar('document.querySelector("h1")?.innerText.includes("Corrigindo")', 5000, 'correção em andamento'); await p.recarregar(); }
  finally { await p.s('Network.setBlockedURLs', {urls: []}); }
  await p.esperar('document.querySelector(".resultado-simulado, #tentar")', 20000, 'resultado depois de recarregar');
  if (await p.existe('#tentar')) await p.clicar('#tentar');
  await p.esperar('document.querySelector(".resultado-simulado")', 12000, 'resultado');
  certo(!(await p.avaliar('localStorage.getItem("pu.simulado.v2")')).includes('enviando'), 'envio em andamento não é gravado');
  certo((await p.texto('h1')).includes('Você acertou 9 de 10'), 'placar: ' + await p.texto('h1'));
  igual(await p.avaliar('document.querySelectorAll(".linha-resultado[data-acerto=false]").length'), 1, 'uma errada');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'simulado-390.png'));
  await p.clicar('.linha-resultado[data-acerto=false] [data-rever]'); await p.esperar('document.querySelector("#voltar-resultado")');
  igual(await p.avaliar(`[...document.querySelectorAll('.alternativa[data-correcao]')].map(a => a.dataset.correcao).sort()`), ['correta', 'errada'], 'revisão marcada');
  await p.clicar('#voltar-resultado'); await p.esperar('document.querySelector(".resultado-simulado")');
});
await item('conta: meta do dia, dispositivos e saída que limpa o aparelho', async () => {
  await p.avaliar('location.hash = "#conta"'); await p.esperar('document.querySelector("[data-revogar]")');
  await p.clicar('[data-meta="3"]'); igual(await p.avaliar('JSON.parse(localStorage.getItem("pu.prefs.v1." + painel.conta.id)).meta'), 3, 'meta guardada por conta');
  certo((await p.texto('#dispositivos')).includes('este dispositivo'), 'dispositivo atual');
  // Lembrete diário: arquivo de calendário gerado no aparelho, sem pedido ao servidor.
  await p.avaliar('(() => { window.__ics = null; const original = URL.createObjectURL; URL.createObjectURL = b => { b.text().then(t => { window.__ics = t; }); return original.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; })()');
  await p.preencher('#hora-lembrete', '07:30'); await p.clicar('#criar-lembrete'); await p.esperar('window.__ics');
  const ics = await p.avaliar('window.__ics'); certo(ics.includes('RRULE:FREQ=DAILY') && /DTSTART:\d{8}T073000/.test(ics) && /DTEND:\d{8}T074000/.test(ics) && ics.includes('BEGIN:VALARM'), 'evento diário às 07:30');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'conta-390.png'));
  await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")');
  igual(await p.avaliar('[localStorage.getItem("pu.painel.v2"), localStorage.getItem("pu.questoes.v2"), localStorage.getItem("pu.simulado.v2")]'), [null, null, null], 'aparelho limpo');
  igual((await p.avaliar('fetch("/api/painel").then(r => r.status)')), 401, 'sessão encerrada no servidor');
});
await item('dados e segurança abre sem sessão e simulador de nota continua funcionando', async () => {
  await p.avaliar('location.hash = "#privacidade"'); await p.esperar('document.querySelector("h1")?.innerText.includes("Seus dados")');
  certo((await p.texto('#conteudo')).includes('Chutei'), 'texto atualizado');
  await cadastrar('Segunda'); await p.avaliar('location.hash = "#nota"'); await p.esperar('document.querySelector(".simulador")');
  certo(await p.semRolagemLateral(), 'simulador sem rolagem lateral');
  // Lista do Sisu dentro do PU: o servidor entrega pesos-sisu.js e o curso escolhido preenche pesos, corte e edição.
  await p.preencher('#sisu-0', 'medicina ufscar'); await p.esperar('document.querySelector("#sisu-lista-0 button")', 8000, 'busca do Sisu');
  await p.avaliar(`[...document.querySelectorAll('#sisu-lista-0 button')].find(b => b.textContent.startsWith('MEDICINA ')).click()`);
  await p.esperar('document.querySelector("#sisu-modalidade-0")');
  igual(await p.avaliar(`[document.querySelector('#peso-0-natureza').value, document.querySelector('#corte-0').value, document.querySelector('#edicao-0').value]`), ['2', '816,55', 'Sisu 2026, chamada regular'], 'curso do Sisu preenchido');
  certo((await p.texto('#sisu-escolhido-0')).includes('muda a cada edição'), 'aviso de que o corte muda');
  certo(await p.semRolagemLateral(), 'simulador com o curso escolhido sem rolagem lateral');
  await p.clicar('.limpar-sisu');
});
await item('teclado no computador: letra marca, Enter confere e segue', async () => {
  await p.tamanho(1280, 900); await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  const id = await idAtual(); await p.tecla('abcde'[q(id).correta]);
  igual(await p.avaliar(`document.querySelector('input[name="alternativa-${id}"]:checked')?.value`), String(q(id).correta), 'letra marcou');
  await p.tecla('Enter'); await p.esperar('document.querySelector("#proxima")');
  await p.avaliar('document.activeElement.blur()'); await p.tecla('Enter'); await p.esperar(`${trocou}(${id})`, 8000, "troca de questão");
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'estudar-1280.png'));
  certo(await p.semRolagemLateral(), 'sem rolagem lateral');
});
await item('telas de estudo sem rolagem lateral em 320, 768 e 390', async () => {
  for (const largura of [320, 768, 390]) { await p.tamanho(largura, 844); await dormir(120); for (const destino of ['#estudar', '#progresso', '#diagnostico', '#simulado', '#conta']) { await p.avaliar(`location.hash = "${destino}"`); await dormir(250); certo(await p.semRolagemLateral(), `rolagem lateral em ${destino} a ${largura}`); } }
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  await dormir(400);
  const medida = await p.avaliar('(() => { const b = document.querySelector(".barra-acao").getBoundingClientRect(), m = document.querySelector("#menu").getBoundingClientRect(); return {barra: Math.round(b.bottom), menu: Math.round(m.top), janela: innerHeight, rolagem: Math.round(scrollY)}; })()');
  certo(medida.barra <= medida.menu + 1, 'barra de ação acima do menu: ' + JSON.stringify(medida));
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'estudar-390.png'), false);
});
await item('telas de estudo sem faixa que corre e sem movimento acima de 0,4 s', async () => {
  for (const destino of ['#estudar', '#progresso', '#diagnostico', '#simulado', '#conta']) {
    await p.avaliar(`location.hash = "${destino}"`); await dormir(250);
    igual(await p.avaliar('Boolean(document.querySelector(".faixa-corre, .selos-cartaz"))'), false, 'faixa ou selos em ' + destino);
  }
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  const tempos = await p.avaliar(`[...document.querySelectorAll("#conteudo > *, .alternativa, .barra-acao button")].flatMap(e => { const c = getComputedStyle(e); return [...c.animationDuration.split(","), ...c.transitionDuration.split(",")].map(t => parseFloat(t) * (t.trim().endsWith("ms") ? 0.001 : 1)); })`);
  certo(Math.max(...tempos) <= 0.4, 'movimento mais longo: ' + Math.max(...tempos) + ' s');
  igual(await p.avaliar('Boolean(document.querySelector(".questao .vira"))'), false, 'rótulo que vira fora da folha da questão');
});
// Telas de dentro na direção de 14/11/2026 (frente dentro): passagem com faixa da cor da tela, onda, título de cartaz em Bricolage,
// selo e ilustração; Estudar e a folha da questão contidas, só com a Atkinson. Substitui o item de 12/11 (areia, serifada e selo em imagem).
const TONS = {'#progresso': 'mar', '#diagnostico': 'goiaba', '#simulado': 'boia', '#nota': 'sol', '#conta': 'ipe', '#privacidade': 'mar'};
const leituraDaTela = () => p.avaliar(`(() => {
  const c = (e, pseudo) => getComputedStyle(e, pseudo);
  const visiveis = [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const familias = new Set(visiveis.map(e => c(e).fontFamily.split(',')[0].trim().replace(/"/g, '')));
  const faixa = document.querySelector('#conteudo > .cabeca, .simulador > h1'); const f = faixa && c(faixa, '::before');
  const titulo = document.querySelector('#conteudo > .cabeca h1, .simulador > h1');
  const selo = document.querySelector('.cabeca .selo-tela');
  const cena = document.querySelector('#conteudo .ilustracao');
  return {familias: [...familias].sort(), tom: document.querySelector('#conteudo').dataset.tom || null, topo: c(document.querySelector('.topo')).borderBottomColor,
    faixa: f && f.backgroundColor, larguraFaixa: Boolean(f) && parseFloat(f.width) >= innerWidth - 20, onda: Boolean(f) && f.maskImage.includes('data:image/svg'),
    titulo: titulo && [c(titulo).fontFamily.split(',')[0].replace(/"/g, ''), c(titulo).fontWeight],
    selo: selo ? [selo.getAttribute('aria-hidden'), parseFloat(c(selo).animationDuration) <= 0.4] : titulo && c(titulo, '::after').backgroundImage.startsWith('url("data:image/svg') ? ['css', true] : null,
    cena: cena && {nome: cena.dataset.cena, imagem: c(cena).backgroundImage.split('/ilustracoes/')[1].split('"')[0], largura: Math.round(cena.getBoundingClientRect().width), altura: Math.round(cena.getBoundingClientRect().height),
      leitura: cena.getAttribute('role') === 'img' ? cena.getAttribute('aria-label') : cena.getAttribute('aria-hidden') === 'true' ? 'escondida' : 'sem regra'},
    naQuestao: [...document.querySelectorAll('.questao .selo-tela, .questao .ilustracao, .questao [data-tom], .questao .cabeca')].length + (document.querySelector('.questao')?.closest('[data-tom]') ? 1 : 0),
    corre: Boolean(document.querySelector('.faixa-corre')), lateral: document.documentElement.scrollWidth <= document.documentElement.clientWidth};
})()`);
await item('telas de dentro de 14/11: faixa da cor de cada tela com onda, título de cartaz, selo e ilustração; Estudar e a folha contidas', async () => {
  const TEXTO = 'rgb(47, 52, 55)'; const FAIXAS = {mar: 'rgb(227, 233, 255)', boia: 'rgb(255, 233, 222)', sol: 'rgb(255, 243, 204)', ipe: 'rgb(238, 231, 255)', goiaba: 'rgb(255, 229, 238)'};
  for (const largura of [390, 1280]) {
    await p.tamanho(largura, 900); await dormir(120);
    for (const destino of ['#estudar', '#progresso', '#diagnostico', '#simulado', '#nota', '#conta', '#privacidade']) {
      await p.avaliar(`location.hash = "${destino}"`); await dormir(450);
      if (destino === '#estudar') await questaoPronta();
      const m = await leituraDaTela();
      igual(m.topo, TEXTO, `contorno do topo em ${destino}`); igual(m.corre, false, `sem faixa que corre em ${destino}`); igual(m.lateral, true, `sem rolagem lateral em ${destino} a ${largura}`);
      if (destino === '#estudar') {
        igual(m.familias, ['Atkinson Hyperlegible Next'], `Estudar só com a Atkinson a ${largura}`);
        igual([m.tom, m.faixa, m.selo, m.cena], [null, null, null, null], 'Estudar sem cor de decoração, selo nem ilustração'); igual(m.naQuestao, 0, 'folha da questão sem decoração');
        continue;
      }
      igual(m.familias, ['Atkinson Hyperlegible Next', 'Bricolage Grotesque'], `duas fontes em ${destino} a ${largura}`);
      igual(m.tom, TONS[destino] === 'mar' && destino === '#progresso' ? m.tom : TONS[destino], `cor da tela ${destino}`);
      igual(m.faixa, FAIXAS[m.tom], `faixa clara da cor da tela em ${destino}`); igual([m.larguraFaixa, m.onda], [true, true], `faixa na largura toda com base em onda em ${destino} a ${largura}`);
      igual(m.titulo, ['Bricolage Grotesque', '800'], `título de cartaz em ${destino}`);
      igual(m.selo, destino === '#nota' ? ['css', true] : ['true', true], `selo fora da leitura, assentando em até 0,4 s, em ${destino}`);
      if (m.cena) {
        igual(m.cena.imagem, m.cena.nome + '.webp', `versão diurna da ilustração em ${destino}`);
        igual([m.cena.largura, m.cena.altura], largura < 800 ? [120, 120] : [160, 160], `tamanho reservado da ilustração em ${destino} a ${largura}`);
        certo(m.cena.leitura !== 'sem regra', `ilustração com texto ou escondida do leitor de tela em ${destino}`);
      }
    }
  }
  // As cenas que cada tela deve ter (o progresso escolhe pelo momento do dia).
  await p.avaliar('location.hash = "#conta"'); await dormir(400); igual((await leituraDaTela()).cena.nome, 'configuracoes', 'lanterna na conta, perto do tema');
  await p.avaliar('location.hash = "#simulado"'); await dormir(400); igual((await leituraDaTela()).cena.nome, 'simulado', 'cronômetro no simulado');
  await p.avaliar('location.hash = "#progresso"'); await dormir(400);
  const progresso = await leituraDaTela(); igual(progresso.cena.leitura, 'escondida', 'ilustração do progresso só acompanha: fora da leitura de tela');
  igual(progresso.cena.nome, await p.avaliar('painel.progresso.total ? (painel.estudo.hoje.respostas ? (prefs.alvo && prefs.alvo.bloco === false && painel.estudo.hoje.respostas >= prefs.meta ? "encerrar-por-hoje" : "revisao") : "inicio-do-dia") : "progresso-vazio"'), 'cena do progresso pelo momento do dia');
  // Pegadas da semana: sete dias, pata cheia no dia estudado, traço no dia sem estudo, nome do dia para o leitor de tela.
  const pegadas = await p.avaliar(`[...document.querySelectorAll('.pegadas-semana li')].map(li => [li.hasAttribute('data-feito'), getComputedStyle(li.querySelector('.pe')).maskImage.includes('data:image/svg'), getComputedStyle(li.querySelector('.pe'), '::before').content !== 'none', li.querySelector('.oculto').textContent.split(': ')[1]])`);
  igual(pegadas.length, 7, 'sete dias');
  for (const [feito, pata, traco, texto] of pegadas) igual([pata, traco, texto], feito ? [true, false, 'estudado'] : [false, true, 'sem estudo'], 'pegada ou traço por dia');
  igual(await p.avaliar('painel.estudo.semana.filter(n => n > 0).length'), pegadas.filter(([feito]) => feito).length, 'pegadas iguais aos dias estudados');
  // Arquivo servido pelo próprio servidor, como imagem.
  const arquivo = await p.avaliar('fetch("ilustracoes/revisao-noite.webp").then(r => [r.status, r.headers.get("content-type")])');
  igual(arquivo, [200, 'image/webp'], 'ilustração servida pelo servidor da aplicação');
  // Movimento reduzido: o selo não anima.
  await p.s('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
  try { await dormir(100); igual(await p.avaliar('getComputedStyle(document.querySelector(".cabeca .selo-tela")).animationName'), 'none', 'selo parado com movimento reduzido'); }
  finally { await p.s('Emulation.setEmulatedMedia', {features: []}); }
  await p.tamanho(390, 844); await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
});
await item('duas contas não se misturam', async () => {
  igual(sql("SELECT COUNT(*) FROM respostas r JOIN contas c ON c.id=r.conta WHERE c.nome='Segunda'")[0][0], 1, 'respostas da segunda conta');
  igual(await p.avaliar('painel.progresso.total'), 1, 'painel da segunda conta');
});
await item('dia de estudo segue o horário de Brasília em qualquer fuso do aparelho', async () => {
  await p.s('Emulation.setTimezoneOverride', {timezoneId: 'Asia/Tokyo'});
  try {
    igual(await p.avaliar('FORMATO_DIA.format(new Date("2026-11-13T02:30:00Z"))'), '2026-11-12', 'data em Brasília');
    igual(await p.avaliar('diaDaSemana("2026-11-12")'), 3, 'quinta-feira');
    igual(await p.avaliar('hojeLocal()'), await p.avaliar('painel.estudo.data'), 'mesmo dia do servidor');
    // Painel recém-chegado do servidor nunca é zerado pelo relógio do aparelho; só o guardado envelhece.
    igual(await p.avaliar('normalizar({estudo: {data: "2000-01-01", hoje: {respostas: 4, acertos: 2}, semana: [4,0,0,0,0,0,0], diaDaSemana: 0, revisao: {vencidas: [], caderno: 0}}}).estudo.hoje.respostas'), 4, 'dado do servidor preservado');
    igual(await p.avaliar('normalizar({estudo: {data: "2000-01-01", hoje: {respostas: 4, acertos: 2}, semana: [4,0,0,0,0,0,0], diaDaSemana: 0, revisao: {vencidas: [], caderno: 0}}}, true).estudo.hoje.respostas'), 0, 'painel guardado vira o dia');
  } finally { await p.s('Emulation.setTimezoneOverride', {timezoneId: ''}); await p.s('Emulation.setTimezoneOverride', {timezoneId: FUSO_DE_DIA}); }
});
await item('painel pedido antes de uma resposta não sobrescreve o resultado dela', async () => {
  const antes = await p.avaliar('painel.progresso.total');
  await p.avaliar('(async () => { const pedido = atualizar(); aplicarResultado({progresso: {total: 77, acertos: 1}}); await pedido; })()');
  igual(await p.avaliar('painel.progresso.total'), antes, 'painel velho descartado e pedido de novo');
});
// ---------- Tema (automático, diurno, noturno, fuso) e sons de acerto e erro (frente funcoes, 14/11/2026) ----------
const PRETO = 'rgb(0, 0, 0)'; const BRANCO = 'rgb(255, 255, 255)';
const fundoDaPagina = () => p.avaliar('getComputedStyle(document.documentElement).backgroundColor');
const temaNaPagina = () => p.avaliar('document.documentElement.dataset.tema ?? null');
const escolherTema = async valor => { await p.clicar(`input[name="tema"][value="${valor}"]`); await p.esperar(`prefs.tema === "${valor}"`, 4000, 'tema ' + valor); };
const abrirConta = async () => { await p.avaliar('location.hash = "#conta"'); await p.esperar('document.querySelector("#fuso optgroup[data-outros]") && document.querySelector("#sons")', 8000, 'tela da conta com a lista de fusos'); };
const seta = async key => { for (const type of ['keyDown', 'keyUp']) await p.s('Input.dispatchKeyEvent', {type, key, code: key, windowsVirtualKeyCode: {ArrowLeft: 37, ArrowRight: 39}[key]}); };
const trocarFuso = async fuso => { await p.s('Emulation.setTimezoneOverride', {timezoneId: ''}).catch(() => {}); await p.s('Emulation.setTimezoneOverride', {timezoneId: fuso}); };
// Relógio simulado: só o Date da página anda deslocado; os temporizadores continuam os de verdade.
const relogioFalso = iso => p.avaliar(`(() => { const Real = window.__DataReal || Date; window.__DataReal = Real; const desvio = Date.parse(${JSON.stringify(iso)}) - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + desvio); } static now() { return Real.now() + desvio; } }; })()`);
const relogioReal = () => p.avaliar('(() => { if (window.__DataReal) { window.Date = window.__DataReal; delete window.__DataReal; } })()');
// Depois de recarregar, qualquer tela de dentro desenhada serve (a página recarrega no endereço em que estava).
const estudoPronto = () => p.esperar('!document.body.classList.contains("sem-sessao") && document.querySelector("#conteudo").childElementCount && !document.querySelector(".espera")', 8000, 'tela de dentro');
const escolherFuso = fuso => p.avaliar(`(() => { const s = document.querySelector("#fuso"); s.value = ${JSON.stringify(fuso)}; s.dispatchEvent(new Event("change", {bubbles: true})); return prefs.fuso; })()`);

await item('mascote: grade com os 12 bichinhos, escolha salva na conta, no menu e no cabeçalho, sem envio de arquivo', async () => {
  await abrirConta();
  igual(await p.avaliar('document.querySelectorAll("[data-mascote]").length'), 12, 'doze mascotes');
  igual(await p.avaliar('document.querySelectorAll("input[type=file]").length'), 0, 'sem envio de arquivo');
  igual(await p.avaliar('prefs.mascote'), null, 'sem escolha no começo');
  igual(await p.avaliar('document.querySelector("#menu a[href=\\"#conta\\"] svg")?.hasAttribute("hidden")'), false, 'ícone padrão no menu');
  await p.clicar('[data-mascote=tucano]');
  igual(await p.avaliar('prefs.mascote'), 'tucano', 'escolha guardada nas preferências');
  igual(await p.avaliar('document.querySelector("[data-mascote=tucano]").getAttribute("aria-pressed")'), 'true', 'botão marcado');
  certo(await p.avaliar('document.querySelector("#foto-conta img.mascote-conta")?.src.endsWith("mascote-tucano.svg")'), 'foto no cabeçalho da conta');
  certo(await p.avaliar('document.querySelector("#menu a[href=\\"#conta\\"] img.mascote-menu")?.src.endsWith("mascote-tucano.svg")'), 'foto no menu');
  igual(await p.avaliar('getComputedStyle(document.querySelector("#menu a[href=\\"#conta\\"] svg")).display'), 'none', 'ícone padrão some quando há foto');
  certo(await p.avaliar('[...document.querySelectorAll(".mascote-opcao img, .mascote-menu, .mascote-conta")].every(i => i.complete && i.naturalWidth > 0)'), 'todos os SVG carregaram');
  certo(await p.semRolagemLateral(), 'sem rolagem lateral na conta com a grade');
  if (CAPTURAS) { await p.captura(path.join(CAPTURAS, 'mascote-conta-390.png')); await p.tamanho(1440, 900); await dormir(300); await p.captura(path.join(CAPTURAS, 'mascote-conta-1440.png')); await p.tamanho(390, 844); await dormir(300); }
  await p.recarregar(); await estudoPronto(); await abrirConta();
  igual(await p.avaliar('prefs.mascote'), 'tucano', 'escolha volta depois de recarregar');
  certo(await p.avaliar('document.querySelector("#menu a[href=\\"#conta\\"] img.mascote-menu")?.dataset.id === "tucano"'), 'menu com a foto depois de recarregar');
  await p.avaliar('localStorage.setItem(chavePrefs(), JSON.stringify({...prefs, mascote: "<img src=x onerror=alert(1)>"}))'); await p.recarregar(); await estudoPronto();
  igual(await p.avaliar('prefs.mascote'), null, 'valor fora da lista é descartado');
  await abrirConta(); await p.clicar('[data-mascote=sapo]'); await p.clicar('#sem-mascote');
  igual(await p.avaliar('prefs.mascote'), null, 'volta ao ícone padrão'); igual(await p.avaliar('document.querySelectorAll(".mascote-menu").length'), 0, 'menu sem foto');
});
await item('tema: padrão automático, fuso detectado do navegador e, sem ele, o relógio do aparelho', async () => {
  await abrirConta();
  igual(await p.avaliar('prefs.tema'), 'automatico', 'padrão');
  igual(await p.avaliar('document.querySelector("input[name=tema]:checked").value'), 'automatico', 'opção marcada');
  igual(await p.avaliar('document.querySelector("#bloco-fuso").hidden'), false, 'fuso visível no automático');
  igual(await p.avaliar('fusoDoNavegador()'), FUSO_DE_DIA, 'fuso do navegador');
  igual(await p.avaliar('document.querySelector("#fuso").value'), '', 'segue o do navegador');
  certo((await p.texto('#fuso option')).includes(FUSO_DE_DIA.replace(/_/g, ' ')), 'primeira opção com o fuso detectado');
  certo(new RegExp(`^Agora são \\d{2}:\\d{2} em ${FUSO_DE_DIA.replace(/_/g, ' ').replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')} \\(UTC`).test(await p.texto('#hora-fuso')), 'hora no fuso: ' + await p.texto('#hora-fuso'));
  igual(await temaNaPagina(), 'diurno', 'dia no fuso do teste');
  await trocarFuso('Asia/Tokyo');
  try { igual(await p.avaliar('fusoDoNavegador()'), 'Asia/Tokyo', 'Tóquio detectado'); } finally { await trocarFuso(FUSO_DE_DIA); }
  const semFuso = await p.avaliar(`(() => { const original = Intl.DateTimeFormat.prototype.resolvedOptions;
    Intl.DateTimeFormat.prototype.resolvedOptions = function () { return {...original.call(this), timeZone: undefined}; };
    try { const agora = new Date(); return {fuso: fusoDoNavegador(), hora: horaNoFuso(fusoDoNavegador(), agora).hora === agora.getHours(), opcao: opcoesDeFuso().includes("Relógio deste aparelho")}; }
    finally { Intl.DateTimeFormat.prototype.resolvedOptions = original; } })()`);
  igual(semFuso, {fuso: '', hora: true, opcao: true}, 'relógio do aparelho');
  const custo = await p.avaliar('(() => { const t = performance.now(); opcoesDeFuso(); return performance.now() - t; })()');
  certo(custo < 20, 'lista curta de fusos em menos de 20 ms, veio ' + custo.toFixed(1));
  igual(await p.avaliar(`(() => { prefs.fuso = 'Asia/Tokyo'; verConta(); const s = document.querySelector('#fuso'); const antes = s.value; completarFusos(s); const r = [antes, s.value, s.querySelectorAll('option[value="Asia/Tokyo"]').length]; prefs.fuso = ''; verConta(); return r; })()`), ['Asia/Tokyo', 'Asia/Tokyo', 1], 'fuso escolhido mantido ao completar a lista');
});
await item('tema: noturno pinta o fundo de preto e diurno de branco; fuso só no automático; teclado e leitor de tela', async () => {
  await abrirConta(); await escolherTema('noturno');
  igual(await temaNaPagina(), 'noturno', 'tema'); igual(await fundoDaPagina(), PRETO, 'fundo preto');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".topo")).backgroundColor'), PRETO, 'topo preto');
  igual(await p.avaliar('getComputedStyle(document.documentElement).colorScheme'), 'dark', 'color-scheme escuro');
  igual(await p.avaliar('document.querySelector("meta[name=theme-color]").content'), '#000000', 'theme-color');
  igual(await p.avaliar('document.querySelector("#bloco-fuso").hidden'), true, 'fuso escondido no noturno');
  await escolherTema('diurno');
  igual(await fundoDaPagina(), BRANCO, 'fundo branco'); igual(await p.avaliar('getComputedStyle(document.documentElement).colorScheme'), 'light', 'color-scheme claro');
  igual(await p.avaliar('document.querySelector("meta[name=theme-color]").content'), '#FFFFFF', 'theme-color diurno');
  igual(await p.avaliar('document.querySelector("#bloco-fuso").hidden'), true, 'fuso escondido no diurno');
  // Grupo de rádio: as setas trocam a opção e o tema entra na hora.
  await p.avaliar('document.querySelector("input[name=tema]:checked").focus()'); await seta('ArrowRight');
  await p.esperar('prefs.tema === "noturno"', 3000, 'seta para a direita'); igual(await fundoDaPagina(), PRETO, 'noturno pelo teclado');
  await seta('ArrowLeft'); await seta('ArrowLeft'); await p.esperar('prefs.tema === "automatico"', 3000, 'setas para a esquerda');
  igual(await p.avaliar('document.querySelector("#bloco-fuso").hidden'), false, 'fuso de volta no automático');
  igual(await nomeAcessivel('.escolha-tema'), 'Tema', 'grupo com nome'); igual(await nomeAcessivel('input[name="tema"][value="noturno"]'), 'Noturno', 'opção com nome');
  igual(await nomeAcessivel('#fuso'), 'Fuso horário', 'seletor de fuso com nome');
  igual(await nomeAcessivel('#sons'), 'Sons de acerto e erro', 'interruptor com nome');
  igual(await p.avaliar('[document.querySelector("#sons").getAttribute("role"), document.querySelector("#sons").getAttribute("aria-checked")]'), ['switch', 'true'], 'interruptor ligado por padrão');
  certo(await p.semRolagemLateral(), 'sem rolagem lateral');
});
await item('tema automático: relógio simulado ao meio-dia e às 22h em dois fusos, troca na virada sem recarregar', async () => {
  await abrirConta();
  try {
    for (const [fuso, instante, esperado, hora] of [['America/Sao_Paulo', '2026-11-14T15:00:00Z', 'diurno', '12:00'], ['America/Sao_Paulo', '2026-11-15T01:00:00Z', 'noturno', '22:00'], ['Asia/Tokyo', '2026-11-14T03:00:00Z', 'diurno', '12:00'], ['Asia/Tokyo', '2026-11-14T13:00:00Z', 'noturno', '22:00']]) {
      igual(await escolherFuso(fuso), fuso, 'fuso escolhido'); await relogioFalso(instante); await p.avaliar('(aplicarTema(), mostrarHoraDoFuso())');
      igual(await temaNaPagina(), esperado, `${fuso} às ${hora}`); igual(await fundoDaPagina(), esperado === 'diurno' ? BRANCO : PRETO, `cor em ${fuso} às ${hora}`);
      certo((await p.texto('#hora-fuso')).startsWith(`Agora são ${hora} em ${fuso.replace(/_/g, ' ')}`), 'hora mostrada: ' + await p.texto('#hora-fuso'));
    }
    // Virada das 18h em São Paulo: a página não recarrega e o tema troca sozinho.
    await escolherFuso('America/Sao_Paulo'); await p.avaliar('window.__semRecarregar = 1');
    await relogioFalso('2026-11-14T20:59:58.500Z'); await p.avaliar('aplicarTema()'); igual(await temaNaPagina(), 'diurno', 'antes das 18h');
    await p.esperar('document.documentElement.dataset.tema === "noturno"', 4000, 'troca às 18h');
    igual(await p.avaliar('window.__semRecarregar'), 1, 'sem recarregar'); certo((await p.texto('#hora-fuso')).startsWith('Agora são 18:00'), 'hora atualizada na virada');
    // Aba que volta a ficar visível confere de novo (o temporizador pode ter dormido com o aparelho).
    await relogioFalso('2026-11-14T15:00:00Z'); await p.avaliar('(clearTimeout(relogioTema), document.dispatchEvent(new Event("visibilitychange")))');
    igual(await temaNaPagina(), 'diurno', 'conferido ao voltar para a aba');
  } finally { await relogioReal(); await escolherFuso(''); await p.avaliar('aplicarTema()'); }
  igual(await p.avaliar('prefs.fuso'), '', 'volta ao fuso do navegador');
});
// Limites exatos da regra de Dominique (claro das 6h às 18h, escuro fora disso) e a virada das 6h sem recarregar.
await item('tema automático: limites 5:59, 6:00, 17:59 e 18:00 e troca às 6h sem recarregar', async () => {
  await abrirConta(); await escolherTema('automatico');
  try {
    await escolherFuso('America/Sao_Paulo');
    for (const [instante, esperado, hora] of [['2026-11-14T08:59:00Z', 'noturno', '05:59'], ['2026-11-14T09:00:00Z', 'diurno', '06:00'], ['2026-11-14T20:59:00Z', 'diurno', '17:59'], ['2026-11-14T21:00:00Z', 'noturno', '18:00'], ['2026-11-14T03:00:00Z', 'noturno', '00:00']]) {
      igual(await p.avaliar(`temaEmVigor(new Date(${JSON.stringify(instante)}))`), esperado, `São Paulo às ${hora}`);
    }
    await p.avaliar('window.__semRecarregar = 2');
    await relogioFalso('2026-11-14T08:59:58.500Z'); await p.avaliar('aplicarTema()'); igual(await temaNaPagina(), 'noturno', 'antes das 6h');
    await p.esperar('document.documentElement.dataset.tema === "diurno"', 4000, 'troca às 6h');
    igual(await p.avaliar('window.__semRecarregar'), 2, 'sem recarregar'); igual(await fundoDaPagina(), BRANCO, 'fundo branco às 6h');
    // A escolha fica guardada na conta: "automatico" no armazenamento do navegador.
    igual(await p.avaliar('JSON.parse(localStorage.getItem("pu.prefs.v1." + painel.conta.id)).tema'), 'automatico', 'automático guardado');
  } finally { await relogioReal(); await escolherFuso(''); await p.avaliar('aplicarTema()'); }
});
let atrasarApp = false;
p.aoEvento('Fetch.requestPaused', async ({requestId, request}) => {
  if (!atrasarApp || !/\/app\.js(\?|$)/.test(request.url)) return;
  await dormir(400); await p.s('Fetch.continueRequest', {requestId}).catch(() => {});
});
await item('tema: preferência guardada por conta, entra antes do primeiro quadro e a entrada fica sem tema', async () => {
  await abrirConta(); await escolherTema('noturno');
  igual(await p.avaliar('JSON.parse(localStorage.getItem("pu.prefs.v1." + painel.conta.id)).tema'), 'noturno', 'guardada por conta');
  const {identifier} = await p.s('Page.addScriptToEvaluateOnNewDocument', {source: `(() => {
    const registrar = nome => { if (window[nome]) return; const raiz = document.documentElement; window[nome] = {tema: raiz.dataset.tema || null, fundo: raiz.isConnected ? getComputedStyle(raiz).backgroundColor : null}; };
    requestAnimationFrame(() => { registrar('__primeiroQuadro'); window.__appNoPrimeiroQuadro = typeof window.aplicarTema; });
    new MutationObserver(() => { const c = document.querySelector('#conteudo'); if (c && [...c.children].some(x => !x.matches('.entrada[data-estatica]'))) registrar('__primeiraTela'); }).observe(document, {childList: true, subtree: true});
  })()`});
  // O app.js chega 400 ms depois do resto: o navegador desenha antes dele, como numa rede lenta. Sem atraso o quadro sem
  // app.js só acontecia em 3 de 40 recargas e o item oscilava; o tema-inicial.js (síncrono no <head>) cobre esse quadro.
  atrasarApp = true; await p.s('Fetch.enable', {patterns: [{urlPattern: '*/app.js*'}]});
  try { await p.recarregar(); await estudoPronto(); } finally { await p.s('Fetch.disable'); atrasarApp = false; await p.s('Page.removeScriptToEvaluateOnNewDocument', {identifier}); }
  igual(await p.avaliar('window.__appNoPrimeiroQuadro'), 'undefined', 'primeiro quadro desenhado antes do app.js');
  igual(await p.avaliar('window.__primeiraTela'), {tema: 'noturno', fundo: PRETO}, 'primeira tela de dentro já no noturno');
  igual(await p.avaliar('window.__primeiroQuadro'), {tema: 'noturno', fundo: PRETO}, 'primeiro quadro sem clarão');
  igual(await temaNaPagina(), 'noturno', 'persiste ao recarregar');
  await abrirConta(); await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")');
  igual(await temaNaPagina(), null, 'entrada sem tema'); igual(await p.avaliar('getComputedStyle(document.documentElement).colorScheme'), 'light', 'entrada clara');
  igual(await p.avaliar('getComputedStyle(document.querySelector(".faixa-papel")).backgroundColor'), BRANCO, 'faixa da entrada igual');
  igual(await p.avaliar('document.querySelector("meta[name=theme-color]").content'), '#FFFFFF', 'theme-color da entrada (o do index.html, branco pela identidade de 14/11)');
  await cadastrar('Terceira');
  igual(await p.avaliar('prefs.tema'), 'automatico', 'conta nova no padrão'); igual(await temaNaPagina(), 'diurno', 'conta nova no automático de dia');
  await abrirConta(); await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")');
  await p.preencher('#email', 'segunda@example.com'); await p.preencher('#senha', 'Senha longa de teste 123!'); await p.clicar('#acesso button[type=submit]'); await estudoPronto();
  igual(await p.avaliar('prefs.tema'), 'noturno', 'a outra conta volta no noturno'); igual(await temaNaPagina(), 'noturno', 'noturno de volta');
});
// Contraste medido no próprio Chrome: pares por variável e varredura de todo texto visível de cada tela.
const PARES_NOTURNO = [
  ...['--fundo', '--painel', '--cartao', '--folha', '--barra', '--suave', '--verde-fundo', '--vermelho-fundo', '--amarelo-fundo', '--azul-fundo'].flatMap(f => [['--texto', f], ['--secundario', f]]),
  ['--texto-invertido', '--destaque'], ['--texto-invertido', '--destaque-passar'], ['--texto-invertido', '--texto'], ['--texto-invertido', '--esperando'],
  ['--texto-acerto', '--verde-fundo'], ['--texto-engano', '--vermelho-fundo'], ['--texto-dica', '--azul-fundo'], ['--texto-revisao', '--amarelo-fundo'],
  ['--verde', '--verde-fundo'], ['--vermelho', '--vermelho-fundo'], ['--verde', '--fundo'], ['--vermelho', '--fundo'], ['--azul', '--fundo'],
  ['--texto-sobre-cor', '--verde'], ['--texto-sobre-cor', '--vermelho'],
  ['--foco', '--fundo'], ['--foco', '--folha'], ['--foco', '--cartao'], ['--foco', '--suave'],
  ['--texto', '--fundo'], ['--linha', '--fundo'], ['--linha', '--folha'], ['--fio', '--fundo'], ['--fio', '--folha'], ['--fio', '--cartao'], ['--divisa', '--folha'],
  ['--verde', '--folha'], ['--vermelho', '--folha'], ['--amarelo', '--folha'], ['--amarelo', '--cartao']
];
// No diurno só os pares em que há texto (ou o contorno de foco); as linhas decorativas não entram na conta de 4,5:1.
const PARES_DIURNO = PARES_NOTURNO.filter(([a, b]) => !['--linha', '--fio', '--divisa'].includes(a));
const CONTA_CONTRASTE = `const cor = t => (t.match(/[\\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return Math.round((x + 0.05) / (y + 0.05) * 100) / 100; };`;
const varrerContraste = () => p.avaliar(`(() => { ${CONTA_CONTRASTE}
  const fundo = e => { for (let x = e; x; x = x.parentElement) { const v = cor(getComputedStyle(x).backgroundColor); if (v.length === 3 || v[3] > 0.5) return v.slice(0, 3); } return [255, 255, 255]; };
  const fracos = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length || e.closest('.oculto, [hidden], button:disabled, option, optgroup, script, style')) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const c = getComputedStyle(e); if (c.visibility !== 'visible' || Number(c.opacity) < 1) continue;
    const r = razao(cor(c.color).slice(0, 3), fundo(e));
    if (r < 4.5) fracos.push(e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '" ' + r);
  }
  return fracos; })()`);
await item('tema noturno: contraste AA (4,5:1) em todo par de texto e fundo, com acerto, erro, foco e bordas', async () => {
  igual(await temaNaPagina(), 'noturno', 'no noturno');
  const medidas = await p.avaliar(`(() => { ${CONTA_CONTRASTE}
    const sonda = document.createElement('span'); document.body.append(sonda);
    const rgb = v => { sonda.style.color = 'var(' + v + ')'; return cor(getComputedStyle(sonda).color).slice(0, 3); };
    const r = ${JSON.stringify(PARES_NOTURNO)}.map(([a, b]) => [a, b, razao(rgb(a), rgb(b))]); sonda.remove(); return r; })()`);
  igual(medidas.filter(([, , v]) => v < 4.5), [], 'pares abaixo de 4,5:1');
  certo(medidas.length === PARES_NOTURNO.length, 'todos os pares medidos');
  // Questão corrigida com erro (certa e escolhida marcadas), depois com acerto, e as telas de passagem.
  await p.avaliar('location.hash = "#estudar"'); await abrir(9); await marcar(9, errada(9)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#ver-resposta")');
  igual(await varrerContraste(), [], 'segunda tentativa'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")'); await dormir(450);
  igual(await varrerContraste(), [], 'questão corrigida com erro');
  await abrir(10); await marcar(10, q(10).correta); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")'); await dormir(450);
  igual(await varrerContraste(), [], 'questão corrigida com acerto');
  for (const destino of ['#progresso', '#simulado', '#nota', '#conta', '#privacidade']) { await p.avaliar(`location.hash = "${destino}"`); await dormir(500); igual(await varrerContraste(), [], 'texto em ' + destino); }
  await abrirConta(); await p.avaliar('document.querySelector("input[name=tema]:checked").focus()'); await seta('ArrowRight'); await seta('ArrowLeft');
  const foco = await p.avaliar(`(() => { ${CONTA_CONTRASTE} const e = document.querySelector('.opcao-tema:has(input:focus-visible)'); if (!e) return null; const c = getComputedStyle(e); return [c.outlineStyle, razao(cor(c.outlineColor), cor(getComputedStyle(document.documentElement).backgroundColor))]; })()`);
  certo(foco && foco[0] === 'solid' && foco[1] >= 4.5, 'contorno de foco visível e com contraste: ' + JSON.stringify(foco));
  await escolherTema('noturno');
});
// O mesmo teste de contraste no diurno: o automático usa os dois temas, então os dois precisam passar.
await item('tema diurno: contraste AA (4,5:1) em todo par de texto e fundo e nas telas de dentro', async () => {
  await abrirConta(); await escolherTema('diurno');
  try {
    igual(await temaNaPagina(), 'diurno', 'no diurno');
    const medidas = await p.avaliar(`(() => { ${CONTA_CONTRASTE}
      const sonda = document.createElement('span'); document.body.append(sonda);
      const rgb = v => { sonda.style.color = 'var(' + v + ')'; return cor(getComputedStyle(sonda).color).slice(0, 3); };
      const r = ${JSON.stringify(PARES_DIURNO)}.map(([a, b]) => [a, b, razao(rgb(a), rgb(b))]); sonda.remove(); return r; })()`);
    igual(medidas.filter(([, , v]) => v < 4.5), [], 'pares de texto abaixo de 4,5:1 no diurno');
    // Bordas que delimitam um controle: 3:1 (WCAG 1.4.11). As linhas decorativas (--linha, --divisa) ficam fora, como na norma.
    const bordas = await p.avaliar(`(() => { ${CONTA_CONTRASTE} const sonda = document.createElement('span'); document.body.append(sonda); const rgb = v => { sonda.style.color = 'var(' + v + ')'; return cor(getComputedStyle(sonda).color).slice(0, 3); };
      const r = [['--fio', '--fundo'], ['--fio', '--folha'], ['--fio', '--cartao']].map(([a, b]) => [a, b, razao(rgb(a), rgb(b))]); sonda.remove(); return r; })()`);
    igual(bordas.filter(([, , v]) => v < 3), [], 'bordas de controle abaixo de 3:1 no diurno');
    await p.avaliar('location.hash = "#estudar"'); await abrir(9); await marcar(9, errada(9)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#ver-resposta")');
    await dormir(450); igual(await varrerContraste(), [], 'segunda tentativa no diurno'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")'); await dormir(450);
    igual(await varrerContraste(), [], 'questão corrigida com erro no diurno');
    await abrir(10); await marcar(10, q(10).correta); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")'); await dormir(450);
    igual(await varrerContraste(), [], 'questão corrigida com acerto no diurno');
    for (const destino of ['#progresso', '#simulado', '#nota', '#conta', '#privacidade']) { await p.avaliar(`location.hash = "${destino}"`); await dormir(500); igual(await varrerContraste(), [], 'texto no diurno em ' + destino); }
  } finally { await abrirConta(); await escolherTema('noturno'); }
});
await item('tema noturno: figura da prova sobre cartão claro, sem inverter as cores', async () => {
  await p.avaliar('location.hash = "#estudar"'); await abrir(5);
  await p.esperar('document.querySelector(".figura img")?.naturalWidth === 120', 8000, 'figura carregada');
  const figura = await p.avaliar('(() => { const c = getComputedStyle(document.querySelector(".figura img")); return [c.backgroundColor, parseFloat(c.paddingTop) > 0, c.filter]; })()');
  igual(figura, [BRANCO, true, 'none'], 'cartão branco, sem filtro');
});
await item('sons: acerto e erro na correção imediata; nada no simulado, na revisão dele nem com o interruptor desligado', async () => {
  await p.avaliar(`(() => { window.__sons = []; window.__chamadas = 0;
    const desenhar = som.desenhar, tocar = som.tocar;
    som.desenhar = (contexto, tipo, ...resto) => { window.__sons.push(tipo); return desenhar.call(som, contexto, tipo, ...resto); };
    som.tocar = tipo => { window.__chamadas++; return tocar.call(som, tipo); }; })()`);
  const sons = () => p.avaliar('window.__sons');
  await p.avaliar('location.hash = "#estudar"');
  await abrir(11); await marcar(11, q(11).correta); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
  igual(await sons(), ['acerto'], 'acerto');
  await abrir(12); await marcar(12, errada(12)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#ver-resposta")');
  igual(await sons(), ['acerto', 'erro'], 'erro na primeira tentativa');
  await marcar(12, q(12).correta); await p.esperar('document.querySelector("#proxima")');
  igual(await sons(), ['acerto', 'erro', 'acerto'], 'acerto na segunda tentativa');
  await abrir(13); await marcar(13, errada(13)); await p.clicar('#conferir'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")');
  igual(await sons(), ['acerto', 'erro', 'acerto', 'erro'], '"Ver resposta" não toca de novo');
  await abrir(21); await marcar(21, q(21).correta); await marcar(22, errada(22)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
  igual((await sons()).at(-1), 'erro', 'conjunto com uma errada');
  // Interruptor desligado: nada toca; ligar de novo toca o de acerto como amostra.
  await abrirConta(); await p.clicar('#sons');
  igual(await p.avaliar('[document.querySelector("#sons").getAttribute("aria-checked"), JSON.parse(localStorage.getItem("pu.prefs.v1." + painel.conta.id)).sons]'), ['false', false], 'desligado e guardado');
  const antes = (await sons()).length;
  await p.avaliar('location.hash = "#estudar"'); await abrir(14); await marcar(14, errada(14)); await p.clicar('#conferir'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")');
  igual((await sons()).length, antes, 'sem som com o interruptor desligado');
  await abrirConta(); await p.clicar('#sons'); igual((await sons()).slice(antes), ['acerto'], 'amostra ao ligar');
  // Simulado: correção só no fim, sem som; rever uma questão do resultado também não toca.
  const chamadas = await p.avaliar('window.__chamadas'); const tocados = (await sons()).length;
  await p.avaliar('location.hash = "#simulado"'); await p.clicar('#comecar'); await p.esperar('document.querySelector(".simulado-topo")'); await questaoPronta();
  for (let n = 0; n < 10; n++) { const id = await idAtual(); await marcar(id, n % 2 ? q(id).correta : errada(id)); await p.clicar('#conferir'); await p.esperar(`document.querySelector(".resultado-simulado, #tentar") || ${trocou}(${id})`, 12000, 'troca no simulado'); }
  await p.esperar('document.querySelector(".resultado-simulado, #tentar")', 12000, 'resultado'); if (await p.existe('#tentar')) await p.clicar('#tentar');
  await p.esperar('document.querySelector(".resultado-simulado")', 12000, 'resultado do simulado');
  await p.clicar('.linha-resultado[data-acerto=false] [data-rever]'); await p.esperar('document.querySelector("#voltar-resultado")');
  igual([await p.avaliar('window.__chamadas'), (await sons()).length], [chamadas, tocados], 'simulado e revisão sem som');
  await p.clicar('#voltar-resultado'); await p.esperar('document.querySelector(".resultado-simulado")');
  // Navegador sem Web Audio: silêncio, sem erro.
  igual(await p.avaliar(`(() => { const guardado = [window.AudioContext, window.webkitAudioContext, som.contexto, som.saida]; window.AudioContext = undefined; window.webkitAudioContext = undefined; som.contexto = null; som.saida = null;
    try { som.preparar(); return [som.contexto, som.tocar('acerto')]; } finally { [window.AudioContext, window.webkitAudioContext, som.contexto, som.saida] = guardado; } })()`), [null, false], 'sem Web Audio');
});
// Caso real (teste-só-com-falso): o contexto nasce num clique de verdade, roda no Chrome sem janela e o som sai na saída de áudio.
await item('som de verdade: contexto de áudio rodando no Chrome sem janela, com sinal na saída e cada som abaixo de 400 ms', async () => {
  await p.recarregar(); await estudoPronto();
  igual(await p.avaliar('som.contexto'), null, 'contexto só depois do gesto');
  await p.avaliar(`(() => { const preparar = som.preparar; window.__pico = 0;
    som.preparar = () => { preparar(); if (som.contexto && !window.__analisador) { const a = som.contexto.createAnalyser(); a.fftSize = 2048; som.saida.connect(a); window.__analisador = a;
      const dados = new Float32Array(a.fftSize); const inicio = performance.now();
      const medir = () => { a.getFloatTimeDomainData(dados); for (const v of dados) window.__pico = Math.max(window.__pico, Math.abs(v)); if (performance.now() - inicio < 4000) setTimeout(medir, 8); }; medir(); } }; })()`);
  await abrir(15);
  const centro = async seletor => p.avaliar(`(() => { const e = document.querySelector(${JSON.stringify(seletor)}); e.scrollIntoView({block: "center"}); const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
  const tocarNaTela = async seletor => { const {x, y} = await centro(seletor); for (const type of ['mousePressed', 'mouseReleased']) await p.s('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1}); };
  await tocarNaTela(`label.alternativa:has(input[name="alternativa-15"][value="${q(15).correta}"])`); await p.esperar('!document.querySelector("#conferir").disabled', 3000, 'Conferir liberado');
  await tocarNaTela('#conferir'); await p.esperar('document.querySelector("#proxima")');
  await p.esperar('window.__pico > 0.01', 4000, 'sinal na saída de áudio');
  const real = await p.avaliar('({estado: som.contexto.state, tempo: som.contexto.currentTime > 0, pico: Math.round(window.__pico * 1000) / 1000})');
  igual([real.estado, real.tempo], ['running', true], 'contexto rodando'); certo(real.pico < 0.4, 'volume moderado na saída: ' + real.pico);
  const medidas = await p.avaliar(`(async () => { const r = {}; for (const tipo of ["acerto", "erro"]) { const c = new OfflineAudioContext(1, 48000, 48000); som.desenhar(c, tipo, c.destination, 0); const d = (await c.startRendering()).getChannelData(0);
    let ultimo = 0, pico = 0; d.forEach((v, i) => { const a = Math.abs(v); if (a > 0.001) ultimo = i; if (a > pico) pico = a; }); r[tipo] = {duracao: ultimo / 48000, pico}; } return r; })()`);
  for (const tipo of ['acerto', 'erro']) { certo(medidas[tipo].duracao > 0.15 && medidas[tipo].duracao < 0.4, `${tipo} com ${medidas[tipo].duracao} s`); certo(medidas[tipo].pico > 0.03 && medidas[tipo].pico < 0.35, `${tipo} com pico ${medidas[tipo].pico}`); }
  const notas = await p.avaliar('[SONS.acerto.notas.map(n => n[0]), SONS.erro.notas.map(n => n[0])]');
  certo(notas[0][1] > notas[0][0], 'acerto sobe'); certo(Math.max(...notas[1]) < Math.min(...notas[0]), 'erro mais grave que o acerto');
});
await item('capturas da conta e da questão corrigida em diurno e noturno, em 390, 768 e 1440', async () => {
  for (const tema of ['diurno', 'noturno']) {
    await abrirConta(); await escolherTema(tema);
    for (const largura of [390, 768, 1440]) {
      await p.tamanho(largura, largura < 800 ? 844 : 900); await abrirConta(); await dormir(500);
      certo(await p.semRolagemLateral(), `conta sem rolagem lateral em ${largura}`);
      if (CAPTURAS) await p.captura(path.join(CAPTURAS, `tema-conta-${tema}-${largura}.png`));
      await p.avaliar('location.hash = "#estudar"'); const id = [16, 17, 18, 19, 20, 23, 24][['diurno', 'noturno'].indexOf(tema) * 3 + [390, 768, 1440].indexOf(largura)];
      await abrir(id); await marcar(id, errada(id)); await p.clicar('#conferir'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")'); await dormir(500);
      certo(await p.semRolagemLateral(), `correção sem rolagem lateral em ${largura}`);
      if (CAPTURAS) await p.captura(path.join(CAPTURAS, `tema-correcao-${tema}-${largura}.png`));
    }
  }
  await p.tamanho(390, 844); await abrirConta(); await escolherTema('automatico'); await dormir(300);
  certo(await p.avaliar('!document.querySelector("#bloco-fuso").hidden'), 'fuso no automático');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'tema-conta-automatico-390.png'));
});
// ---------- Diagnóstico de erros (frente diagnóstico, 17/11/2026, docs/DIAGNOSTICO.md) ----------
const tirarFoto = async (nome, largura) => { await p.tamanho(largura, largura < 800 ? 844 : 900); await dormir(350); certo(await p.semRolagemLateral(), `sem rolagem lateral em ${nome} a ${largura}`); if (CAPTURAS) await p.captura(path.join(CAPTURAS, `diagnostico-${nome}-${largura}.png`)); };
await item('diagnóstico: aluno sem respostas vê o convite a responder, em 390 e 1440, e o menu marca Progresso', async () => {
  await p.tamanho(390, 844); await abrirConta(); await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")'); await cadastrar('Diagnostico');
  await p.avaliar('location.hash = "#diagnostico"'); await p.esperar('document.querySelector(".diagnostico-vazio")', 4000, 'estado vazio');
  igual((await p.texto('h1')).trim(), 'Onde você mais erra', 'título');
  certo((await p.texto('.diagnostico-vazio')).includes('Ainda não há respostas para analisar.'), 'texto do estado vazio');
  igual(await p.avaliar('document.querySelector("#menu a[aria-current=page]")?.hash'), '#progresso', 'menu marca Progresso');
  igual(await p.avaliar('document.querySelectorAll(".assunto-diagnostico").length'), 0, 'nenhum assunto sem resposta');
  for (const largura of [390, 1440]) await tirarFoto('vazio', largura);
  await p.tamanho(390, 844); await p.clicar('#diagnostico-acao'); await questaoPronta();
  igual(await p.avaliar('location.hash'), '#estudar', 'convite leva às questões');
});
await item('diagnóstico: com respostas de teste, assuntos na ordem certa, sem porcentagem abaixo de 5 e treino direto do assunto', async () => {
  // Respostas gravadas direto no banco temporário, na primeira tentativa de cada questão (catálogo do teste: 8 questões por assunto).
  // As respostas precisam cair no dia de hoje no fuso do servidor (UTC-3, app/acompanhamento.py). "Uma hora atrás" falhava
  // quando o teste rodava entre 0h e 1h: as respostas iam para ontem, os erros viravam revisão vencida e o próximo passo
  // passava a ser "Revise". Perto da meia-noite, espera o dia virar para o item não atravessar a troca de data.
  const FUSO_S = -3 * 3600; const segundosNoDia = () => (((Date.now() / 1000 + FUSO_S) % 86400) + 86400) % 86400;
  if (86400 - segundosNoDia() < 120) await dormir((86400 - segundosNoDia() + 2) * 1000);
  const agora = Date.now() / 1000; const meiaNoite = agora - segundosNoDia();
  const conta = sql("SELECT id FROM contas WHERE nome='Diagnostico'")[0][0]; const inicio = Math.max(meiaNoite + 1, agora - 3600); let n = 0;
  const lote = (ids, erradas) => ids.map((id, i) => `(${conta},${id},0,${i < erradas ? 0 : 1},${inicio + n++},0)`);
  sql(`INSERT INTO respostas(conta,questao,alternativa,acerto,criada,chute) VALUES ${[...lote([2, 6, 10, 14, 18, 26], 5), ...lote([1, 5, 9, 13, 17], 3), ...lote([4, 8, 12, 16, 20], 1), ...lote([3, 7], 2)].join(',')}`);
  // Repetir uma questão depois de ver a correção não muda o diagnóstico.
  sql(`INSERT INTO respostas(conta,questao,alternativa,acerto,criada,chute) VALUES (${conta},2,0,1,${inicio + n++},0)`);
  await p.avaliar('(async () => { await atualizar(); location.hash = "#diagnostico"; })()'); await p.esperar('document.querySelector(".comece")', 4000, 'diagnóstico com dados');
  igual((await p.texto('.comece h2')).trim(), 'Assunto par de Física', 'comece por');
  certo((await p.texto('.comece')).includes('Você errou 5 das 6 questões que fez neste assunto.'), 'erros do primeiro assunto');
  igual(await p.avaliar('[...document.querySelectorAll(".assunto-diagnostico strong")].map(e => e.textContent)'), ['Assunto par de Física', 'Assunto ímpar de Matemática', 'Assunto ímpar de História', 'Assunto par de Português'], 'ordem: treinar, poucas respostas, vai bem');
  igual(await p.avaliar('[...document.querySelectorAll("ol.lista-diagnostico .assunto-diagnostico")].map(e => e.dataset.situacao)'), ['treinar', 'treinar'], 'lista numerada só com o que pede treino');
  const poucas = await p.texto('[data-situacao=poucas]');
  certo(poucas.includes('2 de 5 questões feitas') && poucas.includes('Faltam 3') && !poucas.includes('%'), 'abaixo do mínimo: número de respostas, sem porcentagem: ' + poucas);
  certo((await p.texto('[data-situacao=bem]')).includes('Acertou 4 de 5 (80%)'), 'assunto que vai bem');
  certo(!(await p.texto('#conteudo')).includes('Média dos outros'), 'sem média com menos de cinco outros alunos');
  // Em 5 segundos no celular: o assunto e o botão de treino cabem na primeira tela, acima do menu.
  certo(await p.avaliar('document.querySelector("#diagnostico-acao").getBoundingClientRect().bottom <= document.querySelector("#menu").getBoundingClientRect().top'), 'botão do primeiro assunto na primeira tela');
  igual(await p.avaliar('[...document.querySelectorAll(".assunto-diagnostico button")].map(b => b.textContent)'), ['Treinar Assunto par de Física', 'Treinar Assunto ímpar de Matemática', 'Treinar Assunto ímpar de História', 'Treinar Assunto par de Português'], 'cada Treinar diz o assunto ao leitor de tela');
  for (const largura of [390, 768, 1440]) await tirarFoto('dados', largura);
  await p.tamanho(390, 844); await p.avaliar('location.hash = "#progresso"'); await p.esperar('document.querySelector(".passo:not(.comece)")', 4000, 'progresso no lugar do diagnóstico');
  certo((await p.texto('.passo h2')).includes('Comece por Assunto par de Física (Física).'), 'próximo passo do progresso vem do diagnóstico');
  igual(await p.avaliar('document.querySelector("#ver-diagnostico")?.getAttribute("href")'), '#diagnostico', 'entrada do progresso para o diagnóstico');
  await p.clicar('#ver-diagnostico'); await p.esperar('document.querySelector(".comece")');
  // As 19 respostas gravadas contam como de hoje: a meta já está cumprida, então o teste pede mais questões antes do treino.
  await p.avaliar('prefs.alvo.valor = 999'); await p.clicar('#diagnostico-acao'); await questaoPronta();
  igual(await p.avaliar('prefs.foco'), {materia: 'Física', topico: 'Assunto par de Física'}, 'treino no assunto');
  igual(await p.avaliar('Number(document.querySelector(".questao").dataset.id) % 4'), 2, 'questão de Física');
  await p.clicar('.modos [data-modo="misturado"]'); await questaoPronta();
});
// ---------- Densidades e perfil (nota "Alterações do PU - densidades e perfil", 09/11/2026; frente perfil, 18/11/2026) ----------
// Conta só com a Famerp (questões 33, Matemática, e 34, Física): a volta completa cabe em duas respostas.
const densidadeNaTela = () => p.avaliar('({numero: document.querySelector(".densidade .numero")?.textContent.replace(/\\s+/g, " ").trim(), materias: [...document.querySelectorAll(".lista-densidade li")].map(l => l.textContent.replace(/\\s+/g, " ").trim()).sort(), texto: document.querySelector(".densidade")?.textContent || "", nota: document.querySelector(".nota")?.textContent || ""})');
await item('densidade: erro conta como feita, progresso por matéria, aviso de volta completa e média sem amostra', async () => {
  await p.tamanho(390, 844); await abrirConta(); await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")'); await cadastrar('Densidade');
  sql(`INSERT INTO provas_ativas(conta, ativas) VALUES ((SELECT id FROM contas WHERE nome='Densidade'), '["famerp"]')`);
  await p.avaliar('(async () => { await atualizar(); location.hash = "#estudar"; })()'); await questaoPronta();
  await abrir(33); await marcar(33, errada(33)); await p.clicar('#conferir'); await p.esperar('document.querySelector("#ver-resposta")'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")');
  igual(await p.existe('.volta-completa'), false, 'sem aviso antes do fim da volta');
  await p.avaliar('location.hash = "#progresso"'); await p.esperar('document.querySelector(".densidade")');
  let d = await densidadeNaTela();
  igual([d.numero, d.materias], ['1 de 2', ['Física0 de 1', 'Matemática1 de 1']], 'erro conta como feita e progresso por matéria');
  certo(d.texto.includes('0 densidades completas'), 'nenhuma volta completa ainda: ' + d.texto.slice(0, 120));
  // Nenhuma resposta deste teste é anterior à segunda-feira desta semana: a média dos usuários não pode aparecer.
  certo(d.nota.includes('Média geral dos usuários: amostra insuficiente'), 'média sem amostra: ' + d.nota.slice(0, 80));
  certo(await p.avaliar('document.querySelector("#conteudo").textContent.includes("Comparação disponível quando houver respostas de pelo menos cinco usuários nesse assunto.")'), 'assunto sem média');
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  await abrir(34); await marcar(34, q(34).correta); await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
  const aviso = await p.texto('.volta-completa');
  certo(aviso.includes('Densidade completa!') && aviso.includes('primeira volta completa'), 'aviso de volta completa: ' + aviso);
  igual(await p.avaliar('document.querySelector(".volta-completa").getAttribute("role")'), 'status', 'aviso anunciado ao leitor de tela');
  certo(await p.semRolagemLateral(), 'aviso sem rolagem lateral em 390');
  if (CAPTURAS) await p.captura(path.join(CAPTURAS, 'densidade-completa-390.png'));
  await p.avaliar('location.hash = "#progresso"'); await p.esperar('document.querySelector(".densidade")');
  d = await densidadeNaTela();
  igual(d.numero, '0 de 2', 'volta nova começa do zero'); certo(d.texto.includes('1 densidade completa'), 'uma volta completa');
  igual(sql(`SELECT concluidos FROM ciclos WHERE conta=(SELECT id FROM contas WHERE nome='Densidade')`)[0][0], 1, 'volta gravada no servidor');
});
await item('falha de rede depois de gravar: a volta da resposta se perde, o reenvio usa a mesma chave e conta uma vez', async () => {
  const conta = sql(`SELECT id FROM contas WHERE nome='Densidade'`)[0][0];
  const contar = tabela => sql(`SELECT COUNT(*) FROM ${tabela} WHERE conta=${conta}`)[0][0];
  // Depois da volta completa as duas questões da Famerp já foram feitas nesta sessão: a fila fica vazia e o teste abre a 33.
  await p.avaliar('location.hash = "#estudar"'); await p.esperar('document.querySelector("#area-questao")'); await abrir(33); const antes = [contar('respostas'), contar('envios')]; const errosAntes = p.erros.length;
  // O servidor recebe e grava; o Chrome derruba a resposta antes de ela chegar à página.
  let cortar = true; const cortes = [];
  p.aoEvento('Fetch.requestPaused', async ev => {
    if (cortar && ev.request.method === 'POST') { cortar = false; cortes.push(ev.request.url); await p.s('Fetch.failRequest', {requestId: ev.requestId, errorReason: 'ConnectionReset'}); }
    else await p.s('Fetch.continueRequest', {requestId: ev.requestId});
  });
  await p.s('Fetch.enable', {patterns: [{urlPattern: '*/api/questoes/*', requestStage: 'Response'}]});
  try {
    await marcar(33, q(33).correta); await p.clicar('#conferir'); await p.esperar('document.querySelector("#retorno .engano")', 8000, 'aviso de falha');
    igual(cortes.length, 1, 'uma resposta derrubada'); igual(contar('respostas'), antes[0] + 1, 'o servidor gravou antes da falha');
    certo(!(await p.existe('#proxima')), 'sem confirmação antes da resposta do servidor');
    await p.clicar('#conferir'); await p.esperar('document.querySelector("#proxima")');
    igual([contar('respostas'), contar('envios')], [antes[0] + 1, antes[1] + 1], 'reenvio com a mesma chave não conta de novo');
  } finally {
    cortar = false; await p.s('Fetch.disable');
    // O aviso da conexão derrubada de propósito sai da conta de erros do item seguinte; qualquer outro erro fica.
    await dormir(200); for (let i = p.erros.length - 1; i >= errosAntes; i--) if (/ERR_CONNECTION_RESET.*\/api\/questoes\/33/.test(p.erros[i])) p.erros.splice(i, 1);
  }
});
// ---------- Provas que a pessoa vai prestar (frente provas-interface, 14/11/2026) ----------
// Contrato da frente provas (docs/PROVAS.md). No catálogo do teste: Enem 1–24, Fuvest 25–27, Unicamp 28–30, Unesp 31–32, Famerp 33–34.
// Pedidos feitos pela página a cada rota (contagem do Resource Timing), para provar quantas viagens a troca custa.
const pedidosA = rota => p.avaliar(`performance.getEntriesByType('resource').filter(r => r.name.endsWith(${JSON.stringify(rota)})).length`);
const marcadasNaTela = () => p.avaliar('[...document.querySelectorAll(".opcao-prova input")].filter(c => c.checked).map(c => c.value)');
const estadoProvas = () => p.avaliar('document.querySelector("#estado-provas")?.dataset.estado');
const provasNoBanco = () => sql(`SELECT ativas FROM provas_ativas WHERE conta=(SELECT id FROM contas WHERE nome='Provas')`).map(l => JSON.parse(l[0]))[0] || 'todas';
const idsDoPainel = expressao => p.avaliar(`(() => { const p = ${expressao}; return [...new Set([...p.densidade.pendentes, ...p.estudo.revisao.vencidas, ...p.indice.curtas, ...p.indice.materias.flatMap(m => m.topicos.flatMap(t => t.ids))])].sort((a, b) => a - b); })()`);
await item('provas: conta nova com todas marcadas, cada prova com edições e questões, contraste AA e sem rolagem lateral', async () => {
  await abrirConta(); await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")'); await cadastrar('Provas');
  await abrirConta(); await p.esperar('document.querySelector(".opcao-prova")');
  igual(await p.avaliar('[...document.querySelectorAll(".opcao-prova")].map(e => e.dataset.prova)'), TODAS, 'provas do catálogo, na ordem do contrato');
  igual(await marcadasNaTela(), TODAS, 'todas marcadas por padrão'); igual(provasNoBanco(), 'todas', 'sem escolha gravada: padrão do servidor');
  igual(await p.avaliar('[...document.querySelectorAll(".opcao-prova .nome")].map(e => e.textContent)'), ['Enem', 'Fuvest (USP)', 'Unesp', 'Unicamp', 'Famerp'], 'nomes');
  igual(await p.avaliar('document.querySelector("[data-prova=unicamp] .detalhe").textContent'), '1 edição, 2097 · 3 questões', 'edições e questões');
  certo((await p.texto('#estado-provas')).startsWith('Todas as 5 provas marcadas: 34 questões'), 'resumo da escolha');
  igual(await nomeAcessivel('.lista-provas'), 'Provas que você vai prestar', 'grupo com o nome do título, sem repetir');
  // Caixa de marcar de verdade, com nome acessível vindo do cartão.
  igual(await nomeAcessivel('[data-prova=fuvest] input'), 'Fuvest (USP)', 'nome acessível da caixa');
  igual(await p.avaliar('[...new Set([...document.querySelectorAll(".escolha-provas *")].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).fontFamily.split(",")[0].replace(/"/g, "")))].sort()'), ['Atkinson Hyperlegible Next', 'Bricolage Grotesque'], 'só Bricolage e Atkinson');
  for (const tema of ['diurno', 'noturno']) {
    await escolherTema(tema);
    for (const largura of [320, 390, 768, 1440]) {
      await p.tamanho(largura, largura < 800 ? 844 : 900); await dormir(300);
      certo(await p.semRolagemLateral(), `conta sem rolagem lateral em ${largura} no ${tema}`);
      igual(await varrerContraste(), [], `texto abaixo de 4,5:1 na conta em ${largura} no ${tema}`);
      // Captura do alto da conta (faixa da tela e a escolha de provas), numa janela alta o bastante para a seção inteira.
      if (CAPTURAS) { await p.tamanho(largura, largura < 800 ? 1500 : 1000); await p.avaliar('scrollTo(0, 0)'); await dormir(250); await p.captura(path.join(CAPTURAS, `provas-conta-${tema}-${largura}.png`), false); }
    }
  }
  await p.tamanho(390, 844); await escolherTema('automatico');
});
await item('provas: desligar a Unicamp tira as questões dela na hora (estudo, revisão, índice, simulado) e o servidor grava', async () => {
  // Uma rodada de simulado em andamento com questões da Unicamp, e uma da Unicamp esperando na revisão.
  // Rodada parada na segunda questão (a 1 respondida), com duas da Unicamp pela frente.
  await p.avaliar('(() => { simulado = {conta: painel.conta.id, ids: [1, 28, 2, 29], respostas: {1: {alternativa: 0, envio: "x", resultado: {acerto: false, correta: 1}}}, atual: 1, gasto: 30, criado: Date.now(), fim: null}; salvarSimulado(); painel.estudo.revisao.vencidas.push(30); })()');
  certo((await idsDoPainel('painel')).filter(i => PROVA_DE(i) === 'unicamp').length === 3, 'Unicamp no painel antes');
  const [painelAntes, provasAntes] = [await pedidosA('/api/painel'), await pedidosA('/api/dispositivos')];
  await p.clicar('[data-prova=unicamp] input');
  // Na hora, antes do servidor: nada da Unicamp no painel do aparelho.
  igual((await idsDoPainel('painel')).filter(i => PROVA_DE(i) === 'unicamp'), [], 'painel do aparelho sem a Unicamp na hora');
  igual(await p.avaliar('[simulado.ids, simulado.atual]'), [[1, 2], 1], 'simulado em andamento sem as que faltavam da Unicamp, na mesma posição');
  certo((await p.texto('#aviso')).includes('perdeu 2 questões'), 'aviso do simulado encolhido');
  igual(await p.avaliar('sortearSimulado().filter(i => i >= 28 && i <= 30)'), [], 'sorteio do simulado sem a Unicamp');
  igual(await estadoProvas(), 'salvando', 'salvando'); igual(await marcadasNaTela(), ['enem', 'fuvest', 'unesp', 'famerp'], 'caixa desmarcada');
  // Uma resposta chega enquanto a escolha está a caminho: o painel que ela traz (calculado com a escolha antiga) é recortado de novo.
  await p.avaliar(`aplicarResultado({acompanhamento: {densidade: {...painel.densidade, pendentes: [...painel.densidade.pendentes, 28, 29]}, perfil: painel.perfil}, estudo: {...painel.estudo, revisao: {...painel.estudo.revisao, vencidas: [30]}}})`);
  igual((await idsDoPainel('painel')).filter(i => PROVA_DE(i) === 'unicamp'), [], 'resposta durante a gravação não traz a Unicamp de volta');
  await p.esperar('document.querySelector("#estado-provas")?.dataset.estado === "salvo"', 8000, 'servidor confirmou');
  igual(provasNoBanco(), ['enem', 'fuvest', 'unesp', 'famerp'], 'escolha gravada no servidor');
  igual([await pedidosA('/api/painel') - painelAntes, await pedidosA('/api/dispositivos') - provasAntes], [0, 1], 'uma viagem só: a gravação traz o painel');
  igual((await idsDoPainel('painel')).filter(i => PROVA_DE(i) === 'unicamp'), [], 'painel novo do servidor sem a Unicamp');
  igual(await p.avaliar('JSON.parse(localStorage.getItem("pu.painel.v2")).provas.ativas'), ['enem', 'fuvest', 'unesp', 'famerp'], 'painel guardado no aparelho');
  certo((await p.texto('#estado-provas')).startsWith('4 de 5 provas marcadas: 31 questões'), 'resumo atualizado');
  if (CAPTURAS) for (const tema of ['diurno', 'noturno']) { await escolherTema(tema); await p.tamanho(390, 1500); await p.avaliar('scrollTo(0, 0)'); await dormir(250); await p.captura(path.join(CAPTURAS, `provas-conta-desligada-${tema}-390.png`), false); }
  await p.tamanho(390, 844); await escolherTema('automatico');
  await p.avaliar('(() => { simulado = null; salvarSimulado(); })()');
  // Estudo: dez trocas de questão (Pular) sem nenhuma da Unicamp.
  await p.avaliar('(() => { prefs.alvo.valor = 999; prefs.foco = null; estado.puladas.clear(); location.hash = "#estudar"; })()');
  const vistas = [];
  for (let i = 0; i < 10; i++) { await questaoPronta(); const id = await idAtual(); vistas.push(id); await p.clicar('#pular'); await p.esperar(`document.querySelector(".marco") || Number(document.querySelector(".questao:not(.esqueleto)")?.dataset.id) !== ${id}`, 8000, 'troca'); }
  igual(vistas.filter(i => PROVA_DE(i) === 'unicamp'), [], 'nenhuma questão da Unicamp no estudo: ' + vistas.join(','));
  certo(vistas.some(i => PROVA_DE(i) === 'fuvest') || vistas.length === 10, 'estudo seguiu');
  // Foco por matéria só com o que sobrou.
  igual(await p.avaliar('[...idsDoFoco({materia: "Português"})].filter(i => i >= 28 && i <= 30)'), [], 'foco sem a Unicamp');
});
await item('provas: a escolha sobrevive ao recarregamento e a outro aparelho da mesma conta', async () => {
  await p.recarregar(); await questaoPronta();
  igual(await p.avaliar('painel.provas.ativas'), ['enem', 'fuvest', 'unesp', 'famerp'], 'painel guardado ao abrir');
  await p.esperar('!document.querySelector(".esqueleto")'); await dormir(400);
  await abrirConta(); await p.esperar('document.querySelector(".opcao-prova")');
  igual(await marcadasNaTela(), ['enem', 'fuvest', 'unesp', 'famerp'], 'caixas depois de recarregar');
  // Painel pedido do zero (como num aparelho novo): o servidor devolve a mesma escolha.
  igual(await p.avaliar('fetch("/api/painel").then(r => r.json()).then(d => d.provas.ativas)'), ['enem', 'fuvest', 'unesp', 'famerp'], 'servidor com a escolha');
});
await item('provas: não deixa desmarcar todas', async () => {
  // Três seguidas: vão juntas ao servidor, numa gravação só.
  const gravacoes = await pedidosA('/api/dispositivos');
  for (const prova of ['fuvest', 'unesp', 'famerp']) await p.clicar(`[data-prova=${prova}] input`);
  await p.esperar('document.querySelector("#estado-provas")?.dataset.estado === "salvo"', 8000, 'salvo só Enem');
  igual(provasNoBanco(), ['enem'], 'só o Enem no servidor'); igual(await pedidosA('/api/dispositivos') - gravacoes, 1, 'três marcações, uma gravação');
  const depois = await pedidosA('/api/dispositivos');
  await p.clicar('[data-prova=enem] input');
  igual(await marcadasNaTela(), ['enem'], 'a última continua marcada'); igual(await estadoProvas(), 'aviso', 'aviso na tela');
  certo((await p.texto('#estado-provas')).includes('Marque outra prova antes de desmarcar esta'), 'texto do aviso');
  await dormir(900); igual(await pedidosA('/api/dispositivos') - depois, 0, 'nenhum pedido ao servidor');
  igual(provasNoBanco(), ['enem'], 'nada mudou no servidor'); igual(await p.avaliar('painel.provas.ativas'), ['enem'], 'nada mudou no aparelho');
  // O servidor também recusa a lista vazia.
  const errosAntes = p.erros.length;
  igual(await p.avaliar('fetch("/api/dispositivos", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({acao: "provas", ativas: []})}).then(r => r.status)'), 400, 'lista vazia recusada');
  // O aviso de 400 desse pedido de propósito sai da conta de erros do console; qualquer outro fica.
  await dormir(200); for (let i = p.erros.length - 1; i >= errosAntes; i--) if (/400 \(Bad Request\).*\/api\/dispositivos/.test(p.erros[i])) p.erros.splice(i, 1);
});
await item('provas: sem rede, a escolha volta ao que o servidor tem, com as questões, e avisa', async () => {
  const pendentes = await p.avaliar('painel.densidade.pendentes.length');
  await p.s('Network.emulateNetworkConditions', {offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1});
  try {
    await p.clicar('[data-prova=fuvest] input'); igual(await marcadasNaTela(), ['enem', 'fuvest'], 'marcada na hora');
    await p.esperar('document.querySelector("#estado-provas")?.dataset.estado === "falha"', 8000, 'falha mostrada');
    igual(await marcadasNaTela(), ['enem'], 'caixa volta ao que o servidor tem'); igual(await p.avaliar('painel.provas.ativas'), ['enem'], 'painel de volta');
    igual(await p.avaliar('painel.densidade.pendentes.length'), pendentes, 'fila de antes de volta');
    certo((await p.texto('#estado-provas')).includes('Não foi possível salvar'), 'aviso de falha');
  } finally { await p.s('Network.emulateNetworkConditions', {offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1}); }
  igual(provasNoBanco(), ['enem'], 'servidor sem mudança');
});
await item('provas: ligar de novo traz as questões de volta, e cada questão mostra a prova e a edição, com o caderno oficial', async () => {
  for (const prova of ['unicamp', 'fuvest', 'unesp', 'famerp']) await p.clicar(`[data-prova=${prova}] input`);
  await p.esperar('document.querySelector("#estado-provas")?.dataset.estado === "salvo"', 8000, 'salvo de novo');
  igual(provasNoBanco(), 'todas', 'lista completa volta ao padrão'); igual(await marcadasNaTela(), TODAS, 'todas marcadas');
  certo((await idsDoPainel('painel')).filter(i => PROVA_DE(i) === 'unicamp').length === 3, 'questões da Unicamp de volta');
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
  await abrir(28);
  certo((await p.texto('.questao-topo .rotulo')).includes('Unicamp 2097 · Questão 28'), 'prova e edição no alto da questão');
  igual(await p.avaliar('[...document.querySelectorAll(".questao .letra")].map(e => e.textContent)'), ['A', 'B', 'C', 'D'], 'quatro alternativas da Unicamp');
  await marcar(28, errada(28)); await p.clicar('#conferir'); await p.clicar('#ver-resposta'); await p.esperar('document.querySelector("#proxima")');
  igual(await p.texto('.correcao .origem'), 'Questão da prova Unicamp 2097. Prova original (Comvest)', 'origem na correção');
  igual(await p.avaliar('document.querySelector(".correcao .origem a").href'), 'https://example.com/prova-28.pdf', 'caderno oficial');
  certo(decodeURIComponent(await p.avaliar('document.querySelector(".correcao .apoio a")?.href || ""')).includes('Unicamp 2097 resolução comentada'), 'busca da resolução com a edição certa');
  // Conjunto também diz de que edição veio.
  await abrir(21); certo((await p.texto('.questao-topo .rotulo')).includes('Enem 2099 · 2 perguntas'), 'edição no alto do conjunto');
  // Responde o conjunto (duas respostas): a conta chega a três hoje, como as telas de passagem esperam a seguir.
  await responder();
});
// Paleta final de 14/11/2026 (frente dentro): os mesmos pares nos dois temas, mais o texto e as formas sobre a cor de cada tela,
// a varredura de todo texto visível nas telas de passagem, na meta cumprida, na revisão vazia e na espera, e as capturas de cada tela.
// Texto: 4,5:1. Contorno de controle, foco e as pegadas (só nas telas Mar e Ipê): 3:1. Divisórias decorativas (--linha, --divisa) ficam fora.
// Os selos têm contorno de tinta sobre a faixa (o par tinta sobre --tom-faixa): o preenchimento não precisa de contraste próprio.
const PARES_TEXTO = PARES_NOTURNO.filter(([a, b]) => !['--linha', '--divisa'].includes(a) && !(a === '--secundario' && /-fundo$/.test(b)))
  .map(([a, b]) => [a, b, ['--fio', '--foco'].includes(a) ? 3 : 4.5]);
const PARES_TOM = ['mar', 'boia', 'ipe', 'goiaba', 'sol'].flatMap(tom => [[tom, '--tinta', '--tom-faixa', 4.5], [tom, '--texto', '--tom-faixa', 4.5], ...(['mar', 'ipe'].includes(tom) ? [[tom, '--tom', '--fundo', 3]] : [])]);
// Diagnóstico montado só na página, com nomes longos como os do catálogo real, para a varredura de contraste e de largura.
const DIAGNOSTICO_DE_TESTE = {minimo: 5, corte: 60, minimoAlunos: 5, respondidas: 31, foraEmRevisao: 2, atualizada: '2099-01-05T00:00:00+00:00', assuntos: [
  {materia: 'Matemática', assunto: 'Conhecimentos numéricos', respondidas: 12, acertos: 3, chutes: 1, erros: 8, acerto: 25, faltam: 0, media: 58, situacao: 'treinar'},
  {materia: 'História', assunto: 'Formas de organização social, movimentos sociais, pensamento político e ação do Estado', respondidas: 6, acertos: 2, chutes: 0, erros: 4, acerto: 33, faltam: 0, media: null, situacao: 'treinar'},
  {materia: 'Português', assunto: 'Estudo do texto', respondidas: 8, acertos: 7, chutes: 0, erros: 1, acerto: 88, faltam: 0, media: 71, situacao: 'bem'},
  {materia: 'Física', assunto: 'Oscilações, ondas, óptica e radiação', respondidas: 3, acertos: 1, chutes: 0, erros: 2, acerto: null, faltam: 2, media: null, situacao: 'poucas'},
  {materia: 'Química', assunto: 'Água', respondidas: 2, acertos: 2, chutes: 0, erros: 0, acerto: null, faltam: 3, media: null, situacao: 'poucas'}]};
const TELAS_DE_DENTRO = [
  ['progresso', 'location.hash = "#progresso"'], ['simulado', 'location.hash = "#simulado"'], ['nota', 'location.hash = "#nota"'], ['conta', 'location.hash = "#conta"'], ['dados', 'location.hash = "#privacidade"'],
  ['meta-cumprida', '(() => { location.hash = "#estudar"; prefs.alvo = {valor: 0, bloco: false}; verEstudo(); })()'],
  ['revisao-vazia', '(() => { prefs.alvo = null; estado.modo = "revisao"; painel.estudo.revisao.vencidas = []; verEstudo(); })()'],
  ['progresso-vazio', '(() => { location.hash = "#progresso"; painel.progresso.total = 0; verProgresso(); })()'],
  ['diagnostico', `(() => { location.hash = "#diagnostico"; painel.diagnostico = ${JSON.stringify(DIAGNOSTICO_DE_TESTE)}; verDiagnostico(); })()`],
  ['diagnostico-vazio', '(() => { location.hash = "#diagnostico"; painel.diagnostico = {...painel.diagnostico, assuntos: [], respondidas: 0, foraEmRevisao: 0}; verDiagnostico(); })()'],
  ['progresso-encerrado', '(async () => { await atualizar(); prefs.meta = 3; prefs.alvo = {valor: 3, bloco: false}; verProgresso(); })()'],
  ['corrigindo', `tela(cabecaHtml("Corrigindo seu simulado…", {cena: "simulado", textoDaCena: false}) + '<p class="espera" role="status">Conferindo as respostas no servidor.</p>', "boia")`],
  ['espera', 'tela(esperaHtml("Abrindo o PU…"))'],
  ['sem-conexao', '(() => { verEstudo(); const area = document.querySelector("#area-questao"); estado.vez++; area.innerHTML = `<section class="marco">${ilustracaoHtml("espera", {texto: false})}<h2>Não foi possível abrir a questão.</h2><p>Sem conexão.</p></section>`; })()'],
  ['estudar', '(async () => { estado.modo = "misturado"; prefs.meta = 5; await atualizar(); prefs.alvo = {valor: 999, bloco: true}; salvarPrefs(); location.hash = "#estudar"; verEstudo(); })()']
];
await item('paleta final nos dois temas: contraste AA em todo par e em todo texto das telas de dentro, cor de cada tela e ilustração do tema', async () => {
  for (const tema of ['diurno', 'noturno']) {
    await abrirConta(); await escolherTema(tema); await p.tamanho(390, 844);
    const medidas = await p.avaliar(`(() => { ${CONTA_CONTRASTE}
      const sonda = document.createElement('span'); document.body.append(sonda);
      const rgb = v => { sonda.style.color = 'var(' + v + ')'; return cor(getComputedStyle(sonda).color).slice(0, 3); };
      const gerais = ${JSON.stringify(PARES_TEXTO)}.map(([a, b, minimo]) => [a, b, razao(rgb(a), rgb(b)), minimo]);
      const tons = ${JSON.stringify(PARES_TOM)}.map(([tom, a, b, minimo]) => { sonda.dataset.tom = tom; return [tom + ' ' + a, b, razao(rgb(a), rgb(b)), minimo]; });
      sonda.remove(); return [...gerais, ...tons]; })()`);
    igual(medidas.filter(([, , v, minimo]) => v < minimo).map(([a, b, v]) => `${a} sobre ${b}: ${v}`), [], `pares abaixo do mínimo no ${tema}`);
    for (const [nome, abrirTela] of TELAS_DE_DENTRO) {
      await p.avaliar(abrirTela); await dormir(650);
      if (nome === 'estudar') await questaoPronta();
      igual(await varrerContraste(), [], `texto abaixo de 4,5:1 em ${nome} no ${tema}`);
      const cenas = await p.avaliar('[...document.querySelectorAll("#conteudo .ilustracao")].map(e => [e.dataset.cena, (getComputedStyle(e).backgroundImage.split("/ilustracoes/")[1] || "").split(String.fromCharCode(34))[0]])');
      for (const [cena, arquivo] of cenas) igual(arquivo, cena + (tema === 'noturno' ? '-noite' : '') + '.webp', `ilustração da versão ${tema} em ${nome}`);
      if (nome === 'meta-cumprida') igual([await p.avaliar('document.querySelector(".marco").dataset.tom'), cenas.map(c => c[0])], ['goiaba', ['meta-cumprida']], 'meta cumprida em goiaba com a comemoração');
      if (nome === 'revisao-vazia') igual(cenas.map(c => c[0]), ['revisao'], 'revisão vazia com o caderno');
      if (nome === 'progresso-vazio') igual(cenas.map(c => c[0]), ['progresso-vazio'], 'progresso vazio com o barco');
      if (nome === 'progresso-encerrado') igual([await p.avaliar('document.querySelector("#conteudo").dataset.tom'), cenas.map(c => c[0])], ['ipe', ['encerrar-por-hoje']], 'dia encerrado em ipê, com o cochilo');
      if (['revisao-vazia', 'sem-conexao'].includes(nome)) igual(await p.avaliar('getComputedStyle(document.querySelector(".marco h2")).fontFamily.split(",")[0].replace(/"/g, "")'), 'Atkinson Hyperlegible Next', 'aviso dentro de Estudar só com a Atkinson');
      if (nome === 'espera') igual(await p.avaliar('getComputedStyle(document.querySelector(".logo-tela")).color'), tema === 'noturno' ? 'rgb(242, 240, 235)' : PRETO, 'logo da pata na versão do tema');
      if (nome === 'estudar') igual(cenas, [], 'Estudar sem ilustração');
      certo(await p.semRolagemLateral(), `sem rolagem lateral em ${nome}`);
      // Celular estreito (320 px): nada rola para o lado e o título de cartaz cabe na faixa, ao lado da ilustração.
      await p.tamanho(320, 700); await dormir(250); certo(await p.semRolagemLateral(), `sem rolagem lateral em ${nome} a 320`);
      certo(await p.avaliar('[...document.querySelectorAll(".cabeca h1, .marco h2")].every(t => { const r = document.createRange(); r.selectNodeContents(t); const c = r.getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && [...t.querySelectorAll(".sem-quebra")].every(q => q.getBoundingClientRect().right <= t.getBoundingClientRect().right + 1); })'), `título inteiro na tela em ${nome} a 320`);
      if (CAPTURAS) await p.captura(path.join(CAPTURAS, `dentro-${nome}-${tema}-320.png`));
      await p.tamanho(390, 844); await dormir(200);
      if (CAPTURAS) {
        await p.captura(path.join(CAPTURAS, `dentro-${nome}-${tema}-390.png`));
        if (['progresso', 'diagnostico', 'diagnostico-vazio', 'simulado', 'conta', 'meta-cumprida', 'estudar'].includes(nome)) for (const largura of [768, 1440]) {
          await p.tamanho(largura, largura < 800 ? 1024 : 900); await dormir(350); certo(await p.semRolagemLateral(), `sem rolagem lateral em ${nome} a ${largura}`);
          await p.captura(path.join(CAPTURAS, `dentro-${nome}-${tema}-${largura}.png`)); await p.tamanho(390, 844); await dormir(200);
        }
      }
    }
  }
  await abrirConta(); await escolherTema('automatico'); igual(await temaNaPagina(), 'diurno', 'de volta ao automático de dia');
  await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
});
const errosLocais = p.erros.filter(e => !/favicon|401 \(Unauthorized\)|ERR_INTERNET_DISCONNECTED|ERR_BLOCKED_BY_CLIENT|Failed to fetch/.test(e));
await item('nenhum erro de JavaScript nem recurso bloqueado pela política de conteúdo', async () => { igual(errosLocais, [], 'erros'); });
// Depois da conta de erros: os pedidos recusados de propósito abaixo deixam aviso de 404 no console.
await item('identidade de 14/11: logo da pata no topo, fontes servidas pelo site e variáveis de cor', async () => {
  const m = await p.avaliar(`(async () => {
    const svg = document.querySelector('.topo .simbolo svg'); const caminho = svg && svg.querySelector('path');
    const fonte = await fetch('/fontes/pu-texto.woff2');
    const recusas = await Promise.all(['/fontes/nao-existe.woff2', '/fontes/..%2Fservidor.py', '/fontes/sub/pu-texto.woff2', '/ilustracoes/x.js', '/servidor.py', '/fontes/pu-texto.svg', '/ilustracoes/pu-texto.woff2'].map(async u => (await fetch(u)).status));
    await document.fonts.load('16px "Atkinson Hyperlegible Next"');
    const raiz = getComputedStyle(document.documentElement);
    return {logo: Boolean(caminho) && caminho.getAttribute('fill-rule') === 'evenodd' && caminho.getAttribute('d').startsWith('M256 0a256'),
      largura: Math.round(svg.getBoundingClientRect().width), cor: getComputedStyle(svg).color,
      fonte: [fonte.status, fonte.headers.get('content-type')], recusas,
      carregada: [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Atkinson Hyperlegible Next' && f.status === 'loaded'),
      variaveis: ['--marca', '--azul-mar', '--roxo-ipe-noite', '--fonte-texto'].map(v => raiz.getPropertyValue(v).trim().split(',')[0])};
  })()`);
  igual(m.logo, true, 'círculo com a pata vazada no topo'); igual(m.largura, 32, 'símbolo de 32 px'); igual(m.cor, 'rgb(0, 0, 0)', 'círculo preto no topo');
  igual(m.fonte, [200, 'font/woff2'], 'fonte servida pelo próprio site'); igual(m.recusas, [404, 404, 404, 404, 404, 404, 404], 'só nomes simples, woff2 em fontes/ e webp ou png em ilustracoes/');
  const expressoes = ['app/servidor.py', 'ambiente/servidor.py', 'gerenciador/servidor.py'].map(f => (fs.readFileSync(path.join(RAIZ, f), 'utf8').match(/r'(\/\(\?:fontes\/[^']+)'/) || [])[1]);
  certo(expressoes[0] && expressoes.every(e => e === expressoes[0]), 'mesma expressão de arquivos estáticos nos três servidores: ' + JSON.stringify(expressoes));
  igual(m.carregada, true, 'fonte carrega com a política de conteúdo');
  igual(m.variaveis, ['#000000', '#2747F5', '#A78BFF', '"Atkinson Hyperlegible Next"'], 'variáveis de cor e de fonte da direção nova');
});

// ---------- Entrada pública: GitHub Pages + intermediário (simulado dentro do Chrome) ----------
await p.fechar();
p = await chrome.novaPagina({largura: 390, altura: 844});
await p.s('Emulation.setTimezoneOverride', {timezoneId: FUSO_DE_DIA});
const fila = new Map(); let pedidosPublicos = 0;
await p.s('Fetch.enable', {patterns: [{urlPattern: INTERMEDIARIO + '/*'}]});
const cors = [{name: 'Access-Control-Allow-Origin', value: URL_PUBLICA}, {name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization'}, {name: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS'}, {name: 'Content-Type', value: 'application/json'}];
const responderFetch = (requestId, status, corpo) => p.s('Fetch.fulfillRequest', {requestId, responseCode: status, responseHeaders: cors, body: Buffer.from(JSON.stringify(corpo)).toString('base64')});
const PERMITIDO = (metodo, caminho) => (metodo === 'GET' && ['/api/configuracao', '/api/painel', '/api/dispositivos'].includes(caminho)) || (metodo === 'POST' && ['/api/entrar', '/api/cadastro', '/api/sair', '/api/dispositivos'].includes(caminho)) || (['GET', 'POST'].includes(metodo) && /^\/api\/questoes\/[1-9][0-9]{0,5}$/.test(caminho));
const recusados = []; const maiores = [];
p.aoEvento('Fetch.requestPaused', async ({requestId, request}) => {
  try {
    const u = new URL(request.url);
    if (request.method === 'OPTIONS') return await p.s('Fetch.fulfillRequest', {requestId, responseCode: 204, responseHeaders: cors});
    if (u.pathname === '/pedido') {
      const corpo = JSON.parse(request.postData); pedidosPublicos++;
      // Mesma lista de operações do intermediário publicado: a interface não pode depender de rota nova.
      if (!PERMITIDO(corpo.metodo, corpo.caminho)) { recusados.push(`${corpo.metodo} ${corpo.caminho}`); return await responderFetch(requestId, 400, {erro: 'Operação não permitida.'}); }
      const r = await fetch(URL_LOCAL + corpo.caminho, {method: corpo.metodo, headers: {Origin: URL_LOCAL, 'Content-Type': 'application/json', Cookie: 'sessao=' + (corpo.token || '')}, body: corpo.metodo === 'POST' ? JSON.stringify(corpo.dados || {}) : undefined});
      const dados = await r.json();
      if (['/api/entrar', '/api/cadastro'].includes(corpo.caminho)) { const achado = (r.headers.get('set-cookie') || '').match(/sessao=([^;]+)/); if (achado) dados.sessao = achado[1]; }
      const resultado = {status: r.status, dados}; const tamanho = Buffer.byteLength(JSON.stringify(resultado));
      if (tamanho > 100000) maiores.push(`${corpo.caminho}: ${tamanho}`);
      const id = crypto.randomUUID(); fila.set(id, resultado);
      return await responderFetch(requestId, 202, {id, recibo: 'recibo-' + id});
    }
    if (u.pathname.startsWith('/resultado/')) { const id = u.pathname.split('/').pop(); const r = fila.get(id); fila.delete(id); return await responderFetch(requestId, r ? 200 : 404, r || {erro: 'Solicitação expirada.'}); }
    await responderFetch(requestId, 404, {erro: 'Operação não encontrada.'});
  } catch (e) { await p.s('Fetch.failRequest', {requestId, errorReason: 'Failed'}).catch(() => {}); }
});
await item('endereços próprios: /criar-conta/ abre a entrada pública já no cadastro, com o foco no nome', async () => {
  await p.tamanho(390, 844); await p.ir(URL_PUBLICA + '/criar-conta/'); await p.esperar('document.querySelector("#nome")'); await dormir(300);
  igual(await p.avaliar('document.documentElement.dataset.publico'), '1', 'modo público');
  igual(await p.texto('#titulo-acesso'), 'Crie sua conta', 'título do cadastro'); igual(await p.avaliar('document.activeElement.id'), 'nome', 'foco no nome');
  certo(await p.avaliar('(() => { const r = document.querySelector("#entrar").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; })()'), 'rolou até o formulário');
  igual(await p.avaliar('document.title'), 'Criar conta no Pé na Universidade (PU)', 'título próprio');
  // Sem pedido de cadastro, a raiz continua abrindo no Entrar.
  await p.ir(URL_PUBLICA + '/'); await p.esperar('document.querySelector("#acesso")'); igual(await p.texto('#titulo-acesso'), 'Entre para estudar', 'raiz no Entrar');
});
await item('endereços próprios: página de leitura sem JavaScript, sem pedido para fora e sem rolagem lateral em 320 e 390 px', async () => {
  const pedidos = []; p.aoEvento('Network.requestWillBeSent', e => { if (/^https?:/.test(e.request.url)) pedidos.push(e.request.url); });
  for (const largura of [320, 390]) {
    await p.tamanho(largura, 800); await p.ir(URL_PUBLICA + '/provas-anteriores/'); await p.avaliar('document.fonts.ready.then(() => true)');
    certo(await p.semRolagemLateral(), 'sem rolagem lateral em ' + largura);
  }
  igual(pedidos.filter(u => !u.startsWith(URL_PUBLICA)), [], 'pedidos para fora do site');
  // Scripts: o quadro.js, que tira a página de um quadro de outro site (achado N5), e o medicao.js (aviso da medição), do próprio site e sem nada embutido.
  igual(await p.avaliar('[...document.scripts].filter(s => s.type !== "application/ld+json").map(s => [s.getAttribute("src").split("?")[0], s.textContent.trim()])'), [['/paginas/quadro.js', ''], ['/paginas/medicao.js', '']], 'só o quadro.js e o medicao.js como scripts executáveis (sem aceite, nada da coleta)');
  igual(await p.avaliar('[...document.querySelectorAll("a.botao")].map(a => a.getAttribute("href"))'), ['/criar-conta/'], 'chamada única para a porta do cadastro');
  igual(await p.avaliar('getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0]'), '"Bricolage Grotesque"', 'fonte de títulos da identidade');
});
await item('medição anônima: aviso na entrada pública, nada carregado antes do aceite, Recusar lembra a escolha e Tudo bem carrega o script com data-cliente pu', async () => {
  await p.tamanho(390, 844); await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")');
  await p.avaliar('localStorage.removeItem("pu.medicao.v1")'); await p.recarregar(); await p.esperar('document.querySelector("#acesso")');
  certo(await p.existe('.aviso-medicao'), 'aviso visível sem escolha');
  igual(await p.avaliar('[...document.querySelectorAll(".aviso-medicao button")].map(b => b.innerText.trim())'), ['Tudo bem', 'Recusar'], 'botões');
  certo(await p.avaliar('[...document.querySelectorAll(".aviso-medicao button")].every(b => b.getBoundingClientRect().height >= 44)'), 'botões com 44 px');
  igual(await p.existe('script[data-cliente]'), false, 'nenhum script de medição antes do aceite');
  await p.clicar('.aviso-medicao [data-medicao=nao]');
  igual(await p.existe('.aviso-medicao'), false, 'aviso some'); igual(await p.existe('script[data-cliente]'), false, 'nada carregado depois de recusar');
  await p.recarregar(); await p.esperar('document.querySelector("#acesso")'); await dormir(300);
  igual(await p.existe('.aviso-medicao'), false, 'recusa lembrada'); igual(await p.existe('script[data-cliente]'), false, 'recusa lembrada sem script');
  await p.avaliar('location.hash = "#privacidade"'); await p.esperar('document.querySelector("#estado-medicao [data-medicao]")');
  certo((await p.texto('#estado-medicao')).includes('recusou'), 'privacidade mostra a recusa');
  await p.clicar('#estado-medicao [data-medicao=sim]');
  igual(await p.avaliar('(() => { const t = document.querySelector("script[data-cliente]"); return t && [t.dataset.cliente, t.dataset.caixa, t.dataset.caminhos, t.getAttribute("src")]; })()'), ['pu', 'https://ginga-medicao-caixa.ginga-midia.workers.dev/coleta', '/,/criar-conta,/acertos-e-nota-enem,/calculadora-nota-enem,/calendario-vestibulares,/notas-de-corte,/obras-obrigatorias,/plano-de-estudo,/provas-anteriores,/temas-de-redacao-enem', '/coleta-ginga.js'], 'tag da coleta');
  await p.avaliar('localStorage.removeItem("pu.medicao.v1")'); await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")');
  await p.clicar('.aviso-medicao [data-medicao=sim]'); await dormir(300);
  igual(await p.avaliar('document.querySelectorAll("script[data-cliente=pu]").length'), 1, 'um script depois do Tudo bem');
  await p.recarregar(); await p.esperar('document.querySelector("#acesso")'); await dormir(300);
  igual(await p.avaliar('document.querySelectorAll("script[data-cliente=pu]").length'), 1, 'aceite lembrado: o script volta sem aviso');
  igual(await p.existe('.aviso-medicao'), false, 'sem aviso depois do aceite');
  certo((await fetch(URL_PUBLICA + '/coleta-ginga.js')).ok, 'coleta-ginga.js servido na raiz do site');
  certo((await p.avaliar('document.querySelector("meta[http-equiv=Content-Security-Policy]").content')).includes('https://ginga-medicao-caixa.ginga-midia.workers.dev'), 'caixa liberada na política de conteúdo');
  certo(await p.semRolagemLateral(), 'sem rolagem lateral');
});
await item('medição anônima numa página solta: aviso igual ao da entrada, nada antes do aceite, escolha dividida com o app e caminhos verdadeiros', async () => {
  const PAGINA = URL_PUBLICA + '/provas-anteriores/';
  const CAMINHOS = '/,/criar-conta,/acertos-e-nota-enem,/calculadora-nota-enem,/calendario-vestibulares,/notas-de-corte,/obras-obrigatorias,/plano-de-estudo,/provas-anteriores,/temas-de-redacao-enem';
  const limpar = async () => { await p.avaliar('localStorage.removeItem("pu.medicao.v1")'); await p.recarregar(); };
  await p.tamanho(390, 844);
  // O texto do aviso da entrada é o modelo.
  await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")'); await limpar(); await p.esperar('document.querySelector(".aviso-medicao")');
  const modelo = await p.avaliar('document.querySelector(".aviso-medicao p").firstChild.textContent');
  // Sem escolha: o aviso aparece, com os mesmos botões, e nada da coleta é carregado.
  await p.ir(PAGINA); await limpar(); await p.esperar('document.querySelector(".aviso-medicao")');
  igual(await p.avaliar('document.documentElement.dataset.publico'), '1', 'página solta no modo público');
  igual(await p.avaliar('document.querySelector(".aviso-medicao p").firstChild.textContent'), modelo, 'mesmo texto do aviso da entrada');
  igual(await p.avaliar('document.querySelector(".aviso-medicao a").getAttribute("href")'), '/#privacidade', 'link para a política de privacidade');
  igual(await p.avaliar('[...document.querySelectorAll(".aviso-medicao button")].map(b => b.innerText.trim())'), ['Tudo bem', 'Recusar'], 'botões do aviso');
  certo(await p.avaliar('[...document.querySelectorAll(".aviso-medicao button")].every(b => b.getBoundingClientRect().height >= 44)'), 'botões com 44 px');
  igual(await p.existe('script[data-cliente]'), false, 'nenhuma coleta antes do aceite');
  igual(await p.avaliar('localStorage.getItem("pu.medicao.v1")'), null, 'nada gravado antes da escolha');
  for (const largura of [320, 390]) { await p.tamanho(largura, 700); certo(await p.semRolagemLateral(), 'sem rolagem lateral com o aviso em ' + largura); }
  await p.tamanho(390, 844);
  const caixa = await p.avaliar('document.querySelector(".aviso-medicao").getBoundingClientRect().toJSON()');
  certo(caixa.bottom <= 844 && caixa.left >= 0 && caixa.right <= 390, 'aviso dentro da tela');
  certo((await p.avaliar('document.querySelector("meta[http-equiv=Content-Security-Policy]").content')).includes("connect-src https://ginga-medicao-caixa.ginga-midia.workers.dev;"), 'só a caixa liberada no connect-src');
  // Recusar: o aviso some, nada é carregado e a recusa vale também na recarga e na entrada.
  await p.clicar('.aviso-medicao [data-medicao=nao]');
  igual(await p.existe('.aviso-medicao'), false, 'aviso some depois de Recusar'); igual(await p.existe('script[data-cliente]'), false, 'nada carregado depois de Recusar');
  igual(await p.avaliar('localStorage.getItem("pu.medicao.v1")'), '"nao"', 'recusa gravada na mesma chave do app');
  await p.recarregar(); await dormir(300);
  igual(await p.existe('.aviso-medicao'), false, 'recusa lembrada'); igual(await p.existe('script[data-cliente]'), false, 'recusa lembrada sem coleta');
  await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")'); await dormir(300);
  igual(await p.existe('.aviso-medicao'), false, 'a entrada respeita a recusa feita na página solta');
  // Tudo bem numa página solta: uma tag, com os mesmos atributos do app.
  await p.ir(PAGINA); await limpar(); await p.esperar('document.querySelector(".aviso-medicao")');
  const antes = await p.avaliar('Object.keys(localStorage).sort()');
  // O Chrome de teste se declara automatizado e a coleta não mede navegador assim: no teste ele se declara comum, e a rede é simulada (nada sai).
  await p.avaliar('Object.defineProperty(navigator, "webdriver", {get: () => false}); window.__envios = []; window.fetch = (u, o) => { window.__envios.push([u, o && o.body]); return Promise.resolve(new Response("")); }');
  await p.clicar('.aviso-medicao [data-medicao=sim]'); await dormir(400);
  igual(await p.existe('.aviso-medicao'), false, 'aviso some depois de Tudo bem');
  igual(await p.avaliar('[...document.querySelectorAll("script[data-cliente]")].map(t => [t.dataset.cliente, t.dataset.caixa, t.dataset.caminhos, t.getAttribute("src")])'), [['pu', 'https://ginga-medicao-caixa.ginga-midia.workers.dev/coleta', CAMINHOS, '/coleta-ginga.js']], 'uma tag da coleta com data-cliente pu');
  igual(await p.avaliar('Object.keys(localStorage).sort()'), [...new Set([...antes, 'pu.medicao.v1'])].sort(), 'a única gravação no aparelho é a escolha');
  igual(await p.avaliar('document.cookie'), '', 'nenhum cookie');
  const envios = await p.avaliar('window.__envios.map(e => [e[0], JSON.parse(e[1])])');
  igual(envios.map(e => e[0]), envios.map(() => 'https://ginga-medicao-caixa.ginga-midia.workers.dev/coleta'), 'só para a caixa');
  igual(envios[0][1].c + ' ' + envios[0][1].e + ' ' + envios[0][1].p, 'pu pagina /provas-anteriores/', 'a página solta sai com o caminho verdadeiro');
  await p.recarregar(); await dormir(300);
  igual(await p.avaliar('document.querySelectorAll("script[data-cliente=pu]").length'), 1, 'aceite lembrado: a coleta volta sem aviso'); igual(await p.existe('.aviso-medicao'), false, 'sem aviso depois do aceite');
  // A escolha feita no app vale na página solta.
  await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")'); await limpar(); await p.esperar('document.querySelector(".aviso-medicao")');
  await p.clicar('.aviso-medicao [data-medicao=sim]'); await dormir(300);
  await p.ir(PAGINA); await dormir(400);
  igual(await p.existe('.aviso-medicao'), false, 'a página solta respeita o aceite feito na entrada'); igual(await p.avaliar('document.querySelectorAll("script[data-cliente=pu]").length'), 1, 'coleta carregada na página solta');
  // Caminhos: o que não está na lista vira /outros e código ou dado pessoal no endereço vira :id.
  const caminhoDe = async endereco => {
    await p.ir(PAGINA); await limpar(); await p.esperar('document.querySelector(".aviso-medicao")');
    await p.avaliar(`Object.defineProperty(navigator, "webdriver", {get: () => false}); history.replaceState(null, '', ${JSON.stringify(endereco)}); window.__envios = []; window.fetch = (u, o) => { window.__envios.push(JSON.parse(o.body)); return Promise.resolve(new Response("")); }`);
    await p.clicar('.aviso-medicao [data-medicao=sim]'); await dormir(300);
    return (await p.avaliar('window.__envios.find(e => e.e === "pagina")')).p;
  };
  igual(await caminhoDe('/painel/aluno/'), '/outros', 'tela fora da lista');
  igual(await caminhoDe('/criar-conta/convite-12345678/'), '/criar-conta/:id/', 'código no endereço');
  igual(await caminhoDe('/calculadora-nota-enem/'), '/calculadora-nota-enem/', 'página de leitura com o caminho verdadeiro');
  igual(await caminhoDe('/notas-de-corte/fuvest/'), '/notas-de-corte/fuvest/', 'notas de corte com o caminho verdadeiro');
  igual(await caminhoDe('/index.html'), '/outros', 'arquivo fora da lista');
  await p.avaliar('localStorage.removeItem("pu.medicao.v1")');
});
await item('entrada pública: cadastro pelo intermediário cai direto na questão', async () => {
  await p.ir(URL_PUBLICA); await p.esperar('document.querySelector("#acesso")');
  igual(await p.avaliar('document.documentElement.dataset.publico'), '1', 'modo público');
  await p.clicar('#trocar'); await p.preencher('#nome', 'Publica'); await p.preencher('#email', 'publica@example.com'); await p.preencher('#senha', 'Senha longa de teste 123!');
  await p.clicar('#acesso button[type=submit]'); await questaoPronta();
  certo(/^[A-Za-z0-9_-]{20,100}$/.test(await p.avaliar('JSON.parse(localStorage.getItem("pu.sessao.v1")).token')), 'sessão guardada sem senha');
  certo(!(await p.avaliar('JSON.stringify(localStorage)')).includes('Senha longa'), 'senha fora do aparelho');
});
await item('entrada pública: responder e seguir gasta uma viagem só', async () => {
  await dormir(1200); const antes = pedidosPublicos;
  await responder(); await seguinte(); await questaoPronta();
  const gasto = pedidosPublicos - antes; certo(gasto <= 2, 'viagens para responder e abrir a próxima: ' + gasto);
  await dormir(800);
});
await item('entrada pública: mascote escolhido na conta aparece no menu com o arquivo servido pelo site', async () => {
  await p.avaliar('location.hash = "#conta"'); await p.esperar('document.querySelector("[data-mascote=onca]")');
  await p.clicar('[data-mascote=onca]'); await dormir(300);
  igual(await p.avaliar('document.querySelector(".mascote-menu").getAttribute("src")'), '/app/public/mascotes/mascote-onca.svg', 'caminho do mascote');
  certo(await p.avaliar('document.querySelector(".mascote-menu").naturalWidth > 0 && [...document.querySelectorAll(".mascote-opcao img")].every(i => i.naturalWidth > 0)'), 'SVG carregados no endereço público');
  certo(await p.semRolagemLateral(), 'sem rolagem lateral');
  await p.clicar('#sem-mascote'); await p.avaliar('location.hash = "#estudar"'); await questaoPronta();
});
await item('entrada pública: recarregar mantém a sessão e abre na questão', async () => {
  await p.recarregar(); await questaoPronta(); igual(await hoje(), '1 de 5', 'ritmo preservado');
  await p.avaliar('location.hash = "#conta"'); await p.esperar('document.querySelector("[data-revogar]")');
  await p.clicar('#sair'); await p.esperar('document.querySelector("#acesso")');
  igual(await p.avaliar('localStorage.getItem("pu.sessao.v1")'), null, 'sessão apagada ao sair');
});
await item('entrada pública: só operações aceitas pelo intermediário e respostas abaixo de 100 KB', async () => { igual(recusados, [], 'operações recusadas'); igual(maiores, [], 'respostas grandes'); });
await item('entrada pública: logo da pata no topo, ícones do manifesto e as quatro fontes servidas pelo próprio site', async () => {
  // A política de conteúdo da entrada só deixa o navegador conversar com o intermediário: manifesto e ícones são conferidos daqui, como o GitHub Pages os serve.
  const pedir = async u => (await fetch(new URL(u, URL_PUBLICA + '/'))).status;
  const manifesto = await (await fetch(URL_PUBLICA + '/manifest.webmanifest')).json();
  igual(await Promise.all(manifesto.icons.map(i => pedir(i.src))), [200, 200, 200, 200], 'ícones do manifesto');
  igual(manifesto.icons.filter(i => i.purpose === 'maskable').length, 1, 'um ícone com máscara');
  const m = await p.avaliar(`(async () => {
    for (const f of ['16px "Atkinson Hyperlegible Next"', 'italic 16px "Atkinson Hyperlegible Next"', '700 40px "Bricolage Grotesque"', '20px "Newsreader"', '16px "JetBrains Mono"']) await document.fonts.load(f);
    return {favicon: document.querySelector('link[rel=icon]').getAttribute('href'), apple: document.querySelector('link[rel=apple-touch-icon]').getAttribute('href'),
      // "Bricolage reserva" é a Arial do próprio aparelho (local()), reserva das telas de dentro: não vem de arquivo.
      carregadas: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')).filter(f => f !== 'Bricolage reserva'))].sort(),
      logo: Boolean(document.querySelector('.topo .simbolo svg path[fill-rule=evenodd]'))};
  })()`);
  igual(m.logo, true, 'logo da pata no topo'); igual([await pedir(m.favicon), await pedir(m.apple)], [200, 200], 'favicon e ícone da tela inicial');
  igual(m.carregadas, ['Atkinson Hyperlegible Next', 'Bricolage Grotesque', 'JetBrains Mono', 'Newsreader'], 'fontes carregadas');
});
await item('entrada pública sem erro de JavaScript', async () => { igual(p.erros.filter(e => !/favicon/.test(e)), [], 'erros'); });

await chrome.fechar(); servidor.kill(); estatico.close(); fs.rmSync(pasta, {recursive: true, force: true});
const falhas = resultados.filter(([, ok]) => !ok).length;
console.log(`\n${resultados.length - falhas} de ${resultados.length} itens passaram.`);
process.exit(falhas ? 1 : 0);
