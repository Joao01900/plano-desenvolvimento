// =====================================================
// PEÇA 1 — DADOS E REGRAS
// Guarda tudo no aparelho (localStorage) e sabe o que ainda
// precisa subir para o servidor.
//
// Tudo no app é um "registro". Existem 3 tipos:
//  item   → { id, tipo:'item', titulo, descricao,
//              categoria:'projeto'|'objetivo'|'ideia',
//              status:'pendente'|'desenvolvimento'|'concluido' }
//  treino → { id, tipo:'treino', texto, feitoEm:'2026-11-28'|null, ordem }
//  estudo → { id, tipo:'estudo', texto, feitoEm, ordem }
// Todos têm criadoEm, atualizadoEm e apagado (apagar vira uma "marca",
// para o servidor avisar os outros aparelhos).
// As imagens dos banners ficam separadas: { treino: 'data:...', estudo: '...' }
// =====================================================

const Dados = (() => {
  const CHAVE_REG = 'plano-registros';
  const CHAVE_IMG = 'plano-imagens';
  const CHAVE_META = 'plano-meta';

  function ler(chave, padrao) {
    try {
      const t = localStorage.getItem(chave);
      return t ? JSON.parse(t) : padrao;
    } catch { return padrao; }
  }
  function gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch (e) { console.warn('Não salvou', chave, e); return false; }
  }

  let registros = ler(CHAVE_REG, {});   // { id: registro }
  let imagens = ler(CHAVE_IMG, {});     // { treino: url, estudo: url }
  const ouvintes = [];

  const meta = () => ({ token: null, ultimaSync: 0, pendentes: [], ...ler(CHAVE_META, {}) });
  const salvarMeta = (m) => gravar(CHAVE_META, m);

  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const hoje = (d = new Date()) => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function avisar() { ouvintes.forEach((f) => f()); }
  const quandoMudar = (f) => ouvintes.push(f);

  // Salva um registro e marca para subir ao servidor
  function salvar(reg) {
    const agora = Date.now();
    const final = { criadoEm: agora, apagado: false, ...reg, atualizadoEm: Math.max(agora, (registros[reg.id]?.atualizadoEm || 0) + 1) };
    registros[final.id] = final;
    gravar(CHAVE_REG, registros);
    const m = meta();
    if (!m.pendentes.includes(final.id)) m.pendentes.push(final.id);
    salvarMeta(m);
    avisar();
    return final;
  }

  const apagar = (id) => registros[id] && salvar({ ...registros[id], apagado: true });
  const obter = (id) => (registros[id] && !registros[id].apagado ? registros[id] : null);

  function listar(tipo, filtro = () => true) {
    return Object.values(registros)
      .filter((r) => r.tipo === tipo && !r.apagado && filtro(r))
      .sort((a, b) => (tipo === 'item' ? b.atualizadoEm - a.atualizadoEm : (a.ordem - b.ordem) || (a.criadoEm - b.criadoEm)));
  }

  // ---- Itens (projetos, objetivos, ideias) ----
  const itensDoStatus = (status) => listar('item', (r) => r.status === status);
  const novoItem = (dados) => salvar({ id: novoId(), tipo: 'item', titulo: '', descricao: '', categoria: 'projeto', status: 'pendente', ...dados });

  // ---- Treino e Estudo do dia (checklist que zera todo dia) ----
  const doDia = (tipo) => listar(tipo);
  const feitoHoje = (r) => r.feitoEm === hoje();
  function progresso(tipo) {
    if (tipo === 'treino') {
      const ex = TreinoPlano.doDia().exercicios;
      return { feitos: ex.filter((e) => treinoFeito(e.chave)).length, total: ex.length };
    }
    const lista = doDia(tipo);
    return { feitos: lista.filter(feitoHoje).length, total: lista.length };
  }

  // ---- Leitura: livros e anotações ----
  // livro → { id, tipo:'livro', titulo, autor, avaliacao, status:'iniciar'|'lendo'|'terminado',
  //           totalPaginas, totalPosicoes, posicao, inicio:'2026-11-29', fim }
  // nota  → { id, tipo:'nota', livroId, texto, pagina }
  // Página atual = posição atual ÷ total de posições × total de páginas
  const statusLivro = (l) => l.status || (l.lido ? 'terminado' : 'lendo'); // livros da versão anterior
  function paginaAtual(l) {
    if (!l.totalPosicoes || !l.totalPaginas) return 0;
    return Math.min(l.totalPaginas, Math.round((l.posicao / l.totalPosicoes) * l.totalPaginas));
  }
  function porcentagem(l) {
    if (statusLivro(l) === 'terminado') return 100;
    return l.totalPosicoes ? Math.min(100, Math.round((l.posicao / l.totalPosicoes) * 100)) : 0;
  }
  // Dias em leitura: do dia em que começou até hoje (ou até o dia em que terminou), contando os dois
  function diasLendo(l) {
    if (!l.inicio) return 0;
    const ate = l.fim && statusLivro(l) === 'terminado' ? l.fim : hoje();
    const [a, b] = [l.inicio, ate].map((d) => Date.UTC(...d.split('-').map((n, k) => Number(n) - (k === 1 ? 1 : 0))));
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }
  const livros = (status) => listar('livro', (l) => !status || statusLivro(l) === status).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  // Mudar de status grava as datas: começou a ler = início; terminou = fim
  function comStatus(l, status) {
    const n = { ...l, status };
    if (status === 'lendo') { n.inicio = l.inicio || hoje(); n.fim = null; }
    if (status === 'terminado') { n.inicio = l.inicio || hoje(); n.fim = hoje(); n.posicao = l.totalPosicoes || l.posicao; }
    if (status === 'iniciar') { n.inicio = null; n.fim = null; }
    return n;
  }
  const novoLivro = (dados) => salvar(comStatus({ id: novoId(), tipo: 'livro', titulo: '', autor: '', avaliacao: 0, totalPaginas: 0, totalPosicoes: 0, posicao: 0, inicio: null, fim: null, ...dados }, dados.status || 'lendo'));
  const mudarStatusLivro = (id, status) => registros[id] && salvar(comStatus(registros[id], status));
  const notasDoLivro = (livroId) => listar('nota', (n) => n.livroId === livroId).sort((a, b) => b.criadoEm - a.criadoEm);
  const novaNota = (livroId, texto, pagina) => salvar({ id: novoId(), tipo: 'nota', livroId, texto, pagina });
  function apagarLivro(id) {
    notasDoLivro(id).forEach((n) => apagar(n.id));
    apagar(id);
  }

  // ---- Filmes ----
  // filme → { id, tipo:'filme', titulo, diretor, generos, ano, nota, status:'assistir'|'assistido', assistidoEm }
  const filmes = (status) => listar('filme', (f) => !status || f.status === status).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  const novoFilme = (dados) => salvar({ id: novoId(), tipo: 'filme', titulo: '', diretor: '', generos: '', ano: 0, nota: 0, status: 'assistir', assistidoEm: null, ...dados,
    ...(dados.status === 'assistido' && !dados.assistidoEm ? { assistidoEm: hoje() } : {}) });
  function mudarStatusFilme(id, status) {
    const f = registros[id];
    if (!f) return;
    salvar({ ...f, status, assistidoEm: status === 'assistido' ? (f.assistidoEm || hoje()) : null });
  }

  // ---- Sequência de dias (🔥) ----
  // Um dia conta se você marcou pelo menos 1 item daquele tipo nele.
  // Se hoje ainda não marcou nada, a sequência de ontem continua "viva"
  // até a meia-noite (fezHoje = false avisa isso na tela).
  function sequencia(tipo) {
    const dias = new Set(Object.values(registros).filter((r) => r.tipo === tipo && !r.apagado && r.feitoEm).map((r) => r.feitoEm));
    const d = new Date();
    const fezHoje = dias.has(hoje(d));
    if (!fezHoje) d.setDate(d.getDate() - 1);
    let dias_seguidos = 0;
    while (dias.has(hoje(d))) { dias_seguidos++; d.setDate(d.getDate() - 1); }
    return { dias: dias_seguidos, fezHoje };
  }

  // ---- Grade de estudos (vem do EstudoPlano) ----
  // ✓ permanente: o registro guarda o dia em que você marcou como estudado.
  const conteudoEstudado = (id) => obter(id); // devolve o registro (com feitoEm) ou null
  function marcarConteudo(id, nome, estudado) {
    if (estudado) salvar({ ...(registros[id] || {}), id, tipo: 'estudo', texto: nome, feitoEm: hoje(), ordem: 0, apagado: false });
    else apagar(id);
  }
  function progressoMaterias(materias) {
    let feitos = 0, total = 0;
    for (const m of materias) for (const c of m.conteudos) { total++; if (obter(c.id)) feitos++; }
    return { feitos, total };
  }

  // ---- Treino do dia (vem do TreinoPlano) ----
  // Cada ✓ vira um registro "treino-2026-11-28-EX13". Assim fica um
  // histórico de tudo que você fez, e amanhã começa tudo desmarcado.
  const idTreino = (chave, dia = hoje()) => `treino-${dia}-${chave}`;
  const treinoFeito = (chave) => Boolean(obter(idTreino(chave)));
  function marcarTreino(chave, nome, feito) {
    const id = idTreino(chave);
    if (feito) salvar({ ...(registros[id] || {}), id, tipo: 'treino', texto: nome, feitoEm: hoje(), ordem: 0, apagado: false });
    else apagar(id);
  }
  function adicionarDoDia(tipo, texto) {
    const ordem = Math.max(0, ...doDia(tipo).map((r) => r.ordem || 0)) + 1;
    return salvar({ id: novoId(), tipo, texto, feitoEm: null, ordem });
  }
  const marcar = (id, feito) => registros[id] && salvar({ ...registros[id], feitoEm: feito ? hoje() : null });

  // ---- Imagens dos banners ----
  const imagem = (id) => imagens[id] || '';
  function guardarImagem(id, url) {
    if (url) imagens[id] = url; else delete imagens[id];
    if (!gravar(CHAVE_IMG, imagens)) console.warn('Imagem não coube no aparelho; fica só no servidor.');
    avisar();
  }

  // ---- Conversa com a sincronização ----
  function pendentesParaEnviar() {
    return meta().pendentes.map((id) => registros[id]).filter(Boolean);
  }
  // Tira da fila só o que não mudou de novo enquanto o envio acontecia
  function confirmarEnvio(enviados) {
    const m = meta();
    const ok = new Set(enviados.filter((r) => registros[r.id]?.atualizadoEm === r.atualizadoEm).map((r) => r.id));
    m.pendentes = m.pendentes.filter((id) => !ok.has(id));
    salvarMeta(m);
  }
  // Aplica o que veio do servidor. Devolve true se algo mudou na tela.
  function aplicarDoServidor(lista, imgs) {
    let mudou = false;
    const pend = new Set(meta().pendentes);
    for (const r of lista || []) {
      const local = registros[r.id];
      if (local && (local.atualizadoEm > r.atualizadoEm || (pend.has(r.id) && local.atualizadoEm >= r.atualizadoEm))) continue;
      if (local && local.atualizadoEm === r.atualizadoEm) continue;
      registros[r.id] = r;
      mudou = true;
    }
    if (mudou) gravar(CHAVE_REG, registros);
    for (const i of imgs || []) {
      if ((imagens[i.id] || '') !== i.url) {
        if (i.url) imagens[i.id] = i.url; else delete imagens[i.id];
        mudou = true;
      }
    }
    if (imgs && imgs.length) gravar(CHAVE_IMG, imagens);
    if (mudou) avisar();
    return mudou;
  }
  function marcarTodosPendentes() {
    const m = meta();
    m.pendentes = Object.keys(registros);
    salvarMeta(m);
  }
  function limparTudo() {
    registros = {}; imagens = {};
    gravar(CHAVE_REG, registros); gravar(CHAVE_IMG, imagens);
  }

  return {
    meta, salvarMeta, hoje, quandoMudar,
    salvar, apagar, obter, itensDoStatus, novoItem,
    doDia, feitoHoje, progresso, adicionarDoDia, marcar, treinoFeito, marcarTreino, conteudoEstudado, marcarConteudo, progressoMaterias, sequencia,
    filmes, novoFilme, mudarStatusFilme,
    livros, novoLivro, mudarStatusLivro, statusLivro, paginaAtual, porcentagem, diasLendo, notasDoLivro, novaNota, apagarLivro,
    imagem, guardarImagem,
    pendentesParaEnviar, confirmarEnvio, aplicarDoServidor, marcarTodosPendentes, limparTudo,
  };
})();
