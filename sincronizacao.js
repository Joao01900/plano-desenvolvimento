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
      const enviar = Dados.pendentesParaEnviar();
      const r = await Conta.pedir('/sync', { metodo: 'POST', dados: { desde: Dados.meta().ultimaSync, registros: enviar } });
      Dados.confirmarEnvio(enviar);
      const m = Dados.meta();
      m.ultimaSync = r.agora;
      Dados.salvarMeta(m);
      Dados.aplicarDoServidor(r.registros, r.imagens);
      aoMudarStatus('ok');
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

  function iniciar() {
    Dados.quandoMudar(() => aoMudarStatus(Dados.meta().pendentes.length ? 'guardado' : 'ok'));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Conta.logado()) seVenceu(); });
    window.addEventListener('online', () => seVenceu());
    setInterval(() => { if (document.visibilityState === 'visible') seVenceu(); }, VERIFICAR_A_CADA);
    seVenceu(); // aparelho novo (nunca sincronizou) cai aqui e sincroniza na hora
  }

  return { configurar, iniciar, agora, proxima };
})();
