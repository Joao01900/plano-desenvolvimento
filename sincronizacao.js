// =====================================================
// PEÇA 3 — SINCRONIZADOR
// Mantém PC e celular iguais. Num pedido só: envia o que mudou
// aqui e recebe o que mudou lá.
// Quando: ao abrir, ao voltar para o app, 2 segundos depois da
// última mudança e a cada 3 horas com o app aberto (não precisa de pressa).
// =====================================================

const Sincronizacao = (() => {
  let timer = null;
  let emAndamento = false;
  let deNovo = false;
  let aoMudarStatus = () => {};

  const configurar = (f) => { aoMudarStatus = f; };

  function agendar(espera = 2000) {
    clearTimeout(timer);
    timer = setTimeout(agora, espera);
  }

  async function agora() {
    clearTimeout(timer);
    if (!Conta.logado()) return;
    if (!navigator.onLine) { aoMudarStatus('offline'); return; }
    if (emAndamento) { deNovo = true; return; }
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
      if (deNovo) { deNovo = false; agendar(300); }
    }
  }

  function iniciar() {
    Dados.quandoMudar(() => { if (Dados.meta().pendentes.length) agendar(); });
    document.addEventListener('visibilitychange', () => { if (Conta.logado()) agora(); });
    window.addEventListener('online', () => agora());
    setInterval(() => { if (document.visibilityState === 'visible') agora(); }, 3 * 60 * 60 * 1000); // 3 horas
    agora();
  }

  return { configurar, iniciar, agora };
})();
