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
  let imagens = ler(CHAVE_IMG, {});     // { treino: url, 'capa-xyz': url, ... } (cópia em memória)
  const ouvintes = [];

  // ---- Onde as imagens ficam guardadas no aparelho ----
  // O localStorage só aguenta ~5 MB e é onde ficam os seus dados. Capas e
  // banners iriam lotar esse espaço; por isso as imagens vão para o
  // IndexedDB (bem maior). Se o IndexedDB não existir, volta ao localStorage.
  const BancoImg = (() => {
    let abrir = null;
    const banco = () => (abrir ||= new Promise((ok, falha) => {
      const req = indexedDB.open('plano', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('imagens');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => falha(req.error);
    }));
    async function operar(modo, f) {
      const db = await banco();
      return new Promise((ok, falha) => {
        const tx = db.transaction('imagens', modo);
        const r = f(tx.objectStore('imagens'));
        tx.oncomplete = () => ok(r?.result);
        tx.onerror = () => falha(tx.error);
        tx.onabort = () => falha(tx.error);
      });
    }
    return {
      disponivel: typeof indexedDB !== 'undefined',
      async lerTudo() {
        const db = await banco();
        return new Promise((ok, falha) => {
          const tudo = {};
          const req = db.transaction('imagens').objectStore('imagens').openCursor();
          req.onsuccess = () => { const c = req.result; if (c) { tudo[c.key] = c.value; c.continue(); } else ok(tudo); };
          req.onerror = () => falha(req.error);
        });
      },
      gravarVarias: (mudancas) => operar('readwrite', (s) => { for (const [id, url] of mudancas) url ? s.put(url, id) : s.delete(id); }),
      limpar: () => operar('readwrite', (s) => s.clear()),
    };
  })();
  let usaBanco = BancoImg.disponivel;
  async function carregarImagens() {
    if (!usaBanco) return;
    try {
      const doBanco = await BancoImg.lerTudo();
      const antigas = Object.entries(ler(CHAVE_IMG, {}));
      if (antigas.length) {
        // Mudança única: passa as imagens do localStorage para o IndexedDB
        await BancoImg.gravarVarias(antigas.filter(([id]) => !(id in doBanco)));
        localStorage.removeItem(CHAVE_IMG);
      }
      imagens = { ...Object.fromEntries(antigas), ...doBanco, ...imagens };
      avisar();
    } catch (e) {
      console.warn('IndexedDB indisponível; imagens ficam no localStorage', e);
      usaBanco = false;
    }
  }
  function persistirImagens(mudancas) {
    if (usaBanco) {
      BancoImg.gravarVarias(mudancas).catch((e) => console.warn('Não salvou imagem no aparelho', e));
    } else if (!gravar(CHAVE_IMG, imagens)) {
      console.warn('Imagem não coube no aparelho; fica só no servidor.');
    }
  }
  const imagensProntas = carregarImagens();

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
    if (tipo === 'alimentacao') {
      const { feitas, total } = situacaoAlimentacao();
      return { feitos: feitas, total };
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
  const novoLivro = (dados) => salvar(comStatus({ id: novoId(), tipo: 'livro', formato: 'kindle', titulo: '', autor: '', avaliacao: 0, totalPaginas: 0, totalPosicoes: 0, posicao: 0, inicio: null, fim: null, ...dados }, dados.status || 'lendo'));
  // Livro físico: não tem posições. Guardamos "posição = página" e "total de posições = total de páginas",
  // assim a página atual, a % e tudo o mais continuam funcionando igual ao Kindle.
  const ehFisico = (l) => l.formato === 'fisico';
  // Kindle: converte uma página em posição (para quem prefere atualizar pela página)
  const posicaoDaPagina = (l, pagina) => (l.totalPaginas && l.totalPosicoes
    ? Math.min(l.totalPosicoes, Math.round((pagina / l.totalPaginas) * l.totalPosicoes)) : pagina);
  const mudarStatusLivro = (id, status) => registros[id] && salvar(comStatus(registros[id], status));
  const notasDoLivro = (livroId) => listar('nota', (n) => n.livroId === livroId).sort((a, b) => b.criadoEm - a.criadoEm);
  // Dia de leitura (para o 🔥 Leitura): conta quando você avança no livro ou faz uma anotação.
  // Um registro por dia ("leitura-2026-12-05"), igual ao treino.
  function marcarLeitura(titulo) {
    const id = `leitura-${hoje()}`;
    salvar({ ...(registros[id] || {}), id, tipo: 'leitura', texto: titulo, feitoEm: hoje(), ordem: 0, apagado: false });
  }
  const novaNota = (livroId, texto, pagina) => {
    const l = obter(livroId);
    if (l) marcarLeitura(l.titulo);
    return salvar({ id: novoId(), tipo: 'nota', livroId, texto, pagina });
  };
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

  // ---- Séries ----
  // serie → { id, tipo:'serie', titulo, criador, generos, ano, nota, status:'assistir'|'assistindo'|'assistido',
  //           temporadas:'1:10,2:8', temporada, episodio, inicio, fim }
  // temporada/episodio = o último episódio que você assistiu (0 = ainda não começou)
  const temporadasDe = (s) => (s.temporadas || '').split(',').filter(Boolean).map((x) => { const [n, e] = x.split(':').map(Number); return { n, eps: e }; });
  const totalEpisodios = (s) => temporadasDe(s).reduce((t, x) => t + x.eps, 0);
  function episodiosVistos(s) {
    if (s.status === 'assistido') return totalEpisodios(s);
    let vistos = 0;
    for (const t of temporadasDe(s)) {
      if (t.n < s.temporada) vistos += t.eps;
      else if (t.n === s.temporada) vistos += Math.min(s.episodio, t.eps);
    }
    return vistos;
  }
  const porcentagemSerie = (s) => { const t = totalEpisodios(s); return t ? Math.min(100, Math.round((episodiosVistos(s) / t) * 100)) : (s.status === 'assistido' ? 100 : 0); };
  const series = (status) => listar('serie', (x) => !status || x.status === status).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  function comStatusSerie(x, status) {
    const n = { ...x, status };
    if (status === 'assistindo') { n.inicio = x.inicio || hoje(); n.fim = null; }
    if (status === 'assistido') { n.inicio = x.inicio || hoje(); n.fim = hoje(); const t = temporadasDe(x).at(-1); if (t) { n.temporada = t.n; n.episodio = t.eps; } }
    if (status === 'assistir') { n.fim = null; }
    return n;
  }
  const novaSerie = (dados) => salvar(comStatusSerie({ id: novoId(), tipo: 'serie', titulo: '', criador: '', generos: '', ano: 0, nota: 0, temporadas: '', temporada: 0, episodio: 0, inicio: null, fim: null, ...dados }, dados.status || 'assistir'));
  const mudarStatusSerie = (id, status) => registros[id] && salvar(comStatusSerie(registros[id], status));
  // Marca até onde você assistiu. Começou a ver? Vai para "Assistindo". Viu o último? "Assistidas".
  function marcarEpisodio(id, temporada, episodio) {
    const x = registros[id];
    if (!x) return;
    const temps = temporadasDe(x);
    const t = temps.find((y) => y.n === temporada);
    episodio = Math.max(0, Math.min(episodio, t ? t.eps : episodio));
    let n = { ...x, temporada, episodio };
    const ultima = temps.at(-1);
    if (ultima && temporada === ultima.n && episodio >= ultima.eps) n = comStatusSerie(n, 'assistido');
    else if ((temporada > 0 && episodio > 0) && x.status !== 'assistindo') n = comStatusSerie(n, 'assistindo');
    salvar(n);
  }
  // Avança 1 episódio (passa para a próxima temporada quando acaba a atual)
  function proximoEpisodio(id) {
    const x = registros[id];
    if (!x) return;
    const temps = temporadasDe(x);
    if (!temps.length) return;
    let ti = temps.findIndex((y) => y.n === x.temporada);
    if (ti < 0) { marcarEpisodio(id, temps[0].n, 1); return; }
    if (x.episodio < temps[ti].eps) marcarEpisodio(id, x.temporada, x.episodio + 1);
    else if (ti + 1 < temps.length) marcarEpisodio(id, temps[ti + 1].n, 1);
  }

  // ---- Jogos ----
  // jogo → { id, tipo:'jogo', titulo, desenvolvedora, generos, plataformas, ano, nota, horas,
  //          status:'jogar'|'jogando'|'zerado', inicio, fim }
  const jogos = (status) => listar('jogo', (j) => !status || j.status === status).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  function comStatusJogo(j, status) {
    const n = { ...j, status };
    if (status === 'jogando') { n.inicio = j.inicio || hoje(); n.fim = null; }
    if (status === 'zerado') { n.inicio = j.inicio || hoje(); n.fim = j.fim || hoje(); }
    if (status === 'jogar') { n.inicio = null; n.fim = null; }
    return n;
  }
  const novoJogo = (dados) => salvar(comStatusJogo({ id: novoId(), tipo: 'jogo', titulo: '', desenvolvedora: '', generos: '', plataformas: '', ano: 0, nota: 0, horas: 0, inicio: null, fim: null, ...dados }, dados.status || 'jogar'));
  const mudarStatusJogo = (id, status) => registros[id] && salvar(comStatusJogo(registros[id], status));
  // ---- O último que você mexeu em cada área (para mostrar no banner) ----
  // Leitura: uma anotação nova também conta como mexer no livro.
  // Filmes: vale tanto filme quanto série.
  function ultimoAtualizado(area) {
    let cands = [];
    if (area === 'leitura') {
      cands = livros().map((l) => ({ reg: l, em: l.atualizadoEm }));
      for (const n of listar('nota')) {
        const l = obter(n.livroId);
        if (l) cands.push({ reg: l, em: n.atualizadoEm });
      }
    } else if (area === 'filmes') {
      cands = [...filmes(), ...series()].map((r) => ({ reg: r, em: r.atualizadoEm }));
    } else if (area === 'jogos') {
      cands = jogos().map((j) => ({ reg: j, em: j.atualizadoEm }));
    }
    if (!cands.length) return null;
    return cands.reduce((a, b) => (b.em > a.em ? b : a));
  }

  // Dias jogando: do dia em que começou até hoje (ou até o dia em que zerou)
  function diasJogando(j) {
    if (!j.inicio) return 0;
    const ate = j.status === 'zerado' && j.fim ? j.fim : hoje();
    const [a, b] = [j.inicio, ate].map((d) => Date.UTC(...d.split('-').map((n, k) => Number(n) - (k === 1 ? 1 : 0))));
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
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

  // ---- Alimentação do dia ----
  // comida → cada coisa lançada: { dia, refeicao, planejado, nome, peso (g), situacao, foto (link do Drive) }
  //   situacao: 'comeu' | 'substituiu' (comeu outra coisa no lugar do planejado) | 'nao' (não comeu / pulou)
  // alimentacao → o dia em que TODAS as refeições (e todos os alimentos do cardápio) ficaram
  //               registrados ("alimentacao-2026-12-07"): é ele que conta o 🔥 Alimentação
  const comidasDoDia = (dia = hoje()) => listar('comida', (c) => c.dia === dia).sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0));
  function situacaoAlimentacao(dia = hoje()) {
    const plano = AlimentacaoPlano.doDia();
    const comidas = comidasDoDia(dia);
    const refeicoes = plano.map((r) => {
      const daqui = comidas.filter((c) => c.refeicao === r.chave);
      const faltam = r.planejados.filter((p) => !daqui.some((c) => c.planejado === p.chave));
      return { ...r, comidas: daqui, faltam, registrada: daqui.length > 0 && faltam.length === 0 };
    });
    return { refeicoes, feitas: refeicoes.filter((r) => r.registrada).length, total: refeicoes.length };
  }
  function atualizarDiaAlimentacao() {
    const { feitas, total } = situacaoAlimentacao();
    const id = `alimentacao-${hoje()}`;
    if (total && feitas === total) salvar({ ...(registros[id] || {}), id, tipo: 'alimentacao', texto: `${total} refeições registradas`, feitoEm: hoje(), ordem: 0, apagado: false });
    else if (obter(id)) apagar(id);
  }
  function lancarComida(d) {
    const r = salvar({ id: novoId(), tipo: 'comida', dia: hoje(), planejado: '', foto: '', ...d });
    atualizarDiaAlimentacao();
    return r;
  }
  function apagarComida(id) { apagar(id); atualizarDiaAlimentacao(); }

  // Fotos ainda não enviadas (sem internet na hora): ficam só neste aparelho até subir
  const chavesImagem = (prefixo) => Object.keys(imagens).filter((k) => k.startsWith(prefixo) && imagens[k]);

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
  // Contador da fase: quantos DIAS (desde o início da fase) tiveram pelo menos 1 ✓
  function treinosDaFase() {
    const dias = new Set();
    for (const r of listar('treino')) if (r.feitoEm && r.feitoEm >= TreinoPlano.INICIO && r.id.startsWith('treino-')) dias.add(r.feitoEm);
    return dias.size;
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
    persistirImagens([[id, url]]);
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
    const mudancas = [];
    for (const i of imgs || []) {
      if ((imagens[i.id] || '') !== i.url) {
        if (i.url) imagens[i.id] = i.url; else delete imagens[i.id];
        mudancas.push([i.id, i.url]);
        mudou = true;
      }
    }
    if (mudancas.length) persistirImagens(mudancas);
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
    gravar(CHAVE_REG, registros);
    localStorage.removeItem(CHAVE_IMG);
    if (usaBanco) BancoImg.limpar().catch(() => {});
  }

  return {
    meta, salvarMeta, hoje, quandoMudar,
    salvar, apagar, obter, itensDoStatus, novoItem,
    doDia, feitoHoje, progresso, adicionarDoDia, marcar, treinoFeito, marcarTreino, treinosDaFase, comidasDoDia, situacaoAlimentacao, lancarComida, apagarComida, chavesImagem, conteudoEstudado, marcarConteudo, progressoMaterias, sequencia,
    filmes, novoFilme, mudarStatusFilme,
    jogos, novoJogo, mudarStatusJogo, diasJogando,
    series, novaSerie, mudarStatusSerie, marcarEpisodio, proximoEpisodio, temporadasDe, totalEpisodios, episodiosVistos, porcentagemSerie,
    ultimoAtualizado,
    livros, novoLivro, ehFisico, posicaoDaPagina, marcarLeitura, mudarStatusLivro, statusLivro, paginaAtual, porcentagem, diasLendo, notasDoLivro, novaNota, apagarLivro,
    imagem, guardarImagem, imagensProntas,
    pendentesParaEnviar, confirmarEnvio, aplicarDoServidor, marcarTodosPendentes, limparTudo,
  };
})();
