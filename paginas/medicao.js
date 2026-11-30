'use strict';
/* Medição anônima de visitas nas páginas de leitura (gerador paginas/gerar.py), com o mesmo consentimento da entrada (app/public/app.js).
   Só no endereço público (<html data-publico="1">) e só depois do "Tudo bem": antes disso nada é carregado nem enviado.
   A escolha fica em pu.medicao.v1 ("sim" ou "nao"), a mesma chave do app, então quem já escolheu lá não vê o aviso aqui.
   Esta é a única coisa que a página grava no aparelho; a coleta (/coleta-ginga.js) não usa cookie nem armazenamento e respeita
   Não rastrear. Texto do aviso, caixa e lista de caminhos iguais aos do app.js (tests/paginas.py confere os três).
   Dominique-Oliveira-Claude🤖🧡, 30/11/2026. */
(() => {
  if (document.documentElement.dataset.publico !== '1') return;
  const CHAVE = 'pu.medicao.v1';
  const CAIXA = 'https://ginga-medicao-caixa.ginga-midia.workers.dev/coleta';
  // Lista explícita: "/" só vale para a entrada; as páginas de leitura saem com o caminho verdadeiro; o resto vira "/outros".
  const CAMINHOS = '/,/criar-conta,/acertos-e-nota-enem,/calculadora-nota-enem,/calendario-vestibulares,/notas-de-corte,/obras-obrigatorias,/plano-de-estudo,/provas-anteriores,/temas-de-redacao-enem';
  const TEXTO = 'O PU mede as visitas de forma anônima, sem cookies e sem ligar a visita a você: páginas abertas, de onde você veio, tempo na página e até onde rolou. Não entram nome, e-mail, respostas nem senha. ';

  const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE)); return v === 'sim' || v === 'nao' ? v : null; } catch { return null; } };
  const gravar = valor => { try { localStorage.setItem(CHAVE, JSON.stringify(valor)); } catch { /* armazenamento bloqueado: vale só nesta página */ } };

  function carregar() {
    if (document.querySelector('script[data-cliente="pu"]')) return;
    const tag = document.createElement('script');
    tag.src = '/coleta-ginga.js'; tag.dataset.cliente = 'pu'; tag.dataset.caixa = CAIXA; tag.dataset.caminhos = CAMINHOS; tag.defer = true;
    document.body.appendChild(tag);
  }

  function decidir(valor) {
    gravar(valor);
    document.querySelector('.aviso-medicao')?.remove();
    if (valor === 'sim') carregar();
  }

  function avisar() {
    if (ler() || document.querySelector('.aviso-medicao')) return;
    const aviso = document.createElement('section');
    aviso.className = 'aviso-medicao'; aviso.setAttribute('aria-label', 'Medição anônima de visitas');
    const texto = document.createElement('p');
    texto.append(TEXTO);
    const saber = document.createElement('a');
    saber.href = '/#privacidade'; saber.textContent = 'Saiba mais';
    texto.append(saber);
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    for (const [valor, rotulo, classe] of [['sim', 'Tudo bem', 'principal'], ['nao', 'Recusar', 'discreto']]) {
      const botao = document.createElement('button');
      botao.type = 'button'; botao.className = classe; botao.dataset.medicao = valor; botao.textContent = rotulo;
      botao.addEventListener('click', () => decidir(valor));
      acoes.append(botao);
    }
    aviso.append(texto, acoes);
    document.body.appendChild(aviso);
  }

  const iniciar = () => { if (ler() === 'sim') carregar(); else avisar(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
