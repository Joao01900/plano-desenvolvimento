// =====================================================
// PEÇA 3 — SINCRONIZADOR (3 vezes por dia)
// Tudo que você faz é salvo NA HORA no próprio aparelho.
// O servidor só é chamado quando já passaram 8 horas desde a última
// sincronização (≈ 3 vezes por dia). Num pedido só, o app envia tudo o
// que acumulou aqui e recebe o que mudou nos outros aparelhos.
// Isso mantém o gasto do servidor bem baixo.
// Exceções: o primeiro acesso de um aparelho sincroniza na hora, e o
// botão "Sincronizar agora" (Configurações) também.
// =====================================================

const Sincronizacao = (() => {
  const INTERVALO = 8 * 60 * 60 * 1000;   // 8 horas = 3 vezes por dia
  const VERIFICAR_A_CADA = 30 * 60 * 1000; // olha o relógio a cada 30 min com o app aberto
  const LOTE = 250;                        // registros por envio
  let emAndamento = false;
  let aoMudarStatus = () => {};

  const configurar = (f) => { aoMudarStatus = f; };
  const venceu = () => Date.now() - (Dados.meta().ultimaSync || 0) >= INTERVALO;
  const proxima = () => (Dados.meta().ultimaSync || 0) + INTERVALO;

  async function agora() {
    if (!Conta.logado()) return;
    if (!navigator.onLine) { aoMudarStatus('offline'); return; }
    if (emAndamento) return;
    emAndamento = true;
    aoMudarStatus('sincronizando');
    try {
      // 1) Sobe o que acumulou, em lotes de 250 (o servidor aceita até 300 por vez).
      //    Só sai da fila o que o servidor confirmou ter recebido.
      let fila = Dados.pendentesParaEnviar();
      while (fila.length > LOTE) {
        const lote = fila.slice(0, LOTE);
        const r = await Conta.pedir('/sync', { metodo: 'POST', dados: { soEnviar: true, registros: lote } });
        const aceitos = Math.min(lote.length, Number(r.aceitos ?? lote.length));
        if (!aceitos) throw new Error('O servidor não aceitou o envio.');
        Dados.confirmarEnvio(lote.slice(0, aceitos));
        fila = fila.slice(aceitos);
      }
      // 2) Último lote + baixa as novidades, página por página
      const desde = Dados.meta().ultimaSync || 0;
      let pagina = { desde, depoisDe: '' };
      let marco = null;
      for (let n = 0; n < 200; n++) {
        const r = await Conta.pedir('/sync', { metodo: 'POST', dados: { ...pagina, registros: n === 0 ? fila : [] } });
        if (n === 0) Dados.confirmarEnvio(fila.slice(0, Math.min(fila.length, Number(r.aceitos ?? fila.length))));
        marco ??= r.agora;
        Dados.aplicarDoServidor(r.registros, r.imagens);
        if (!r.mais || !r.cursor) break;
        pagina = { desde: r.cursor.versao, depoisDe: r.cursor.id };
      }
      const m = Dados.meta();
      m.ultimaSync = marco;
      Dados.salvarMeta(m);
      aoMudarStatus(Dados.meta().pendentes.length ? 'guardado' : 'ok');
    } catch (erro) {
      console.warn('Falha ao sincronizar:', erro);
      aoMudarStatus('erro', erro.message);
    } finally {
      emAndamento = false;
    }
  }

  // Só sincroniza se já passou o intervalo
  function seVenceu() {
    if (venceu()) agora();
    else aoMudarStatus(Dados.meta().pendentes.length ? 'guardado' : 'ok');
  }

  // Baixa TUDO de novo do servidor (todos os registros e todas as imagens)
  // e reenvia o que este aparelho tem. Serve para "consertar" um aparelho
  // que ficou sem alguma imagem ou dado.
  async function tudoDeNovo() {
    const m = Dados.meta();
    m.ultimaSync = 0;
    Dados.salvarMeta(m);
    Dados.marcarTodosPendentes();
    await agora();
  }

  // Versão dos dados: quando sobe, todo aparelho faz UMA sincronização
  // completa sozinho na próxima vez que abrir o app.
  const VERSAO_DADOS = 2;

  function iniciar() {
    if ((Dados.meta().versaoDados || 0) < VERSAO_DADOS) {
      const m = Dados.meta();
      m.versaoDados = VERSAO_DADOS;
      m.ultimaSync = 0;
      Dados.salvarMeta(m);
    }
    Dados.quandoMudar(() => aoMudarStatus(Dados.meta().pendentes.length ? 'guardado' : 'ok'));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Conta.logado()) seVenceu(); });
    window.addEventListener('online', () => seVenceu());
    setInterval(() => { if (document.visibilityState === 'visible') seVenceu(); }, VERIFICAR_A_CADA);
    seVenceu(); // aparelho novo (nunca sincronizou) cai aqui e sincroniza na hora
  }

  return { configurar, iniciar, agora, proxima, tudoDeNovo };
})();
