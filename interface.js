// =====================================================
// PEÇA 4 — INTERFACE
// O que aparece na tela e o que acontece quando você toca.
// Nunca mexe direto no armazenamento: sempre pede ao Dados.
// =====================================================

(() => {
  const $ = (id) => document.getElementById(id);
  const telas = { entrada: $('tela-entrada'), inicio: $('tela-inicio'), dia: $('tela-dia'), leitura: $('tela-leitura'), filmes: $('tela-filmes'), jogos: $('tela-jogos'), item: $('tela-item'), config: $('tela-config'), receita: $('tela-receita') };
  const NOMES_STATUS = { pendente: 'Pendentes', desenvolvimento: 'Em desenvolvimento', concluido: 'Concluídos' };
  const NOMES_CATEGORIA = { projeto: 'Projeto', objetivo: 'Objetivo', ideia: 'Ideia' };
  const DIA = {
    treino: { titulo: 'Treino do dia', vazio: 'Nenhum exercício ainda. Adicione o primeiro aqui embaixo.', placeholder: 'Ex.: Supino 4x10' },
    estudo: { titulo: 'Estudo do dia', vazio: 'Nada para estudar ainda. Adicione aqui embaixo.', placeholder: 'Ex.: 1 aula de Python' },
    alimentacao: { titulo: 'Alimentação do dia', vazio: 'Nenhuma refeição na lista. Adicione aqui embaixo.', placeholder: 'Ex.: Lanche depois do treino' },
  };
  // Troca de imagem só no PC: tela grande e mouse (não touch)
  const ehPC = () => matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth >= 900;

  let abaAtual = 'pendente';
  let diaAtual = 'treino';
  let idItem = null;
  let timerSalvar = null;
  let confirmandoApagar = false;
  let ultimoStatusSync = '';

  // ---------- Navegação (o botão voltar do Android também funciona) ----------
  function mostrar(qual) {
    for (const [nome, el] of Object.entries(telas)) el.hidden = nome !== qual;
    scrollTo(0, 0);
  }
  function abrir(qual) {
    history.pushState({ tela: qual }, '');
    mostrar(qual);
  }
  function voltar() {
    if (history.state && history.state.tela) history.back(); else irParaInicio();
  }
  function irParaInicio() {
    salvarItemAgora();
    desenharInicio();
    mostrar('inicio');
  }
  window.addEventListener('popstate', () => { if (Conta.logado()) irParaInicio(); });
  document.querySelectorAll('.btn-voltar').forEach((b) => b.addEventListener('click', voltar));

  const aviso = (el, txt, erro = false) => { el.textContent = txt; el.classList.toggle('erro', erro); };

  // ---------- Início ----------
  // Mede a proporção (largura ÷ altura) de cada imagem uma vez e guarda,
  // para o banner ter exatamente o formato da imagem e nada sair cortado.
  const proporcoes = new Map();
  function aplicarProporcao(el, url) {
    if (!url) { el.style.aspectRatio = ''; return; }
    if (proporcoes.has(url)) { el.style.aspectRatio = proporcoes.get(url); return; }
    const img = new Image();
    img.onload = () => { const r = `${img.naturalWidth} / ${img.naturalHeight}`; proporcoes.set(url, r); el.style.aspectRatio = r; };
    img.src = url;
  }
  function pintarBanner(el, id) {
    const url = Dados.imagem(id);
    // Escurece só a parte de baixo, onde fica o texto do progresso
    el.style.backgroundImage = url ? `linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,0) 45%), url("${url}")` : '';
    el.classList.toggle('com-imagem', Boolean(url));
    aplicarProporcao(el, url);
  }
  function textoProgresso(tipo) {
    if (tipo === 'estudo') {
      const hoje = EstudoPlano.doDia();
      const nomes = hoje.materias.map((m) => m.nome.split(' ')[0]);
      const geral = Dados.progressoMaterias(EstudoPlano.todas());
      return `${hoje.dia} · ${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)} — ${geral.feitos} de ${geral.total} conteúdos`;
    }
    const { feitos, total } = Dados.progresso(tipo);
    if (tipo === 'alimentacao') {
      return feitos === total ? 'Todas as refeições de hoje registradas ✓' : `${feitos} de ${total} refeições registradas hoje`;
    }
    const antes = tipo === 'treino' ? `${TreinoPlano.doDia().dia} · ${TreinoPlano.doDia().nome} — ` : '';
    const depois = tipo === 'treino' ? ` · ${Math.min(Dados.treinosDaFase(), TreinoPlano.META)}/${TreinoPlano.META} treinos` : '';
    if (!total) return 'Toque para montar';
    if (feitos === total) return `${antes}Tudo feito hoje ✓${depois}`;
    return `${antes}${feitos} de ${total} feitos${depois}`;
  }

  // "hoje", "ontem", "há 3 dias", "há 2 semanas"...
  function quando(ms) {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(ms); d1.setHours(0, 0, 0, 0);
    const dias = Math.round((d0 - d1) / 86400000);
    if (dias <= 0) return 'hoje';
    if (dias === 1) return 'ontem';
    if (dias < 14) return `há ${dias} dias`;
    if (dias < 60) return `há ${Math.round(dias / 7)} semanas`;
    return `há ${Math.round(dias / 30)} meses`;
  }
  // O que dizer sobre o último item de cada área
  function detalheUltimo(r) {
    const estrela = (n) => (n ? ` · ★ ${String(n).replace('.', ',')}` : '');
    if (r.tipo === 'livro') {
      const st = Dados.statusLivro(r);
      if (st === 'lendo') return r.totalPaginas ? `pág. ${Dados.paginaAtual(r)} de ${r.totalPaginas} (${Dados.porcentagem(r)}%)` : 'Em leitura';
      return st === 'terminado' ? `Terminado${estrela(r.avaliacao)}` : 'A iniciar';
    }
    if (r.tipo === 'filme') return r.status === 'assistido' ? `Filme assistido${estrela(r.nota)}` : 'Filme na lista';
    if (r.tipo === 'serie') {
      if (r.status === 'assistindo') return `Série · T${r.temporada || 1}E${r.episodio || 0} (${Dados.porcentagemSerie(r)}%)`;
      return r.status === 'assistido' ? `Série vista${estrela(r.nota)}` : 'Série na lista';
    }
    if (r.tipo === 'jogo') {
      const h = r.horas ? ` · ${r.horas} h` : '';
      if (r.status === 'jogando') return `Jogando${h}`;
      return r.status === 'zerado' ? `Zerado${h}${estrela(r.nota)}` : 'Na lista';
    }
    return '';
  }
  function desenharUltimo(area) {
    const el = $(`ultimo-${area}`);
    const u = Dados.ultimoAtualizado(area);
    el.hidden = !u;
    el.innerHTML = '';
    if (!u) return;
    const capa = document.createElement('span');
    capa.className = `ultimo-capa${u.reg.tipo === 'jogo' ? ' larga' : ''}`;
    const url = Dados.imagem(`capa-${u.reg.id}`);
    if (url) capa.style.backgroundImage = `url("${url}")`;
    else capa.textContent = (u.reg.titulo || '?').trim().charAt(0).toUpperCase();
    const txt = document.createElement('span');
    txt.className = 'ultimo-texto';
    const t = document.createElement('b');
    t.textContent = u.reg.titulo || 'Sem título'; // textContent: o título nunca vira código
    const d = document.createElement('small');
    d.textContent = `${detalheUltimo(u.reg)} · ${quando(u.em)}`;
    txt.append(t, d);
    el.append(capa, txt);
  }

  function desenharSequencias() {
    for (const tipo of ['treino', 'estudo', 'alimentacao', 'leitura']) {
      const { dias, fezHoje } = Dados.sequencia(tipo);
      const el = $(`seq-${tipo}`);
      el.querySelector('.seq-num').textContent = dias;
      el.classList.toggle('ativa', fezHoje);
      el.classList.toggle('zerada', dias === 0);
      const nome = tipo;
      const acao = tipo === 'leitura' ? 'Atualize a página de um livro (ou anote algo)'
        : tipo === 'alimentacao' ? 'Registre todas as refeições' : `Marque 1 item de ${nome}`;
      el.title = dias === 0 ? `${acao} hoje para começar a sequência`
        : fezHoje ? `${dias} dia(s) seguidos de ${nome}. Hoje já contou.`
        : `${dias} dia(s) seguidos de ${nome}. ${acao} hoje para não perder.`;
    }
  }

  function desenharInicio() {
    desenharSequencias();
    pintarBanner($('banner-treino'), 'treino');
    pintarBanner($('banner-estudo'), 'estudo');
    desenharBannerAlimentacao();
    pintarBanner($('banner-leitura'), 'leitura');
    pintarBanner($('banner-filmes'), 'filmes');
    pintarBanner($('banner-jogos'), 'jogos');
    $('progresso-treino').textContent = textoProgresso('treino');
    $('progresso-estudo').textContent = textoProgresso('estudo');
    $('progresso-alimentacao').textContent = textoProgresso('alimentacao');
    // Leitura, Filmes e Jogos: o último que você mexeu aparece em destaque no banner,
    // e a linha de baixo vira um resumo da área.
    for (const area of ['leitura', 'filmes', 'jogos']) desenharUltimo(area);
    const nL = Dados.livros('lendo').length, nT = Dados.livros('terminado').length, nI = Dados.livros('iniciar').length;
    $('progresso-leitura').textContent = Dados.livros().length
      ? [nL && `${nL} em leitura`, nI && `${nI} a iniciar`, nT && `${nT} terminado(s)`].filter(Boolean).join(' · ')
      : 'Toque para colocar o livro que você está lendo';
    const nA = Dados.filmes('assistir').length, nV = Dados.filmes('assistido').length;
    const nS = Dados.series('assistindo').length, nSV = Dados.series('assistido').length;
    const nSL = Dados.series('assistir').length;
    const partes = [nV && `${nV} filme(s) visto(s)`, nA && `${nA} na lista`, nS && `${nS} série(s) assistindo`, nSV && `${nSV} série(s) vista(s)`, nSL && `${nSL} série(s) na lista`].filter(Boolean);
    $('progresso-filmes').textContent = partes.length ? partes.slice(0, 3).join(' · ') : 'Toque para adicionar filmes e séries';
    const nJ = Dados.jogos('jogando').length, nZ = Dados.jogos('zerado').length, nP = Dados.jogos('jogar').length;
    $('progresso-jogos').textContent = Dados.jogos().length
      ? [nJ && `${nJ} jogando`, nP && `${nP} na lista`, nZ && `${nZ} zerado(s)`].filter(Boolean).join(' · ')
      : 'Toque para adicionar jogos';

    for (const s of Object.keys(NOMES_STATUS)) {
      const n = Dados.itensDoStatus(s).length;
      $(`conta-${s}`).textContent = n || '';
    }
    document.querySelectorAll('#tela-inicio .aba').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaAtual));
    $('titulo-aba').textContent = NOMES_STATUS[abaAtual];

    const itens = Dados.itensDoStatus(abaAtual);
    const lista = $('lista-itens');
    lista.innerHTML = '';
    for (const it of itens) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'cartao';
      const topo = document.createElement('span');
      topo.className = `etiqueta cat-${it.categoria}`;
      topo.textContent = NOMES_CATEGORIA[it.categoria];
      const t = document.createElement('h3');
      t.textContent = it.titulo || 'Sem título'; // textContent: o texto nunca vira código
      b.append(topo, t);
      if (it.descricao) {
        const p = document.createElement('p');
        p.textContent = it.descricao.slice(0, 140);
        b.append(p);
      }
      b.addEventListener('click', () => abrirItem(it.id));
      li.append(b);
      lista.append(li);
    }
    const vazio = $('lista-vazia');
    vazio.hidden = itens.length > 0;
    vazio.textContent = {
      pendente: 'Nada pendente. Toque em + Novo para adicionar um projeto, objetivo ou ideia.',
      desenvolvimento: 'Nada em desenvolvimento agora.',
      concluido: 'Nada concluído ainda. Chega lá.',
    }[abaAtual];
  }

  document.querySelectorAll('#tela-inicio .aba').forEach((a) => a.addEventListener('click', () => { abaAtual = a.dataset.status; desenharInicio(); }));
  $('banner-treino').addEventListener('click', () => abrirDia('treino'));
  $('banner-estudo').addEventListener('click', () => abrirDia('estudo'));
  // Banner da alimentação: o banner abre o registro; cada prato abre o "como fazer"
  const abrirRegistroAlim = () => { formComida = null; abrirDia('alimentacao'); };
  $('banner-alimentacao').addEventListener('click', (e) => { if (!e.target.closest('.prato-banner')) abrirRegistroAlim(); });
  $('banner-alimentacao').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === $('banner-alimentacao')) { e.preventDefault(); abrirRegistroAlim(); }
  });

  function desenharBannerAlimentacao() {
    const b = $('banner-alimentacao');
    const url = Dados.imagem('alimentacao');
    const capa = $('capa-banner-alimentacao');
    capa.hidden = !url;
    capa.style.backgroundImage = url ? `url("${url}")` : '';
    aplicarProporcao(capa, url);
    b.classList.toggle('com-capa', Boolean(url)); // com a arte, o título escrito some (a arte já tem)
    $('fase-alimentacao').textContent = AlimentacaoPlano.situacao().texto;
    const sit = Dados.situacaoAlimentacao();
    const ul = $('cardapio-banner');
    ul.innerHTML = '';
    for (const r of sit.refeicoes) {
      const p = r.planejados[0];
      if (!p) continue;
      const li = document.createElement('li');
      const bt = document.createElement('button');
      bt.className = `prato-banner${r.registrada ? ' feito' : ''}`;
      const hora = document.createElement('span');
      hora.className = 'prato-hora';
      hora.textContent = r.hora;
      const nome = document.createElement('span');
      nome.className = 'prato-nome';
      nome.textContent = p.nome; // só o nome; o resto fica no "como fazer"
      const ok = document.createElement('span');
      ok.className = 'prato-ok';
      ok.textContent = r.registrada ? '✓' : '›';
      bt.append(hora, nome, ok);
      bt.setAttribute('aria-label', `${r.nome}: ${p.nome}. Ver como fazer`);
      bt.addEventListener('click', () => abrirReceita(p, r));
      li.append(bt);
      ul.append(li);
    }
  }

  // ---------- Visor: imagem em tela cheia (toque para fechar) ----------
  function abrirVisor(url, titulo) {
    const v = $('visor');
    $('visor-img').src = url;
    $('visor-img').alt = titulo;
    $('visor-titulo').textContent = titulo;
    v.hidden = false;
  }
  $('visor').addEventListener('click', () => { $('visor').hidden = true; $('visor-img').src = ''; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('visor').hidden) $('visor').click(); });

  // ---------- Como fazer (receita de um prato do cardápio) ----------
  function abrirReceita(prato, refeicao) {
    const sit = AlimentacaoPlano.situacao();
    const rc = AlimentacaoPlano.receita(prato.nome, sit.fase);
    const img = $('receita-img');
    const url = Dados.imagem(rc.chave);
    img.style.backgroundImage = url ? `url("${url}")` : '';
    img.classList.toggle('sem', !url);
    img.textContent = url ? '' : (rc.codigo || 'Sem ficha ainda');
    aplicarProporcao(img, url); // a ficha aparece inteira, sem cortar
    img.onclick = url ? () => abrirVisor(url, rc.nome) : null;
    $('receita-refeicao').textContent = refeicao ? `${refeicao.nome} · ${refeicao.hora}` : '';
    $('receita-codigo').textContent = rc.codigo;
    $('receita-codigo').hidden = !rc.codigo;
    $('receita-nome').textContent = rc.nome;
    $('receita-kcal').hidden = !rc.kcal;
    $('receita-kcal').textContent = rc.kcal ? `≈ ${rc.kcal} kcal (estimativa do plano)` : '';
    $('receita-fase').textContent = `· quantidades da Fase ${sit.fase}`;
    const ing = $('receita-ingredientes');
    ing.innerHTML = '';
    let temSugestao = false;
    for (const i of rc.ingredientes) {
      const li = document.createElement('li');
      const n = document.createElement('span');
      n.textContent = i.nome;
      const q = document.createElement('span');
      q.className = 'suave';
      q.textContent = i.qtd;
      if (i.qtd.includes('*')) temSugestao = true;
      li.append(n, q);
      ing.append(li);
    }
    $('receita-nota').hidden = !temSugestao;
    const ol = $('receita-passos');
    ol.innerHTML = '';
    for (const passo of rc.passos) {
      const li = document.createElement('li');
      const i = passo.indexOf(': ');
      // "Arroz cozido: refogue..." → nome em negrito
      if (i > 0 && i < 30) { const b = document.createElement('b'); b.textContent = passo.slice(0, i + 1) + ' '; li.append(b, passo.slice(i + 2)); }
      else li.textContent = passo;
      ol.append(li);
    }
    abrir('receita');
  }
  $('receita-registrar').addEventListener('click', abrirRegistroAlim);
  $('btn-config').addEventListener('click', abrirConfig);
  $('banner-leitura').addEventListener('click', () => { abaLeitura = 'lendo'; modoLeitura = 'lista'; desenharLeitura(); abrir('leitura'); });

  // ---------- Leitura: abas, cartões, livro aberto, anotações ----------
  let abaLeitura = 'lendo';     // lendo | iniciar | terminado
  let modoLeitura = 'lista';    // lista | detalhe | form
  let livroAberto = null;
  let editandoLivro = null;
  const NOMES_ABA_LEITURA = { lendo: 'Em leitura', iniciar: 'A iniciar', terminado: 'Terminados' };

  // Círculo de progresso (SVG) com a % no meio
  function anel(pct) {
    const r = 26, c = 2 * Math.PI * r;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', 'anel');
    const fundo = document.createElementNS(ns, 'circle');
    fundo.setAttribute('cx', 32); fundo.setAttribute('cy', 32); fundo.setAttribute('r', r); fundo.setAttribute('class', 'anel-fundo');
    const arco = document.createElementNS(ns, 'circle');
    arco.setAttribute('cx', 32); arco.setAttribute('cy', 32); arco.setAttribute('r', r); arco.setAttribute('class', 'anel-arco');
    arco.setAttribute('stroke-dasharray', `${(c * pct) / 100} ${c}`);
    if (pct <= 0) arco.style.display = 'none';
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', 32); t.setAttribute('y', 36); t.setAttribute('class', 'anel-texto');
    t.textContent = `${pct}%`;
    svg.append(fundo, arco, t);
    return svg;
  }

  function linhaInfo(rotulo, valor) {
    const d = document.createElement('div');
    d.className = 'info-livro';
    const a = document.createElement('span'); a.textContent = rotulo;
    const b = document.createElement('b'); b.textContent = valor;
    d.append(a, b);
    return d;
  }

  // O cartão do livro: capa | nome, avaliação, números | dias em leitura + círculo
  function cartaoLivro(l) {
    const c = document.createElement('div');
    c.className = 'cartao-livro';
    const capa = document.createElement('div');
    capa.className = 'capa-livro';
    const url = Dados.imagem(`capa-${l.id}`);
    if (url) capa.style.backgroundImage = `url("${url}")`;
    else capa.textContent = l.titulo.slice(0, 1).toUpperCase();
    const meio = document.createElement('div');
    meio.className = 'meio-livro';
    const nome = document.createElement('h3'); nome.textContent = l.titulo;
    meio.append(nome);
    if (l.autor) { const a = document.createElement('span'); a.className = 'suave pequeno'; a.textContent = l.autor; meio.append(a); }
    if (l.avaliacao) { const av = document.createElement('span'); av.className = 'avaliacao'; av.textContent = `${String(l.avaliacao).replace('.', ',')}/5`; meio.append(av); }
    if (Dados.ehFisico(l)) {
      meio.append(linhaInfo('Formato', 'Físico'), linhaInfo('Total de páginas', l.totalPaginas || '—'), linhaInfo('Página atual', Dados.paginaAtual(l)));
    } else {
      meio.append(
        linhaInfo('Total de páginas', l.totalPaginas || '—'),
        linhaInfo('Total de posições', l.totalPosicoes || '—'),
        linhaInfo('Posição atual', l.posicao),
        linhaInfo('Página atual', Dados.paginaAtual(l)),
      );
    }
    const lado = document.createElement('div');
    lado.className = 'lado-livro';
    const dias = document.createElement('span');
    dias.className = 'dias-livro';
    const st = Dados.statusLivro(l);
    const n = Dados.diasLendo(l);
    dias.textContent = st === 'iniciar' ? 'não iniciado' : `${n} ${n === 1 ? 'dia' : 'dias'}`;
    dias.title = st === 'terminado' ? 'Dias que levou para ler' : 'Dias em leitura';
    lado.append(dias, anel(Dados.porcentagem(l)));
    c.append(capa, meio, lado);
    return c;
  }

  function mostrarModoLeitura() {
    $('leitura-lista').hidden = modoLeitura !== 'lista';
    $('leitura-detalhe').hidden = modoLeitura !== 'detalhe';
    $('form-livro').hidden = modoLeitura !== 'form';
    $('btn-novo-livro').hidden = modoLeitura !== 'lista';
    telas.leitura.querySelector('.abas').hidden = modoLeitura !== 'lista';
  }

  function desenharLeitura() {
    mostrarModoLeitura();
    for (const st of ['lendo', 'iniciar', 'terminado']) $(`conta-${st}`).textContent = Dados.livros(st).length || '';
    document.querySelectorAll('.aba-leitura').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaLeitura));
    if (modoLeitura === 'lista') {
      $('titulo-leitura').textContent = 'Leitura';
      const ul = $('lista-livros');
      ul.innerHTML = '';
      const lista = Dados.livros(abaLeitura);
      for (const l of lista) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.className = 'botao-cartao';
        b.append(cartaoLivro(l));
        b.addEventListener('click', () => { livroAberto = l.id; modoLeitura = 'detalhe'; $('busca-capa').hidden = true; aviso($('aviso-capa'), ''); desenharLeitura(); scrollTo(0, 0); });
        li.append(b);
        ul.append(li);
      }
      $('livros-vazio').hidden = lista.length > 0;
      $('livros-vazio').textContent = { lendo: 'Nenhum livro em leitura. Toque em + Livro.', iniciar: 'Nenhum livro na fila para ler.', terminado: 'Nenhum livro terminado ainda.' }[abaLeitura];
    } else if (modoLeitura === 'detalhe') {
      desenharDetalheLivro();
    }
  }

  function desenharDetalheLivro() {
    const l = Dados.obter(livroAberto);
    if (!l) { modoLeitura = 'lista'; desenharLeitura(); return; }
    $('titulo-leitura').textContent = NOMES_ABA_LEITURA[Dados.statusLivro(l)];
    const box = $('cartao-detalhe');
    box.innerHTML = '';
    box.append(cartaoLivro(l));
    // Físico: só "Página". Kindle: "Posição" e "Página" lado a lado (mexer em um ajusta o outro)
    $('rotulo-posicao-det').hidden = Dados.ehFisico(l);
    const editando = [$('livro-posicao'), $('livro-pagina-det')].includes(document.activeElement);
    if (!editando) { $('livro-posicao').value = l.posicao; $('livro-pagina-det').value = Dados.paginaAtual(l); }
    marcarSegmento('seg-status-livro', Dados.statusLivro(l));
    $('btn-capa').hidden = !ehPC(); // capa: só no PC, igual às outras imagens
    $('btn-buscar-capa').hidden = !ehPC();
    if (!ehPC()) $('busca-capa').hidden = true;
    if (!$('nota-texto').value && document.activeElement !== $('nota-pagina')) $('nota-pagina').value = Dados.paginaAtual(l) || '';

    const ul = $('lista-notas');
    ul.innerHTML = '';
    const notas = Dados.notasDoLivro(l.id);
    for (const n of notas) {
      const li = document.createElement('li');
      li.className = 'nota';
      const topo = document.createElement('div');
      topo.className = 'nota-topo suave pequeno';
      const quando = new Date(n.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      topo.textContent = (n.pagina ? `pág. ${n.pagina} · ` : '') + quando;
      const x = document.createElement('button');
      x.className = 'btn-icone pequeno-x';
      x.setAttribute('aria-label', 'Apagar anotação');
      x.textContent = '×';
      let confirmando = false;
      x.addEventListener('click', () => {
        if (!confirmando) { confirmando = true; x.textContent = 'Apagar?'; x.classList.add('confirmar'); return; }
        Dados.apagar(n.id); desenharDetalheLivro();
      });
      topo.append(x);
      const t = document.createElement('p');
      t.className = 'nota-texto';
      t.textContent = n.texto;
      li.append(topo, t);
      ul.append(li);
    }
    $('notas-vazio').hidden = notas.length > 0;
  }

  // Voltar: do livro/formulário para a lista; da lista para o Início
  $('btn-voltar-leitura').addEventListener('click', () => {
    if (modoLeitura !== 'lista') { modoLeitura = 'lista'; editandoLivro = null; desenharLeitura(); } else voltar();
  });
  document.querySelectorAll('.aba-leitura').forEach((a) => a.addEventListener('click', () => { abaLeitura = a.dataset.status; desenharLeitura(); }));

  function salvarPosicao() {
    const l = Dados.obter(livroAberto);
    if (!l) return;
    const pagina = Math.max(0, Math.floor(Number($('livro-pagina-det').value) || 0));
    let p = Dados.ehFisico(l)
      ? Math.min(pagina, l.totalPaginas || pagina) // físico: a posição é a própria página
      : Math.max(0, Math.floor(Number($('livro-posicao').value) || 0));
    if (l.totalPosicoes) p = Math.min(p, l.totalPosicoes);
    if (p !== l.posicao) Dados.marcarLeitura(l.titulo); // avançou (ou voltou) no livro: conta como dia de leitura
    let atualizado = { ...l, posicao: p };
    if (Dados.statusLivro(l) === 'iniciar' && p > 0) { Dados.salvar(atualizado); Dados.mudarStatusLivro(l.id, 'lendo'); }
    else Dados.salvar(atualizado);
    const novo = Dados.obter(l.id);
    aviso($('aviso-posicao'), `Página ${Dados.paginaAtual(novo)} de ${novo.totalPaginas} · ${Dados.porcentagem(novo)}%`);
    $('livro-posicao').blur();
    $('livro-pagina-det').blur();
    desenharDetalheLivro();
  }
  $('btn-salvar-posicao').addEventListener('click', salvarPosicao);
  $('livro-posicao').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarPosicao(); });
  $('livro-pagina-det').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarPosicao(); });
  // Kindle: digitou a posição → mostra a página; digitou a página → calcula a posição
  $('livro-posicao').addEventListener('input', () => {
    const l = Dados.obter(livroAberto);
    if (!l || Dados.ehFisico(l)) return;
    $('livro-pagina-det').value = Dados.paginaAtual({ ...l, posicao: Math.max(0, Number($('livro-posicao').value) || 0) });
  });
  $('livro-pagina-det').addEventListener('input', () => {
    const l = Dados.obter(livroAberto);
    if (!l || Dados.ehFisico(l)) return;
    $('livro-posicao').value = Dados.posicaoDaPagina(l, Math.max(0, Number($('livro-pagina-det').value) || 0));
  });

  $('seg-status-livro').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !livroAberto) return;
    Dados.mudarStatusLivro(livroAberto, b.dataset.v);
    abaLeitura = b.dataset.v; // ao voltar, a lista abre na aba nova
    desenharDetalheLivro();
  });

  function abrirFormLivro(l) {
    editandoLivro = l ? l.id : null;
    $('titulo-form-livro').textContent = l ? 'Editar livro' : 'Novo livro';
    $('livro-titulo').value = l ? l.titulo : '';
    $('livro-autor').value = l ? l.autor : '';
    $('livro-paginas').value = l && l.totalPaginas ? l.totalPaginas : '';
    formatoForm = l && Dados.ehFisico(l) ? 'fisico' : 'kindle';
    $('livro-posicoes').value = l && l.totalPosicoes && formatoForm === 'kindle' ? l.totalPosicoes : '';
    $('livro-posicao-inicial').value = l ? l.posicao : 0; // no físico, a posição guardada já é a página
    $('livro-posicao-inicial').dataset.unidade = formatoForm === 'fisico' ? 'pagina' : 'posicao';
    pintarFormato();
    $('livro-avaliacao').value = l && l.avaliacao ? l.avaliacao : '';
    $('livro-status').value = l ? Dados.statusLivro(l) : abaLeitura;
    $('rotulo-status-novo').hidden = Boolean(l);
    capaLivro = '';
    $('livro-busca').value = l ? l.titulo : '';
    $('resultados-livro').innerHTML = '';
    $('escolhido-livro').hidden = true;
    aviso($('aviso-busca-livro'), '');
    modoLeitura = 'form';
    desenharLeitura();
    scrollTo(0, 0);
    $(l ? 'livro-titulo' : 'livro-busca').focus();
  }

  // Quando o servidor corrigiu a escrita, avisa o que foi buscado no lugar
  const corrigido = (r, texto) => (r.corrigido ? `Não achei do jeito que foi escrito. Mostrando resultados para “${r.corrigido}”. ${texto}` : texto);

  // ---------- Formato do livro no formulário: Kindle (posições) ou Físico (páginas) ----------
  let formatoForm = 'kindle';
  function pintarFormato() {
    const fisico = formatoForm === 'fisico';
    marcarSegmento('seg-formato-livro', formatoForm);
    $('rotulo-posicoes').hidden = fisico;
    $('dica-busca-kindle').hidden = fisico;
    const pagina = $('livro-posicao-inicial').dataset.unidade === 'pagina';
    $('texto-posicao-inicial').textContent = pagina ? 'Página atual' : 'Posição atual';
    $('dica-formato').textContent = fisico
      ? 'Livro físico: você coloca a página em que está, sem posições.'
      : 'A página atual é calculada sozinha: posição atual ÷ total de posições × total de páginas.';
  }
  $('seg-formato-livro').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === formatoForm) return;
    const campo = $('livro-posicao-inicial');
    const valor = Math.max(0, Number(campo.value) || 0);
    const pags = Number($('livro-paginas').value) || 0, poss = Number($('livro-posicoes').value) || 0;
    // Troca de formato no meio do caminho: converte o número para não perder onde você está
    if (b.dataset.v === 'fisico' && campo.dataset.unidade === 'posicao' && pags && poss) campo.value = Math.round((valor / poss) * pags);
    if (b.dataset.v === 'kindle' && campo.dataset.unidade === 'pagina' && pags && poss) { campo.value = Math.round((valor / pags) * poss); campo.dataset.unidade = 'posicao'; }
    else campo.dataset.unidade = b.dataset.v === 'fisico' ? 'pagina' : campo.dataset.unidade;
    formatoForm = b.dataset.v;
    pintarFormato();
  });

  // ---------- Buscar livro (servidor: Open Library; Google Books se tiver chave) ----------
  let capaLivro = '';
  async function buscarLivro() {
    const q = $('livro-busca').value.trim();
    if (!q) return;
    const caixa = $('resultados-livro');
    caixa.innerHTML = '';
    aviso($('aviso-busca-livro'), 'Procurando…');
    try {
      const r = await Conta.pedir(`/livros/buscar?q=${encodeURIComponent(q)}`);
      if (!r.livros.length) { aviso($('aviso-busca-livro'), 'Não achei. Tente só o nome do livro, nome + autor, ou o ISBN (fica na página do livro na Amazon).', true); return; }
      aviso($('aviso-busca-livro'), corrigido(r, 'Toque no livro certo. Confira as páginas: se for de outra edição, é só corrigir.'));
      for (const x of r.livros) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'resultado-filme';
        const img = document.createElement('div');
        img.className = 'capa-mini';
        if (x.capa) img.style.backgroundImage = `url("${x.capa}")`;
        const txt = document.createElement('div');
        const t = document.createElement('b'); t.textContent = `${x.titulo}${x.ano ? ` (${x.ano})` : ''}`;
        const d = document.createElement('span'); d.className = 'suave pequeno';
        d.textContent = [x.autor, x.paginas ? `${x.paginas} páginas` : 'páginas não informadas', x.editora].filter(Boolean).join(' · ');
        txt.append(t, d);
        b.append(img, txt);
        b.addEventListener('click', () => {
          $('livro-titulo').value = x.titulo;
          $('livro-autor').value = x.autor;
          if (x.paginas) $('livro-paginas').value = x.paginas;
          capaLivro = x.capa;
          caixa.innerHTML = '';
          const esc = $('escolhido-livro');
          esc.hidden = false;
          esc.innerHTML = '';
          const fisico = formatoForm === 'fisico';
          esc.append(img.cloneNode(), Object.assign(document.createElement('span'), {
            textContent: !x.paginas ? `Escolhido. Coloque as páginas${fisico ? '' : ' e as posições'} e toque em Salvar.`
              : fisico ? 'Escolhido. Coloque a página em que está e toque em Salvar.' : 'Escolhido. Coloque o total de posições e toque em Salvar.',
          }));
          aviso($('aviso-busca-livro'), '');
          $(!x.paginas ? 'livro-paginas' : fisico ? 'livro-posicao-inicial' : 'livro-posicoes').focus();
        });
        caixa.append(b);
      }
    } catch (e) { aviso($('aviso-busca-livro'), e.message, true); }
  }
  $('btn-buscar-livro').addEventListener('click', buscarLivro);
  $('livro-busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscarLivro(); } });
  $('btn-novo-livro').addEventListener('click', () => abrirFormLivro(null));
  $('btn-editar-livro').addEventListener('click', () => abrirFormLivro(Dados.obter(livroAberto)));
  $('btn-cancelar-livro').addEventListener('click', () => { modoLeitura = editandoLivro ? 'detalhe' : 'lista'; editandoLivro = null; desenharLeitura(); });
  $('form-livro').addEventListener('submit', async (e) => {
    e.preventDefault();
    const num = (id) => Math.max(0, Math.floor(Number($(id).value) || 0));
    const dados = {
      titulo: $('livro-titulo').value.trim(),
      autor: $('livro-autor').value.trim(),
      totalPaginas: num('livro-paginas'),
      totalPosicoes: num('livro-posicoes'),
      posicao: num('livro-posicao-inicial'),
      avaliacao: Math.max(0, Math.min(5, Number(String($('livro-avaliacao').value).replace(',', '.')) || 0)),
    };
    dados.formato = formatoForm;
    if (formatoForm === 'fisico') {
      // Físico: sem posições — "posição" guarda a página e o total é o de páginas
      dados.totalPosicoes = dados.totalPaginas;
    } else if (!dados.totalPosicoes) {
      aviso($('aviso-busca-livro'), 'Coloque o total de posições do Kindle (ou escolha Físico).', true);
      $('livro-posicoes').focus();
      return;
    } else if ($('livro-posicao-inicial').dataset.unidade === 'pagina') {
      // Veio de um livro físico ou foi digitada a página: converte para posição
      dados.posicao = Dados.posicaoDaPagina(dados, dados.posicao);
    }
    if (!dados.titulo || !dados.totalPaginas) return;
    dados.posicao = Math.min(dados.posicao, dados.totalPosicoes);
    const atual = editandoLivro && Dados.obter(editandoLivro);
    if (atual) livroAberto = Dados.salvar({ ...atual, ...dados }).id;
    else { const st = $('livro-status').value; livroAberto = Dados.novoLivro({ ...dados, status: st }).id; abaLeitura = st; }
    const eraNovo = !atual;
    editandoLivro = null;
    modoLeitura = 'detalhe';
    desenharLeitura();
    const capa = capaLivro;
    capaLivro = '';
    if (capa) {
      // Capa do livro escolhido na busca: o servidor baixa e guarda (funciona no celular também)
      const id = `capa-${livroAberto}`;
      try {
        const r = await Conta.pedir('/livros/capa', { metodo: 'POST', dados: { id, capa } });
        Dados.guardarImagem(id, r.url);
        desenharDetalheLivro();
        return;
      } catch (err) { console.warn('Capa da busca falhou', err); }
    }
    if (eraNovo && ehPC() && !Dados.imagem(`capa-${livroAberto}`)) abrirBuscaCapa(); // sem capa: no PC já abre a busca de capas
  });

  let confirmandoLivro = false;
  $('btn-apagar-livro').addEventListener('click', () => {
    if (!livroAberto) return;
    if (!confirmandoLivro) {
      confirmandoLivro = true;
      $('btn-apagar-livro').textContent = 'Toque de novo para apagar (some com as anotações)';
      setTimeout(() => { confirmandoLivro = false; $('btn-apagar-livro').textContent = 'Apagar livro'; }, 4000);
      return;
    }
    confirmandoLivro = false;
    $('btn-apagar-livro').textContent = 'Apagar livro';
    Dados.apagarLivro(livroAberto);
    livroAberto = null;
    modoLeitura = 'lista';
    desenharLeitura();
  });

  // Capa do livro: só no PC. Reduzida (600 px) antes de subir.
  $('entrada-capa').addEventListener('change', async () => {
    const f = $('entrada-capa').files[0];
    $('entrada-capa').value = '';
    if (!f || !livroAberto) return;
    const id = `capa-${livroAberto}`;
    try {
      aviso($('aviso-capa'), 'Enviando capa…');
      const url = await reduzirImagem(f, 600);
      await Conta.pedir('/imagem', { metodo: 'POST', dados: { id, url } });
      Dados.guardarImagem(id, url);
      aviso($('aviso-capa'), 'Capa trocada. Aparece no celular na próxima sincronização.');
      desenharDetalheLivro();
    } catch (e) { aviso($('aviso-capa'), e.message, true); }
  });

  // ---------- Filmes ----------
  $('banner-filmes').addEventListener('click', () => { abaFilmes = 'assistir'; modoFilmes = 'lista'; modoSeries = 'lista'; desenharMidia(); abrir('filmes'); });
  let abaFilmes = 'assistir';    // assistir | assistido
  let modoFilmes = 'lista';      // lista | detalhe | form
  let filmeAberto = null;
  let editandoFilme = null;
  let posterEscolhido = '';      // caminho do cartaz no TMDB escolhido na busca
  const lerNota = (v) => Math.max(0, Math.min(5, Number(String(v).replace(',', '.')) || 0));
  const notaTexto = (n) => `${String(n).replace('.', ',')}/5`;

  function cartaoFilme(f) {
    const c = document.createElement('div');
    c.className = 'cartao-livro';
    const capa = document.createElement('div');
    capa.className = 'capa-livro';
    const url = Dados.imagem(`capa-${f.id}`);
    if (url) capa.style.backgroundImage = `url("${url}")`; else capa.textContent = f.titulo.slice(0, 1).toUpperCase();
    const meio = document.createElement('div');
    meio.className = 'meio-livro';
    const nome = document.createElement('h3'); nome.textContent = f.titulo + (f.ano ? ` (${f.ano})` : '');
    meio.append(nome);
    if (f.diretor) meio.append(linhaInfo('Diretor', f.diretor));
    if (f.generos) {
      const g = document.createElement('div'); g.className = 'generos';
      for (const nomeG of f.generos.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 4)) {
        const t = document.createElement('span'); t.className = 'genero'; t.textContent = nomeG; g.append(t);
      }
      meio.append(g);
    }
    const lado = document.createElement('div');
    lado.className = 'lado-livro';
    const nota = document.createElement('span');
    nota.className = 'nota-filme';
    nota.textContent = f.nota ? `★ ${String(f.nota).replace('.', ',')}` : '★ —';
    const st = document.createElement('span');
    st.className = 'dias-livro';
    st.textContent = f.status === 'assistido' ? (f.assistidoEm ? `visto ${f.assistidoEm.split('-').reverse().slice(0, 2).join('/')}` : 'visto') : 'na lista';
    lado.append(nota, st);
    c.append(capa, meio, lado);
    return c;
  }

  function desenharFilmes() {
    $('filmes-lista').hidden = modoFilmes !== 'lista';
    $('filme-detalhe').hidden = modoFilmes !== 'detalhe';
    $('form-filme').hidden = modoFilmes !== 'form';
    $('btn-novo-filme').hidden = modoFilmes !== 'lista';
    $('abas-filmes').hidden = modoFilmes !== 'lista';
    $('seg-tipo-midia').hidden = modoFilmes !== 'lista';
    $('btn-novo-filme').textContent = '+ Filme';
    for (const st of ['assistir', 'assistido']) $(`conta-${st}`).textContent = Dados.filmes(st).length || '';
    document.querySelectorAll('.aba-filmes').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaFilmes));
    if (modoFilmes === 'lista') {
      $('titulo-filmes').textContent = 'Filmes';
      const ul = $('lista-filmes');
      ul.innerHTML = '';
      const lista = Dados.filmes(abaFilmes);
      for (const f of lista) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.className = 'botao-cartao';
        b.append(cartaoFilme(f));
        b.addEventListener('click', () => { filmeAberto = f.id; modoFilmes = 'detalhe'; aviso($('aviso-filme'), ''); desenharFilmes(); scrollTo(0, 0); });
        li.append(b);
        ul.append(li);
      }
      $('filmes-vazio').hidden = lista.length > 0;
      $('filmes-vazio').textContent = abaFilmes === 'assistir' ? 'Nenhum filme na lista. Toque em + Filme.' : 'Nenhum filme assistido ainda.';
    } else if (modoFilmes === 'detalhe') {
      const f = Dados.obter(filmeAberto);
      if (!f) { modoFilmes = 'lista'; desenharFilmes(); return; }
      $('titulo-filmes').textContent = f.status === 'assistido' ? 'Assistido' : 'Quero assistir';
      const box = $('cartao-filme-detalhe'); box.innerHTML = ''; box.append(cartaoFilme(f));
      if (document.activeElement !== $('filme-nota')) $('filme-nota').value = f.nota ? String(f.nota).replace('.', ',') : '';
      marcarSegmento('seg-status-filme', f.status);
    }
  }

  $('btn-voltar-filmes').addEventListener('click', () => {
    if (tipoMidia === 'series') {
      if (modoSeries !== 'lista') { modoSeries = 'lista'; editandoSerie = null; desenharMidia(); } else voltar();
      return;
    }
    if (modoFilmes !== 'lista') { modoFilmes = 'lista'; editandoFilme = null; desenharMidia(); } else voltar();
  });
  document.querySelectorAll('.aba-filmes').forEach((a) => a.addEventListener('click', () => { abaFilmes = a.dataset.status; desenharFilmes(); }));
  $('btn-salvar-nota').addEventListener('click', () => {
    const f = Dados.obter(filmeAberto); if (!f) return;
    Dados.salvar({ ...f, nota: lerNota($('filme-nota').value) });
    aviso($('aviso-filme'), 'Nota salva.');
    $('filme-nota').blur();
    desenharFilmes();
  });
  $('seg-status-filme').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !filmeAberto) return;
    Dados.mudarStatusFilme(filmeAberto, b.dataset.v);
    abaFilmes = b.dataset.v;
    desenharFilmes();
  });
  let confirmandoFilme = false;
  $('btn-apagar-filme').addEventListener('click', () => {
    if (!filmeAberto) return;
    if (!confirmandoFilme) { confirmandoFilme = true; $('btn-apagar-filme').textContent = 'Toque de novo para apagar'; setTimeout(() => { confirmandoFilme = false; $('btn-apagar-filme').textContent = 'Apagar filme'; }, 4000); return; }
    confirmandoFilme = false; $('btn-apagar-filme').textContent = 'Apagar filme';
    Dados.apagar(filmeAberto); filmeAberto = null; modoFilmes = 'lista'; desenharFilmes();
  });

  function abrirFormFilme(f) {
    editandoFilme = f ? f.id : null;
    posterEscolhido = '';
    $('titulo-form-filme').textContent = f ? 'Editar filme' : 'Novo filme';
    $('filme-busca').value = f ? f.titulo : '';
    $('filme-titulo').value = f ? f.titulo : '';
    $('filme-diretor').value = f ? f.diretor : '';
    $('filme-generos').value = f ? f.generos : '';
    $('filme-ano').value = f && f.ano ? f.ano : '';
    $('filme-nota-form').value = f && f.nota ? String(f.nota).replace('.', ',') : '';
    $('filme-status').value = f ? f.status : abaFilmes;
    $('rotulo-status-filme').hidden = Boolean(f);
    $('resultados-filme').innerHTML = '';
    $('escolhido-filme').hidden = true;
    aviso($('aviso-busca-filme'), '');
    modoFilmes = 'form';
    desenharFilmes();
    scrollTo(0, 0);
    $('filme-busca').focus();
  }
  $('btn-novo-filme').addEventListener('click', () => (tipoMidia === 'series' ? abrirFormSerie(null) : abrirFormFilme(null)));
  $('btn-editar-filme').addEventListener('click', () => abrirFormFilme(Dados.obter(filmeAberto)));
  $('btn-cancelar-filme').addEventListener('click', () => { modoFilmes = editandoFilme ? 'detalhe' : 'lista'; editandoFilme = null; desenharFilmes(); });

  // Busca no TMDB (pelo nosso servidor, que guarda a chave)
  async function buscarFilme() {
    const q = $('filme-busca').value.trim();
    if (!q) return;
    const caixa = $('resultados-filme');
    caixa.innerHTML = '';
    aviso($('aviso-busca-filme'), 'Procurando…');
    try {
      const r = await Conta.pedir(`/filmes/buscar?q=${encodeURIComponent(q)}`);
      if (!r.filmes.length) { aviso($('aviso-busca-filme'), 'Não achei. Tente outro nome (ou o nome original em inglês).', true); return; }
      aviso($('aviso-busca-filme'), corrigido(r, 'Toque no filme certo.'));
      for (const f of r.filmes) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'resultado-filme';
        const img = document.createElement('div');
        img.className = 'capa-mini';
        if (f.poster) img.style.backgroundImage = `url("https://image.tmdb.org/t/p/w154${f.poster}")`;
        const txt = document.createElement('div');
        const t = document.createElement('b'); t.textContent = `${f.titulo}${f.ano ? ` (${f.ano})` : ''}`;
        const d = document.createElement('span'); d.className = 'suave pequeno';
        d.textContent = [f.diretor, f.generos].filter(Boolean).join(' · ') || f.original;
        txt.append(t, d);
        b.append(img, txt);
        b.addEventListener('click', () => {
          $('filme-titulo').value = f.titulo;
          $('filme-diretor').value = f.diretor;
          $('filme-generos').value = f.generos;
          $('filme-ano').value = f.ano || '';
          posterEscolhido = f.poster;
          caixa.innerHTML = '';
          const esc = $('escolhido-filme');
          esc.hidden = false;
          esc.innerHTML = '';
          esc.append(img.cloneNode(), Object.assign(document.createElement('span'), { textContent: 'Escolhido. Confira os campos e toque em Salvar.' }));
          aviso($('aviso-busca-filme'), '');
        });
        caixa.append(b);
      }
    } catch (e) { aviso($('aviso-busca-filme'), e.message, true); }
  }
  $('btn-buscar-filme').addEventListener('click', buscarFilme);
  $('filme-busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscarFilme(); } });

  $('form-filme').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dados = {
      titulo: $('filme-titulo').value.trim() || $('filme-busca').value.trim(),
      diretor: $('filme-diretor').value.trim(),
      generos: $('filme-generos').value.trim(),
      ano: Math.max(0, Math.floor(Number($('filme-ano').value) || 0)),
      nota: lerNota($('filme-nota-form').value),
    };
    if (!dados.titulo) return;
    const atual = editandoFilme && Dados.obter(editandoFilme);
    if (atual) filmeAberto = Dados.salvar({ ...atual, ...dados }).id;
    else { const st = $('filme-status').value; filmeAberto = Dados.novoFilme({ ...dados, status: st }).id; abaFilmes = st; }
    editandoFilme = null;
    modoFilmes = 'detalhe';
    desenharFilmes();
    // A capa: o servidor baixa o cartaz do TMDB e guarda
    if (posterEscolhido) {
      const id = `capa-${filmeAberto}`;
      aviso($('aviso-filme'), 'Puxando a capa…');
      try {
        const r = await Conta.pedir('/filmes/capa', { metodo: 'POST', dados: { id, poster: posterEscolhido } });
        Dados.guardarImagem(id, r.url);
        aviso($('aviso-filme'), 'Capa colocada.');
        desenharFilmes();
      } catch (err) { aviso($('aviso-filme'), err.message, true); }
      posterEscolhido = '';
    }
  });

  // ---------- Jogos ----------
  $('banner-jogos').addEventListener('click', () => { abaJogos = Dados.jogos('jogando').length ? 'jogando' : 'jogar'; modoJogos = 'lista'; desenharJogos(); abrir('jogos'); });
  let abaJogos = 'jogando';
  let modoJogos = 'lista';
  let jogoAberto = null;
  let editandoJogo = null;
  let capaJogo = '';
  const NOMES_ST_JOGO = { jogar: 'Quero jogar', jogando: 'Jogando', zerado: 'Zerado' };

  function cartaoJogo(j) {
    const c = document.createElement('div');
    c.className = 'cartao-livro';
    const capa = document.createElement('div');
    capa.className = 'capa-livro';
    const url = Dados.imagem(`capa-${j.id}`);
    if (url) capa.style.backgroundImage = `url("${url}")`; else capa.textContent = j.titulo.slice(0, 1).toUpperCase();
    const meio = document.createElement('div');
    meio.className = 'meio-livro';
    const nome = document.createElement('h3'); nome.textContent = j.titulo + (j.ano ? ` (${j.ano})` : '');
    meio.append(nome);
    if (j.desenvolvedora) meio.append(linhaInfo('Desenvolvedora', j.desenvolvedora));
    if (j.plataformas) meio.append(linhaInfo('Plataformas', j.plataformas.split(',').slice(0, 3).join(',')));
    meio.append(linhaInfo('Horas jogadas', j.horas ? `${j.horas} h` : '—'));
    if (j.generos) {
      const g = document.createElement('div'); g.className = 'generos';
      for (const n of j.generos.split(',').map((y) => y.trim()).filter(Boolean).slice(0, 3)) { const t = document.createElement('span'); t.className = 'genero'; t.textContent = n; g.append(t); }
      meio.append(g);
    }
    const lado = document.createElement('div');
    lado.className = 'lado-livro';
    const nota = document.createElement('span');
    nota.className = 'nota-filme nota-pequena';
    nota.textContent = j.nota ? `★ ${String(j.nota).replace('.', ',')}` : '★ —';
    const dias = document.createElement('span');
    dias.className = 'dias-livro';
    const n = Dados.diasJogando(j);
    dias.textContent = j.status === 'jogar' ? 'na lista' : j.status === 'zerado' ? `zerado em ${n} dia${n === 1 ? '' : 's'}` : `${n} dia${n === 1 ? '' : 's'}`;
    lado.append(nota, dias);
    c.append(capa, meio, lado);
    return c;
  }

  function desenharJogos() {
    $('jogos-lista').hidden = modoJogos !== 'lista';
    $('jogo-detalhe').hidden = modoJogos !== 'detalhe';
    $('form-jogo').hidden = modoJogos !== 'form';
    $('abas-jogos').hidden = modoJogos !== 'lista';
    $('btn-novo-jogo').hidden = modoJogos !== 'lista';
    for (const st of ['jogar', 'jogando', 'zerado']) $(`conta-j-${st}`).textContent = Dados.jogos(st).length || '';
    document.querySelectorAll('.aba-jogos').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaJogos));
    if (modoJogos === 'lista') {
      $('titulo-jogos').textContent = 'Jogos';
      const ul = $('lista-jogos');
      ul.innerHTML = '';
      const lista = Dados.jogos(abaJogos);
      for (const j of lista) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.className = 'botao-cartao';
        b.append(cartaoJogo(j));
        b.addEventListener('click', () => { jogoAberto = j.id; modoJogos = 'detalhe'; aviso($('aviso-jogo'), ''); desenharJogos(); scrollTo(0, 0); });
        li.append(b);
        ul.append(li);
      }
      $('jogos-vazio').hidden = lista.length > 0;
      $('jogos-vazio').textContent = { jogar: 'Nenhum jogo na lista. Toque em + Jogo.', jogando: 'Nenhum jogo em andamento. Toque em + Jogo.', zerado: 'Nenhum jogo zerado ainda.' }[abaJogos];
    } else if (modoJogos === 'detalhe') {
      const j = Dados.obter(jogoAberto);
      if (!j) { modoJogos = 'lista'; desenharJogos(); return; }
      $('titulo-jogos').textContent = NOMES_ST_JOGO[j.status];
      const box = $('cartao-jogo-detalhe'); box.innerHTML = ''; box.append(cartaoJogo(j));
      if (document.activeElement !== $('jogo-horas')) $('jogo-horas').value = j.horas || 0;
      if (document.activeElement !== $('jogo-nota')) $('jogo-nota').value = j.nota ? String(j.nota).replace('.', ',') : '';
      marcarSegmento('seg-status-jogo', j.status);
    }
  }
  $('btn-voltar-jogos').addEventListener('click', () => {
    if (modoJogos !== 'lista') { modoJogos = 'lista'; editandoJogo = null; desenharJogos(); } else voltar();
  });
  document.querySelectorAll('.aba-jogos').forEach((a) => a.addEventListener('click', () => { abaJogos = a.dataset.status; desenharJogos(); }));
  function salvarHoras(h) {
    const j = Dados.obter(jogoAberto); if (!j) return;
    let n = { ...j, horas: Math.max(0, Math.floor(Number(h) || 0)) };
    Dados.salvar(n);
    if (j.status === 'jogar' && n.horas > 0) { Dados.mudarStatusJogo(j.id, 'jogando'); abaJogos = 'jogando'; }
    aviso($('aviso-jogo'), `${Dados.obter(j.id).horas} h jogadas.`);
    $('jogo-horas').blur();
    desenharJogos();
  }
  $('btn-salvar-horas').addEventListener('click', () => salvarHoras($('jogo-horas').value));
  $('jogo-horas').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarHoras($('jogo-horas').value); });
  $('btn-mais-hora').addEventListener('click', () => { const j = Dados.obter(jogoAberto); if (j) salvarHoras((j.horas || 0) + 1); });
  $('btn-salvar-nota-jogo').addEventListener('click', () => {
    const j = Dados.obter(jogoAberto); if (!j) return;
    Dados.salvar({ ...j, nota: lerNota($('jogo-nota').value) });
    aviso($('aviso-jogo'), 'Nota salva.');
    desenharJogos();
  });
  $('seg-status-jogo').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !jogoAberto) return;
    Dados.mudarStatusJogo(jogoAberto, b.dataset.v);
    abaJogos = b.dataset.v;
    desenharJogos();
  });
  let confirmandoJogo = false;
  $('btn-apagar-jogo').addEventListener('click', () => {
    if (!jogoAberto) return;
    if (!confirmandoJogo) { confirmandoJogo = true; $('btn-apagar-jogo').textContent = 'Toque de novo para apagar'; setTimeout(() => { confirmandoJogo = false; $('btn-apagar-jogo').textContent = 'Apagar jogo'; }, 4000); return; }
    confirmandoJogo = false; $('btn-apagar-jogo').textContent = 'Apagar jogo';
    Dados.apagar(jogoAberto); jogoAberto = null; modoJogos = 'lista'; desenharJogos();
  });

  function abrirFormJogo(j) {
    editandoJogo = j ? j.id : null;
    capaJogo = '';
    $('titulo-form-jogo').textContent = j ? 'Editar jogo' : 'Novo jogo';
    $('jogo-busca').value = j ? j.titulo : '';
    $('jogo-titulo').value = j ? j.titulo : '';
    $('jogo-dev').value = j ? j.desenvolvedora : '';
    $('jogo-generos').value = j ? j.generos : '';
    $('jogo-ano').value = j && j.ano ? j.ano : '';
    $('jogo-plataformas').value = j ? j.plataformas : '';
    $('jogo-nota-form').value = j && j.nota ? String(j.nota).replace('.', ',') : '';
    $('jogo-status').value = j ? j.status : abaJogos;
    $('rotulo-status-jogo').hidden = Boolean(j);
    $('resultados-jogo').innerHTML = '';
    $('escolhido-jogo').hidden = true;
    aviso($('aviso-busca-jogo'), '');
    modoJogos = 'form';
    desenharJogos();
    scrollTo(0, 0);
    $('jogo-busca').focus();
  }
  $('btn-novo-jogo').addEventListener('click', () => abrirFormJogo(null));
  $('btn-editar-jogo').addEventListener('click', () => abrirFormJogo(Dados.obter(jogoAberto)));
  $('btn-cancelar-jogo').addEventListener('click', () => { modoJogos = editandoJogo ? 'detalhe' : 'lista'; editandoJogo = null; desenharJogos(); });

  async function buscarJogo() {
    const q = $('jogo-busca').value.trim();
    if (!q) return;
    const caixa = $('resultados-jogo');
    caixa.innerHTML = '';
    aviso($('aviso-busca-jogo'), 'Procurando…');
    try {
      const r = await Conta.pedir(`/jogos/buscar?q=${encodeURIComponent(q)}`);
      if (!r.jogos.length) { aviso($('aviso-busca-jogo'), 'Não achei. Tente o nome em inglês ou mais curto.', true); return; }
      aviso($('aviso-busca-jogo'), corrigido(r, 'Toque no jogo certo.'));
      for (const g of r.jogos) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'resultado-filme';
        const img = document.createElement('div');
        img.className = 'capa-mini capa-mini-larga';
        if (g.capa) img.style.backgroundImage = `url("${g.capa.replace('/media/', '/media/crop/600/400/')}")`;
        const txt = document.createElement('div');
        const t = document.createElement('b'); t.textContent = `${g.titulo}${g.ano ? ` (${g.ano})` : ''}`;
        const d = document.createElement('span'); d.className = 'suave pequeno';
        d.textContent = [g.desenvolvedora, g.generos, g.plataformas.split(',').slice(0, 3).join(',')].filter(Boolean).join(' · ');
        txt.append(t, d);
        b.append(img, txt);
        b.addEventListener('click', () => {
          $('jogo-titulo').value = g.titulo;
          $('jogo-dev').value = g.desenvolvedora;
          $('jogo-generos').value = g.generos;
          $('jogo-ano').value = g.ano || '';
          $('jogo-plataformas').value = g.plataformas;
          capaJogo = g.capa;
          caixa.innerHTML = '';
          const esc = $('escolhido-jogo');
          esc.hidden = false;
          esc.innerHTML = '';
          esc.append(img.cloneNode(), Object.assign(document.createElement('span'), { textContent: 'Escolhido. Confira e toque em Salvar.' }));
          aviso($('aviso-busca-jogo'), '');
        });
        caixa.append(b);
      }
    } catch (e) { aviso($('aviso-busca-jogo'), e.message, true); }
  }
  $('btn-buscar-jogo').addEventListener('click', buscarJogo);
  $('jogo-busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscarJogo(); } });

  $('form-jogo').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dados = {
      titulo: $('jogo-titulo').value.trim() || $('jogo-busca').value.trim(),
      desenvolvedora: $('jogo-dev').value.trim(),
      generos: $('jogo-generos').value.trim(),
      ano: Math.max(0, Math.floor(Number($('jogo-ano').value) || 0)),
      plataformas: $('jogo-plataformas').value.trim(),
      nota: lerNota($('jogo-nota-form').value),
    };
    if (!dados.titulo) return;
    const atual = editandoJogo && Dados.obter(editandoJogo);
    if (atual) jogoAberto = Dados.salvar({ ...atual, ...dados }).id;
    else { const st = $('jogo-status').value; jogoAberto = Dados.novoJogo({ ...dados, status: st }).id; abaJogos = st; }
    editandoJogo = null;
    modoJogos = 'detalhe';
    desenharJogos();
    if (capaJogo) {
      const id = `capa-${jogoAberto}`;
      aviso($('aviso-jogo'), 'Puxando a capa…');
      try {
        const r = await Conta.pedir('/jogos/capa', { metodo: 'POST', dados: { id, capa: capaJogo } });
        Dados.guardarImagem(id, r.url);
        aviso($('aviso-jogo'), 'Capa colocada.');
        desenharJogos();
      } catch (err) { aviso($('aviso-jogo'), err.message, true); }
      capaJogo = '';
    }
  });

  // ---------- Planilha no Drive ----------
  async function atualizarInfoPlanilha() {
    try {
      const r = await Conta.pedir('/backup');
      const quando = r.ultimo ? new Date(r.ultimo).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca';
      $('info-planilha').textContent = r.ligada
        ? `Toda noite, às 23:50, o servidor atualiza a sua planilha no Drive: uma aba por mês com o que você fez. Última cópia: ${quando}.`
        : 'A planilha ainda não foi ligada ao servidor.';
    } catch { /* sem internet: deixa o texto como está */ }
  }
  $('btn-planilha').addEventListener('click', async () => {
    aviso($('aviso-planilha'), 'Enviando… (primeiro sincronizo, para a planilha receber o que está só neste aparelho)');
    await Sincronizacao.agora();
    try {
      const r = await Conta.pedir('/backup', { metodo: 'POST', dados: {} });
      aviso($('aviso-planilha'), r.ok ? `Pronto: ${r.linhas} registro(s) na planilha.` : r.erro, !r.ok);
    } catch (e) { aviso($('aviso-planilha'), e.message, true); }
    atualizarInfoPlanilha();
  });

  // ---------- Séries (mesma tela dos filmes, com seletor Filmes | Séries) ----------
  let tipoMidia = 'filmes';     // filmes | series
  let abaSeries = 'assistindo'; // assistir | assistindo | assistido
  let modoSeries = 'lista';
  let serieAberta = null;
  let editandoSerie = null;
  let posterSerie = '';
  const NOMES_ST_SERIE = { assistir: 'Quero assistir', assistindo: 'Assistindo', assistido: 'Assistida' };

  function desenharMidia() {
    marcarSegmento('seg-tipo-midia', tipoMidia);
    const f = tipoMidia === 'filmes';
    for (const id of ['filmes-lista', 'filme-detalhe', 'form-filme', 'abas-filmes']) if (!f) $(id).hidden = true;
    for (const id of ['series-lista', 'serie-detalhe', 'form-serie', 'abas-series']) if (f) $(id).hidden = true;
    if (f) desenharFilmes(); else desenharSeries();
  }
  $('seg-tipo-midia').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    tipoMidia = b.dataset.v;
    if (tipoMidia === 'series' && !Dados.series('assistindo').length) abaSeries = Dados.series('assistir').length ? 'assistir' : 'assistindo';
    desenharMidia();
  });

  function cartaoSerie(x) {
    const c = document.createElement('div');
    c.className = 'cartao-livro';
    const capa = document.createElement('div');
    capa.className = 'capa-livro';
    const url = Dados.imagem(`capa-${x.id}`);
    if (url) capa.style.backgroundImage = `url("${url}")`; else capa.textContent = x.titulo.slice(0, 1).toUpperCase();
    const meio = document.createElement('div');
    meio.className = 'meio-livro';
    const nome = document.createElement('h3'); nome.textContent = x.titulo + (x.ano ? ` (${x.ano})` : '');
    meio.append(nome);
    if (x.criador) meio.append(linhaInfo('Criador', x.criador));
    const temps = Dados.temporadasDe(x);
    if (temps.length) meio.append(linhaInfo('Temporadas', `${temps.length} · ${Dados.totalEpisodios(x)} episódios`));
    meio.append(linhaInfo('Onde estou', x.status === 'assistido' ? 'Terminei' : x.temporada ? `T${x.temporada} · E${x.episodio}` : 'Não comecei'));
    if (x.generos) {
      const g = document.createElement('div'); g.className = 'generos';
      for (const n of x.generos.split(',').map((y) => y.trim()).filter(Boolean).slice(0, 3)) { const t = document.createElement('span'); t.className = 'genero'; t.textContent = n; g.append(t); }
      meio.append(g);
    }
    const lado = document.createElement('div');
    lado.className = 'lado-livro';
    const nota = document.createElement('span');
    nota.className = 'nota-filme nota-pequena';
    nota.textContent = x.nota ? `★ ${String(x.nota).replace('.', ',')}` : '★ —';
    lado.append(nota, anel(Dados.porcentagemSerie(x)));
    c.append(capa, meio, lado);
    return c;
  }

  function desenharSeries() {
    $('series-lista').hidden = modoSeries !== 'lista';
    $('serie-detalhe').hidden = modoSeries !== 'detalhe';
    $('form-serie').hidden = modoSeries !== 'form';
    $('abas-series').hidden = modoSeries !== 'lista';
    $('seg-tipo-midia').hidden = modoSeries !== 'lista';
    $('btn-novo-filme').hidden = modoSeries !== 'lista';
    $('btn-novo-filme').textContent = '+ Série';
    for (const st of ['assistir', 'assistindo', 'assistido']) $(`conta-s-${st}`).textContent = Dados.series(st).length || '';
    document.querySelectorAll('.aba-series').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaSeries));
    if (modoSeries === 'lista') {
      $('titulo-filmes').textContent = 'Séries';
      const ul = $('lista-series');
      ul.innerHTML = '';
      const lista = Dados.series(abaSeries);
      for (const x of lista) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.className = 'botao-cartao';
        b.append(cartaoSerie(x));
        b.addEventListener('click', () => { serieAberta = x.id; modoSeries = 'detalhe'; aviso($('aviso-serie'), ''); desenharSeries(); scrollTo(0, 0); });
        li.append(b);
        ul.append(li);
      }
      $('series-vazio').hidden = lista.length > 0;
      $('series-vazio').textContent = { assistir: 'Nenhuma série na lista. Toque em + Série.', assistindo: 'Nenhuma série em andamento. Toque em + Série.', assistido: 'Nenhuma série terminada ainda.' }[abaSeries];
    } else if (modoSeries === 'detalhe') {
      desenharDetalheSerie();
    }
  }

  function desenharDetalheSerie() {
    const x = Dados.obter(serieAberta);
    if (!x) { modoSeries = 'lista'; desenharSeries(); return; }
    $('titulo-filmes').textContent = NOMES_ST_SERIE[x.status];
    const box = $('cartao-serie-detalhe'); box.innerHTML = ''; box.append(cartaoSerie(x));
    const temps = Dados.temporadasDe(x);
    const sel = $('serie-temporada');
    if (document.activeElement !== sel) {
      sel.innerHTML = '';
      for (const t of temps) { const o = document.createElement('option'); o.value = t.n; o.textContent = `T${t.n}`; sel.append(o); }
      sel.value = String(x.temporada || temps[0]?.n || '');
    }
    const tSel = temps.find((t) => t.n === Number(sel.value));
    if (document.activeElement !== $('serie-episodio')) $('serie-episodio').value = x.temporada === Number(sel.value) ? x.episodio : 0;
    $('serie-de-eps').textContent = tSel ? `de ${tSel.eps}` : 'Sem temporadas. Edite a série e busque de novo.';
    if (document.activeElement !== $('serie-nota')) $('serie-nota').value = x.nota ? String(x.nota).replace('.', ',') : '';
    marcarSegmento('seg-status-serie', x.status);
    // Lista de temporadas: ✓ nas que você terminou, "agora" na atual
    const ul = $('lista-temporadas');
    ul.innerHTML = '';
    for (const t of temps) {
      const li = document.createElement('li');
      const feita = x.status === 'assistido' || t.n < x.temporada || (t.n === x.temporada && x.episodio >= t.eps);
      const atual = !feita && t.n === x.temporada;
      li.className = `temporada${feita ? ' feita' : ''}${atual ? ' atual' : ''}`;
      const a = document.createElement('span'); a.textContent = `Temporada ${t.n}`;
      const b = document.createElement('span'); b.className = 'suave pequeno';
      b.textContent = atual ? `${x.episodio} de ${t.eps} episódios` : `${t.eps} episódios`;
      const c = document.createElement('span'); c.className = 'check-ex'; c.textContent = '✓';
      li.append(c, a, b);
      ul.append(li);
    }
  }
  $('serie-temporada').addEventListener('change', () => {
    const x = Dados.obter(serieAberta); if (!x) return;
    const t = Dados.temporadasDe(x).find((y) => y.n === Number($('serie-temporada').value));
    $('serie-episodio').value = x.temporada === t?.n ? x.episodio : 0;
    $('serie-de-eps').textContent = t ? `de ${t.eps}` : '';
  });
  function salvarEpisodio() {
    const x = Dados.obter(serieAberta); if (!x) return;
    Dados.marcarEpisodio(x.id, Number($('serie-temporada').value), Math.max(0, Math.floor(Number($('serie-episodio').value) || 0)));
    const n = Dados.obter(x.id);
    aviso($('aviso-serie'), n.status === 'assistido' ? 'Série terminada! Foi para "Assistidas".' : `T${n.temporada} · E${n.episodio} — ${Dados.episodiosVistos(n)} de ${Dados.totalEpisodios(n)} episódios (${Dados.porcentagemSerie(n)}%)`);
    abaSeries = n.status;
    $('serie-episodio').blur();
    desenharDetalheSerie();
  }
  $('btn-salvar-episodio').addEventListener('click', salvarEpisodio);
  $('serie-episodio').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarEpisodio(); });
  $('btn-proximo-ep').addEventListener('click', () => {
    if (!serieAberta) return;
    Dados.proximoEpisodio(serieAberta);
    const n = Dados.obter(serieAberta);
    aviso($('aviso-serie'), n.status === 'assistido' ? 'Série terminada! Foi para "Assistidas".' : `Agora: T${n.temporada} · E${n.episodio} (${Dados.porcentagemSerie(n)}%)`);
    abaSeries = n.status;
    desenharDetalheSerie();
  });
  $('btn-salvar-nota-serie').addEventListener('click', () => {
    const x = Dados.obter(serieAberta); if (!x) return;
    Dados.salvar({ ...x, nota: lerNota($('serie-nota').value) });
    aviso($('aviso-serie'), 'Nota salva.');
    desenharDetalheSerie();
  });
  $('seg-status-serie').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !serieAberta) return;
    Dados.mudarStatusSerie(serieAberta, b.dataset.v);
    abaSeries = b.dataset.v;
    desenharDetalheSerie();
  });
  let confirmandoSerie = false;
  $('btn-apagar-serie').addEventListener('click', () => {
    if (!serieAberta) return;
    if (!confirmandoSerie) { confirmandoSerie = true; $('btn-apagar-serie').textContent = 'Toque de novo para apagar'; setTimeout(() => { confirmandoSerie = false; $('btn-apagar-serie').textContent = 'Apagar série'; }, 4000); return; }
    confirmandoSerie = false; $('btn-apagar-serie').textContent = 'Apagar série';
    Dados.apagar(serieAberta); serieAberta = null; modoSeries = 'lista'; desenharSeries();
  });

  function abrirFormSerie(x) {
    editandoSerie = x ? x.id : null;
    posterSerie = '';
    $('titulo-form-serie').textContent = x ? 'Editar série' : 'Nova série';
    $('serie-busca').value = x ? x.titulo : '';
    $('serie-titulo').value = x ? x.titulo : '';
    $('serie-criador').value = x ? x.criador : '';
    $('serie-generos').value = x ? x.generos : '';
    $('serie-ano').value = x && x.ano ? x.ano : '';
    $('serie-temporadas').value = x ? x.temporadas : '';
    $('serie-nota-form').value = x && x.nota ? String(x.nota).replace('.', ',') : '';
    $('serie-status').value = x ? x.status : abaSeries;
    $('rotulo-status-serie').hidden = Boolean(x);
    $('resultados-serie').innerHTML = '';
    $('escolhido-serie').hidden = true;
    aviso($('aviso-busca-serie'), '');
    modoSeries = 'form';
    desenharSeries();
    scrollTo(0, 0);
    $('serie-busca').focus();
  }
  $('btn-editar-serie').addEventListener('click', () => abrirFormSerie(Dados.obter(serieAberta)));
  $('btn-cancelar-serie').addEventListener('click', () => { modoSeries = editandoSerie ? 'detalhe' : 'lista'; editandoSerie = null; desenharSeries(); });

  async function buscarSerie() {
    const q = $('serie-busca').value.trim();
    if (!q) return;
    const caixa = $('resultados-serie');
    caixa.innerHTML = '';
    aviso($('aviso-busca-serie'), 'Procurando…');
    try {
      const r = await Conta.pedir(`/series/buscar?q=${encodeURIComponent(q)}`);
      if (!r.series.length) { aviso($('aviso-busca-serie'), 'Não achei. Tente outro nome (ou o nome original em inglês).', true); return; }
      aviso($('aviso-busca-serie'), corrigido(r, 'Toque na série certa.'));
      for (const f of r.series) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'resultado-filme';
        const img = document.createElement('div');
        img.className = 'capa-mini';
        if (f.poster) img.style.backgroundImage = `url("https://image.tmdb.org/t/p/w154${f.poster}")`;
        const txt = document.createElement('div');
        const nT = f.temporadas ? f.temporadas.split(',').length : 0;
        const t = document.createElement('b'); t.textContent = `${f.titulo}${f.ano ? ` (${f.ano})` : ''}`;
        const d = document.createElement('span'); d.className = 'suave pequeno';
        d.textContent = [nT ? `${nT} temporada(s)` : '', f.criador, f.generos].filter(Boolean).join(' · ') || f.original;
        txt.append(t, d);
        b.append(img, txt);
        b.addEventListener('click', () => {
          $('serie-titulo').value = f.titulo;
          $('serie-criador').value = f.criador;
          $('serie-generos').value = f.generos;
          $('serie-ano').value = f.ano || '';
          $('serie-temporadas').value = f.temporadas;
          posterSerie = f.poster;
          caixa.innerHTML = '';
          const esc = $('escolhido-serie');
          esc.hidden = false;
          esc.innerHTML = '';
          esc.append(img.cloneNode(), Object.assign(document.createElement('span'), { textContent: `Escolhida: ${nT} temporada(s). Confira e toque em Salvar.` }));
          aviso($('aviso-busca-serie'), '');
        });
        caixa.append(b);
      }
    } catch (e) { aviso($('aviso-busca-serie'), e.message, true); }
  }
  $('btn-buscar-serie').addEventListener('click', buscarSerie);
  $('serie-busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscarSerie(); } });

  $('form-serie').addEventListener('submit', async (e) => {
    e.preventDefault();
    const temporadas = $('serie-temporadas').value.replace(/\s/g, '');
    const dados = {
      titulo: $('serie-titulo').value.trim() || $('serie-busca').value.trim(),
      criador: $('serie-criador').value.trim(),
      generos: $('serie-generos').value.trim(),
      ano: Math.max(0, Math.floor(Number($('serie-ano').value) || 0)),
      temporadas: /^(\d{1,3}:\d{1,4})(,\d{1,3}:\d{1,4})*$/.test(temporadas) ? temporadas : '',
      nota: lerNota($('serie-nota-form').value),
    };
    if (!dados.titulo) return;
    const atual = editandoSerie && Dados.obter(editandoSerie);
    if (atual) serieAberta = Dados.salvar({ ...atual, ...dados }).id;
    else { const st = $('serie-status').value; serieAberta = Dados.novaSerie({ ...dados, status: st }).id; abaSeries = st; }
    editandoSerie = null;
    modoSeries = 'detalhe';
    desenharSeries();
    if (posterSerie) {
      const id = `capa-${serieAberta}`;
      aviso($('aviso-serie'), 'Puxando a capa…');
      try {
        const r = await Conta.pedir('/filmes/capa', { metodo: 'POST', dados: { id, poster: posterSerie } });
        Dados.guardarImagem(id, r.url);
        aviso($('aviso-serie'), 'Capa colocada.');
        desenharSeries();
      } catch (err) { aviso($('aviso-serie'), err.message, true); }
      posterSerie = '';
    }
  });
  document.querySelectorAll('.aba-series').forEach((a) => a.addEventListener('click', () => { abaSeries = a.dataset.status; desenharSeries(); }));

  // ---------- Buscar capa na internet (Open Library; Google Livros como 2ª tentativa) ----------
  // Grátis e sem chave. A capa escolhida é baixada, reduzida e guardada como as outras imagens.
  async function buscarCapas(texto) {
    const achados = [];
    try {
      const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(texto)}&limit=20&fields=title,author_name,cover_i,number_of_pages_median`);
      const d = await r.json();
      for (const x of d.docs || []) {
        if (!x.cover_i) continue;
        achados.push({ titulo: x.title, autor: (x.author_name || []).slice(0, 2).join(', '), paginas: x.number_of_pages_median || 0,
          mini: `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`, grande: `https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg` });
      }
    } catch (e) { console.warn('Open Library falhou', e); }
    if (achados.length < 3) {
      try {
        const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(texto)}&maxResults=10&printType=books`);
        if (r.ok) {
          const d = await r.json();
          for (const i of d.items || []) {
            const img = i.volumeInfo.imageLinks?.thumbnail;
            if (!img) continue;
            const u = img.replace('http://', 'https://');
            achados.push({ titulo: i.volumeInfo.title, autor: (i.volumeInfo.authors || []).slice(0, 2).join(', '), paginas: i.volumeInfo.pageCount || 0, mini: u, grande: u.replace('zoom=1', 'zoom=2') });
          }
        }
      } catch (e) { console.warn('Google Livros falhou', e); }
    }
    return achados.slice(0, 12);
  }

  async function mostrarResultadosCapa() {
    const caixa = $('resultados-capa');
    const texto = $('campo-busca-capa').value.trim();
    if (!texto) return;
    caixa.innerHTML = '';
    aviso($('aviso-capa'), 'Procurando capas…');
    const achados = await buscarCapas(texto);
    if (!achados.length) { aviso($('aviso-capa'), 'Não achei capas. Tente só o nome do livro, ou o nome em inglês. Se não der, use "Usar foto do PC".', true); return; }
    aviso($('aviso-capa'), `${achados.length} capa(s) encontrada(s).`);
    for (const a of achados) {
      const b = document.createElement('button');
      b.className = 'resultado-capa';
      b.title = `${a.titulo}${a.autor ? ' — ' + a.autor : ''}`;
      const img = document.createElement('img');
      img.src = a.mini; img.alt = a.titulo; img.loading = 'lazy';
      img.onerror = () => b.remove();
      const leg = document.createElement('span');
      leg.textContent = a.paginas ? `${a.paginas} pág.` : '—';
      b.append(img, leg);
      b.addEventListener('click', () => escolherCapa(a));
      caixa.append(b);
    }
  }

  async function escolherCapa(a) {
    if (!livroAberto) return;
    const id = `capa-${livroAberto}`;
    try {
      aviso($('aviso-capa'), 'Salvando a capa…');
      let r = await fetch(a.grande);
      if (!r.ok || (await r.clone().blob()).size < 1000) r = await fetch(a.mini); // às vezes a grande não existe
      const blob = await r.blob();
      const url = await reduzirImagem(blob, 600);
      await Conta.pedir('/imagem', { metodo: 'POST', dados: { id, url } });
      Dados.guardarImagem(id, url);
      $('busca-capa').hidden = true;
      aviso($('aviso-capa'), 'Capa colocada. Aparece no celular na próxima sincronização.');
      desenharDetalheLivro();
    } catch (e) {
      aviso($('aviso-capa'), 'Não consegui baixar essa capa. Tente outra ou use "Usar foto do PC".', true);
    }
  }

  function abrirBuscaCapa() {
    const l = Dados.obter(livroAberto);
    if (!l) return;
    $('busca-capa').hidden = false;
    $('campo-busca-capa').value = l.titulo; // só o nome: o autor às vezes vem escrito diferente e atrapalha
    mostrarResultadosCapa();
  }
  $('btn-buscar-capa').addEventListener('click', () => { if ($('busca-capa').hidden) abrirBuscaCapa(); else $('busca-capa').hidden = true; });
  $('form-busca-capa').addEventListener('submit', (e) => { e.preventDefault(); mostrarResultadosCapa(); });

  $('form-nota').addEventListener('submit', (e) => {
    e.preventDefault();
    const l = Dados.obter(livroAberto);
    const txt = $('nota-texto').value.trim();
    if (!l || !txt) return;
    Dados.novaNota(l.id, txt, Math.max(0, Math.floor(Number($('nota-pagina').value) || 0)));
    $('nota-texto').value = '';
    desenharDetalheLivro();
  });

  // + Novo: já cria o item na aba que você está vendo
  $('btn-novo').addEventListener('click', () => {
    idItem = null;
    preencherItem({ titulo: '', descricao: '', categoria: 'projeto', status: abaAtual });
    abrir('item');
    $('campo-titulo').focus();
  });

  // ---------- Treino / Estudo do dia ----------
  function abrirDia(tipo) {
    diaAtual = tipo;
    $('titulo-dia').textContent = DIA[tipo].titulo;
    $('campo-dia').placeholder = DIA[tipo].placeholder;
    $('data-dia').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    desenharDia();
    abrir('dia');
  }

  // Contador da Fase 1: dias de treino feitos (dia com ao menos 1 ✓), até 30
  function textoContador(t) {
    const n = Dados.treinosDaFase(), meta = TreinoPlano.META;
    if (t.diaDoPrograma < 1) {
      const [a, m, d] = TreinoPlano.INICIO.split('-');
      return `A Fase 1 começa em ${d}/${m}. Hoje não conta no contador.`;
    }
    if (n >= meta) return `Fase 1 concluída: ${meta} de ${meta} treinos 🎉`;
    return `Treino ${n} de ${meta} · Dia ${t.diaDoPrograma} da Fase 1`;
  }

  // Treino: vem pronto do TreinoPlano. Cartão = imagem + código + nome + ✓
  function desenharTreino() {
    const t = TreinoPlano.doDia();
    $('nome-treino').textContent = `${t.dia} · ${t.nome}`;
    $('info-treino').textContent = t.info;
    $('contador-treino').textContent = textoContador(t);
    const lista = $('lista-dia');
    lista.innerHTML = '';
    for (const ex of t.exercicios) {
      const feito = Dados.treinoFeito(ex.chave);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = `cartao-ex${feito ? ' feito' : ''}`;
      b.setAttribute('aria-pressed', String(feito));
      const img = document.createElement('div');
      img.className = 'img-ex';
      const url = Dados.imagem(TreinoPlano.chaveImagem(ex.codigoImagem));
      if (url) {
        img.style.backgroundImage = `url("${url}")`;
        // Tocar na imagem abre ela em tela cheia (o resto do cartão continua marcando ✓)
        img.addEventListener('click', (e) => { e.stopPropagation(); abrirVisor(url, `${ex.codigoImagem} · ${ex.nome}`); });
      } else img.textContent = ex.codigoImagem;
      const txt = document.createElement('div');
      txt.className = 'txt-ex';
      const cod = document.createElement('span');
      cod.className = 'cod-ex';
      cod.textContent = ex.codigos.join(' / ');
      const nome = document.createElement('span');
      nome.className = 'nome-ex';
      nome.textContent = ex.nome;
      txt.append(cod, nome);
      const check = document.createElement('span');
      check.className = 'check-ex';
      check.textContent = '✓';
      b.append(img, txt, check);
      b.addEventListener('click', () => { Dados.marcarTreino(ex.chave, ex.nome, !feito); desenharDia(); });
      li.append(b);
      lista.append(li);
    }
  }

  // Estudo: matérias do dia (ou todas). Em cada uma: próximo conteúdo,
  // o que falta estudar e o que já foi (com a data).
  let modoEstudo = 'hoje';
  const abertas = new Set();
  const dataCurta = (iso) => iso.split('-').reverse().slice(0, 2).join('/');

  function linhaConteudo(c, reg, proximo) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = `conteudo${reg ? ' feito' : ''}${proximo ? ' proximo' : ''}`;
    b.setAttribute('aria-pressed', String(Boolean(reg)));
    const check = document.createElement('span');
    check.className = 'check-ex';
    check.textContent = '✓';
    const txt = document.createElement('span');
    txt.className = 'nome-conteudo';
    txt.textContent = c.nome;
    b.append(check, txt);
    if (proximo || reg) {
      const tag = document.createElement('span');
      tag.className = proximo ? 'tag-proximo' : 'data-conteudo';
      tag.textContent = proximo ? 'Próximo' : dataCurta(reg.feitoEm || Dados.hoje());
      b.append(tag);
    }
    b.addEventListener('click', () => { Dados.marcarConteudo(c.id, c.nome, !reg); desenharDia(); });
    li.append(b);
    return li;
  }

  function desenharEstudo() {
    const hoje = EstudoPlano.doDia();
    const materias = modoEstudo === 'hoje' ? hoje.materias : EstudoPlano.todas();
    $('nome-estudo').textContent = modoEstudo === 'hoje' ? `${hoje.dia} · ${hoje.materias.map((m) => m.nome).join(', ')}` : 'Todas as matérias';
    const geral = Dados.progressoMaterias(EstudoPlano.todas());
    $('barra-estudo').style.width = `${(geral.feitos / geral.total) * 100}%`;
    $('numero-estudo').textContent = `Formação: ${geral.feitos} de ${geral.total} conteúdos (${Math.round((geral.feitos / geral.total) * 100)}%)`;
    marcarSegmento('seg-estudo', modoEstudo);

    const caixa = $('materias-estudo');
    caixa.innerHTML = '';
    for (const m of materias) {
      const pendentes = m.conteudos.filter((c) => !Dados.conteudoEstudado(c.id));
      const feitos = m.conteudos.filter((c) => Dados.conteudoEstudado(c.id));
      const det = document.createElement('details');
      det.className = 'materia';
      det.open = abertas.has(m.chave);
      det.addEventListener('toggle', () => { if (det.open) abertas.add(m.chave); else abertas.delete(m.chave); });

      const sum = document.createElement('summary');
      const topo = document.createElement('span');
      topo.className = 'materia-topo';
      const nome = document.createElement('span');
      nome.className = 'materia-nome';
      nome.textContent = m.nome;
      const num = document.createElement('span');
      num.className = 'suave pequeno';
      num.textContent = `${feitos.length}/${m.conteudos.length}`;
      topo.append(nome, num);
      const barra = document.createElement('span');
      barra.className = 'barra';
      const cheia = document.createElement('span');
      cheia.className = 'barra-cheia';
      cheia.style.width = `${(feitos.length / m.conteudos.length) * 100}%`;
      barra.append(cheia);
      const prox = document.createElement('span');
      prox.className = 'suave pequeno';
      prox.textContent = pendentes.length ? `Próximo: ${pendentes[0].nome}` : 'Matéria concluída ✓';
      sum.append(topo, barra, prox);
      det.append(sum);

      const obj = document.createElement('p');
      obj.className = 'suave pequeno objetivo';
      obj.textContent = m.objetivo;
      det.append(obj);
      if (pendentes.length) {
        const t = document.createElement('h4'); t.textContent = `Falta estudar (${pendentes.length})`;
        const ul = document.createElement('ul'); ul.className = 'lista-conteudos';
        pendentes.forEach((c, i) => ul.append(linhaConteudo(c, null, i === 0)));
        det.append(t, ul);
      }
      if (feitos.length) {
        const t = document.createElement('h4'); t.textContent = `Já estudado (${feitos.length})`;
        const ul = document.createElement('ul'); ul.className = 'lista-conteudos';
        feitos.forEach((c) => ul.append(linhaConteudo(c, Dados.conteudoEstudado(c.id), false)));
        det.append(t, ul);
      }
      caixa.append(det);
    }
  }
  $('seg-estudo').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    modoEstudo = b.dataset.v;
    desenharEstudo();
  });

  function desenharDia() {
    const capa = $('capa-dia');
    const url = Dados.imagem(diaAtual);
    capa.hidden = !url;
    capa.style.backgroundImage = url ? `url("${url}")` : '';
    aplicarProporcao(capa, url); // a capa no topo da tela também aparece inteira

    const ehTreino = diaAtual === 'treino';
    const ehEstudo = diaAtual === 'estudo';
    $('cabecalho-treino').hidden = !ehTreino;
    $('cabecalho-estudo').hidden = !ehEstudo;
    $('materias-estudo').hidden = !ehEstudo;
    $('criterio-estudo').hidden = !ehEstudo;
    $('refeicoes-dia').hidden = diaAtual !== 'alimentacao';
    $('cabecalho-alimentacao').hidden = diaAtual !== 'alimentacao';
    $('form-dia').hidden = true;
    $('dia-vazio').hidden = true;
    $('lista-dia').innerHTML = '';
    if (ehTreino) {
      $('dica-dia').textContent = 'Toque no exercício para marcar como feito. Amanhã o app troca sozinho para o treino do dia.';
      desenharTreino();
      return;
    }
    if (ehEstudo) {
      $('dica-dia').textContent = 'Toque na matéria para ver os conteúdos. O que você marcar como estudado fica marcado de vez.';
      desenharEstudo();
      return;
    }
    if (diaAtual === 'alimentacao') { desenharAlimentacao(); return; }

    const lista = $('lista-dia');
    lista.innerHTML = '';
    const itens = Dados.doDia(diaAtual);
    for (const r of itens) {
      const li = document.createElement('li');
      li.className = 'linha-check';
      const rot = document.createElement('label');
      const cx = document.createElement('input');
      cx.type = 'checkbox';
      cx.checked = Dados.feitoHoje(r);
      cx.addEventListener('change', () => { Dados.marcar(r.id, cx.checked); desenharDia(); });
      const t = document.createElement('span');
      t.textContent = r.texto;
      rot.append(cx, t);
      rot.classList.toggle('feito', cx.checked);
      const x = document.createElement('button');
      x.className = 'btn-icone pequeno-x';
      x.setAttribute('aria-label', `Tirar "${r.texto}" da lista`);
      x.textContent = '×';
      x.addEventListener('click', () => { Dados.apagar(r.id); desenharDia(); });
      li.append(rot, x);
      lista.append(li);
    }
    const vazio = $('dia-vazio');
    vazio.hidden = itens.length > 0;
    vazio.textContent = DIA[diaAtual].vazio;
  }
  // ---------- Alimentação do dia ----------
  // Cada refeição: o que você lançou (nome · peso · foto), "+ Lançar alimento" e "Pulei esta refeição".
  // Com cardápio: cada alimento planejado ganha "Comi / Substituí / Não comi".
  let formComida = null;      // { refeicao, modo: 'extra' | 'comeu' | 'substituiu', planejado }
  let fotoComida = null;      // arquivo da foto escolhida no formulário aberto
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function desenharAlimentacao() {
    const sit = Dados.situacaoAlimentacao();
    const plano = AlimentacaoPlano.situacao();
    $('fase-dia-alim').textContent = plano.texto;
    $('missao-alim').textContent = plano.missao ? `Missão: ${plano.missao}` : plano.objetivo;
    $('dica-dia').textContent = sit.feitas === sit.total
      ? 'Todas as refeições de hoje registradas ✓ — o dia já contou no 🔥 Alimentação.'
      : `Pese e fotografe o que for comer, e lance aqui. ${sit.feitas} de ${sit.total} refeições registradas. O 🔥 Alimentação conta o dia quando todas estiverem registradas (pular também é registro).`;
    const caixa = $('refeicoes-dia');
    caixa.hidden = false;
    caixa.innerHTML = '';
    for (const r of sit.refeicoes) {
      const sec = el('section', `refeicao${r.registrada ? ' registrada' : ''}`);
      const topo = el('div', 'refeicao-topo');
      topo.append(el('b', '', `${r.hora} · ${r.nome}`), el('span', 'refeicao-status', r.registrada ? '✓ registrada' : 'pendente'));
      sec.append(topo);

      // Alimentos do cardápio ainda sem resposta
      for (const p of r.faltam) {
        const linha = el('div', 'planejado');
        const nomeP = el('button', 'link-receita', `${p.nome} · como fazer ›`);
        nomeP.addEventListener('click', () => abrirReceita(p, r));
        linha.append(nomeP);
        const bt = el('div', 'botoes-planejado');
        const b1 = el('button', 'btn-mini', 'Comi'), b2 = el('button', 'btn-mini', 'Substituí'), b3 = el('button', 'btn-mini', 'Não comi');
        b1.addEventListener('click', () => abrirFormComida({ refeicao: r.chave, modo: 'comeu', planejado: p }));
        b2.addEventListener('click', () => abrirFormComida({ refeicao: r.chave, modo: 'substituiu', planejado: p }));
        b3.addEventListener('click', () => { Dados.lancarComida({ refeicao: r.chave, planejado: p.chave, planejadoNome: p.nome, nome: p.nome, peso: 0, situacao: 'nao' }); desenharDia(); });
        bt.append(b1, b2, b3);
        linha.append(bt);
        sec.append(linha);
      }

      // O que já foi lançado
      const ul = el('ul', 'comidas');
      for (const c of r.comidas) {
        const li = el('li', `comida ${c.situacao}`);
        const mini = Dados.imagem(`mini-${c.id}`);
        const foto = el('div', 'foto-comida');
        if (mini) foto.style.backgroundImage = `url("${mini}")`;
        else foto.textContent = c.situacao === 'nao' ? '✗' : '📷';
        const txt = el('div', 'txt-comida');
        const titulo = c.situacao === 'nao' ? (c.planejado ? `Não comeu: ${c.nome}` : 'Pulou a refeição')
          : c.situacao === 'substituiu' ? `${c.nome} (no lugar de ${c.planejadoNome || c.planejado})` : c.nome;
        txt.append(el('span', 'nome-comida', titulo));
        if (c.situacao !== 'nao') {
          const pend = Dados.imagem(`fotopend-${c.id}`);
          const detalhe = el('span', 'suave pequeno', `${c.peso} g · `);
          if (c.foto) { const a = el('a', '', 'foto no Drive'); a.href = c.foto; a.target = '_blank'; a.rel = 'noopener'; detalhe.append(a); }
          else detalhe.append(pend ? 'foto enviando…' : 'sem foto');
          txt.append(detalhe);
        }
        const x = el('button', 'btn-icone pequeno-x', '×');
        x.setAttribute('aria-label', `Apagar "${titulo}"`);
        let confirmando = false;
        x.addEventListener('click', () => {
          if (!confirmando) { confirmando = true; x.textContent = 'Apagar?'; x.classList.add('confirmar'); return; }
          Dados.apagarComida(c.id); Dados.guardarImagem(`mini-${c.id}`, ''); Dados.guardarImagem(`fotopend-${c.id}`, ''); desenharDia();
        });
        li.append(foto, txt, x);
        ul.append(li);
      }
      sec.append(ul);

      // Formulário (só na refeição em que foi aberto)
      if (formComida && formComida.refeicao === r.chave) sec.append(montarFormComida());
      else {
        const acoes = el('div', 'botoes');
        const novo = el('button', 'btn-secundario', '+ Lançar alimento');
        novo.addEventListener('click', () => abrirFormComida({ refeicao: r.chave, modo: 'extra' }));
        acoes.append(novo);
        if (!r.comidas.length) {
          const pulei = el('button', 'btn-texto', 'Pulei esta refeição');
          pulei.addEventListener('click', () => {
            for (const p of r.faltam) Dados.lancarComida({ refeicao: r.chave, planejado: p.chave, planejadoNome: p.nome, nome: p.nome, peso: 0, situacao: 'nao' });
            if (!r.faltam.length) Dados.lancarComida({ refeicao: r.chave, nome: '(pulou a refeição)', peso: 0, situacao: 'nao' });
            desenharDia();
          });
          acoes.append(pulei);
        }
        sec.append(acoes);
      }
      caixa.append(sec);
    }
    enviarFotosPendentes();
  }

  function abrirFormComida(f) { formComida = f; fotoComida = null; desenharDia(); setTimeout(() => $('comida-' + (f.modo === 'comeu' ? 'peso' : 'nome'))?.focus(), 0); }

  function montarFormComida() {
    const f = formComida;
    const form = el('form', 'form-comida');
    form.noValidate = true; // os avisos são do próprio app
    const titulo = f.modo === 'comeu' ? `Comi: ${f.planejado.nome}` : f.modo === 'substituiu' ? `No lugar de ${f.planejado.nome}, comi:` : 'O que você comeu?';
    form.append(el('b', '', titulo));
    if (f.modo !== 'comeu') {
      const l = el('label', 'rotulo-campo', 'Nome');
      const i = el('input', 'campo'); i.id = 'comida-nome'; i.maxLength = 160; i.required = true; i.placeholder = 'Ex.: Frango grelhado';
      l.append(i); form.append(l);
    }
    const lp = el('label', 'rotulo-campo', 'Peso (g) — pese antes de comer');
    const ip = el('input', 'campo'); ip.id = 'comida-peso'; ip.type = 'number'; ip.inputMode = 'numeric'; ip.min = '1'; ip.max = '10000'; ip.required = true;
    if (f.planejado && f.planejado.peso) ip.placeholder = `cardápio: ${f.planejado.peso} g`;
    lp.append(ip); form.append(lp);
    const lf = el('label', 'btn-secundario btn-foto', fotoComida ? '📷 Trocar foto' : '📷 Tirar foto');
    const inf = el('input'); inf.type = 'file'; inf.accept = 'image/*'; inf.setAttribute('capture', 'environment'); inf.hidden = true; inf.id = 'comida-foto';
    lf.append(inf);
    const previa = el('div', 'previa-comida');
    if (fotoComida) previa.style.backgroundImage = `url("${URL.createObjectURL(fotoComida)}")`;
    previa.hidden = !fotoComida;
    inf.addEventListener('change', () => {
      fotoComida = inf.files[0] || null;
      previa.hidden = !fotoComida;
      if (fotoComida) previa.style.backgroundImage = `url("${URL.createObjectURL(fotoComida)}")`;
      lf.firstChild.textContent = fotoComida ? '📷 Trocar foto' : '📷 Tirar foto';
    });
    form.append(lf, previa);
    const av = el('p', 'aviso'); av.setAttribute('aria-live', 'polite'); form.append(av);
    const bt = el('div', 'botoes');
    const salvar = el('button', 'btn-primario', 'Salvar'); salvar.type = 'submit';
    const cancelar = el('button', 'btn-texto', 'Cancelar'); cancelar.type = 'button';
    cancelar.addEventListener('click', () => { formComida = null; fotoComida = null; desenharDia(); });
    bt.append(salvar, cancelar); form.append(bt);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = f.modo === 'comeu' ? f.planejado.nome : $('comida-nome').value.trim();
      const peso = Math.round(Number(ip.value) || 0);
      if (!nome) { aviso(av, 'Coloque o nome do que comeu.', true); return; }
      if (peso <= 0) { aviso(av, 'Coloque o peso em gramas.', true); ip.focus(); return; }
      if (!fotoComida && !av.dataset.semFoto) { av.dataset.semFoto = '1'; aviso(av, 'Faltou a foto. Toque em 📷 Tirar foto — ou em Salvar de novo para salvar sem foto.', true); return; }
      salvar.disabled = true;
      const rec = Dados.lancarComida({ refeicao: f.refeicao, planejado: f.planejado ? f.planejado.chave : '', planejadoNome: f.planejado ? f.planejado.nome : '', nome, peso, situacao: f.modo === 'substituiu' ? 'substituiu' : 'comeu' });
      if (fotoComida) {
        try {
          // Pequena (só neste aparelho, para mostrar na lista) e boa (vai para o Drive)
          Dados.guardarImagem(`mini-${rec.id}`, await reduzirImagem(fotoComida, 240));
          Dados.guardarImagem(`fotopend-${rec.id}`, await reduzirImagem(fotoComida, 1280));
        } catch (err) { console.warn('foto', err); }
      }
      formComida = null; fotoComida = null;
      desenharDia();
    });
    return form;
  }

  // Sobe as fotos que ainda estão só no aparelho (na hora, ou quando voltar a internet)
  let enviandoFotos = false;
  async function enviarFotosPendentes() {
    if (enviandoFotos || !Conta.logado() || !navigator.onLine) return;
    const chaves = Dados.chavesImagem('fotopend-');
    if (!chaves.length) return;
    enviandoFotos = true;
    try {
      for (const k of chaves) {
        const id = k.slice('fotopend-'.length);
        const rec = Dados.obter(id);
        if (!rec) { Dados.guardarImagem(k, ''); continue; }
        try {
          const r = await Conta.pedir('/comida/foto', { metodo: 'POST', dados: {
            id, pasta: rec.dia.slice(0, 7), dados: Dados.imagem(k),
            nome: `${rec.dia} ${AlimentacaoPlano.nomeRefeicao(rec.refeicao)} - ${rec.nome}`,
          } });
          Dados.salvar({ ...Dados.obter(id), foto: r.url });
          Dados.guardarImagem(k, '');
        } catch (e) { console.warn('Foto fica para depois:', e.message); break; }
      }
      // Miniaturas de mais de 7 dias saem do aparelho (a foto fica no Drive)
      const limite = new Date(); limite.setDate(limite.getDate() - 7);
      for (const k of Dados.chavesImagem('mini-')) {
        const rec = Dados.obter(k.slice(5));
        if (!rec || new Date(`${rec.dia}T12:00:00`) < limite) Dados.guardarImagem(k, '');
      }
    } finally { enviandoFotos = false; }
  }
  window.addEventListener('online', () => enviarFotosPendentes());

  $('form-dia').addEventListener('submit', (e) => {
    e.preventDefault();
    const campo = $('campo-dia');
    const txt = campo.value.trim();
    if (!txt) return;
    Dados.adicionarDoDia(diaAtual, txt);
    campo.value = '';
    desenharDia();
    campo.focus();
  });

  // ---------- Item ----------
  function marcarSegmento(grupo, valor) {
    $(grupo).querySelectorAll('button').forEach((b) => b.classList.toggle('ativo', b.dataset.v === valor));
  }
  const valorSegmento = (grupo) => $(grupo).querySelector('.ativo')?.dataset.v;

  function preencherItem(it) {
    $('campo-titulo').value = it.titulo;
    $('campo-descricao').value = it.descricao;
    marcarSegmento('seg-categoria', it.categoria);
    marcarSegmento('seg-status', it.status);
    $('btn-apagar').hidden = !idItem;
    $('status-salvo').textContent = '';
    confirmandoApagar = false;
    $('btn-apagar').textContent = 'Apagar';
  }
  function abrirItem(id) {
    const it = Dados.obter(id);
    if (!it) return;
    idItem = id;
    preencherItem(it);
    abrir('item');
  }

  function salvarItemAgora() {
    clearTimeout(timerSalvar);
    if (telas.item.hidden) return;
    const dados = {
      titulo: $('campo-titulo').value.trim(),
      descricao: $('campo-descricao').value,
      categoria: valorSegmento('seg-categoria'),
      status: valorSegmento('seg-status'),
    };
    if (!idItem) {
      if (!dados.titulo && !dados.descricao.trim()) return; // não cria item vazio
      idItem = Dados.novoItem(dados).id;
      $('btn-apagar').hidden = false;
    } else {
      const atual = Dados.obter(idItem);
      if (!atual) return;
      if (atual.titulo === dados.titulo && atual.descricao === dados.descricao && atual.categoria === dados.categoria && atual.status === dados.status) return;
      Dados.salvar({ ...atual, ...dados });
    }
    abaAtual = dados.status; // ao voltar, mostra a aba onde o item está
    $('status-salvo').textContent = 'Salvo';
  }
  function salvarItemDepois() {
    $('status-salvo').textContent = '…';
    clearTimeout(timerSalvar);
    timerSalvar = setTimeout(salvarItemAgora, 500);
  }
  $('campo-titulo').addEventListener('input', salvarItemDepois);
  $('campo-descricao').addEventListener('input', salvarItemDepois);
  for (const g of ['seg-categoria', 'seg-status']) {
    $(g).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      marcarSegmento(g, b.dataset.v);
      salvarItemAgora();
    });
  }
  $('btn-apagar').addEventListener('click', () => {
    if (!confirmandoApagar) { confirmandoApagar = true; $('btn-apagar').textContent = 'Confirmar?'; return; }
    if (idItem) Dados.apagar(idItem);
    idItem = null;
    telas.item.hidden = true; // não salva de novo ao sair
    voltar();
  });

  // ---------- Configurações ----------
  function abrirConfig() {
    $('campo-link').value = Conta.link();
    $('btn-compartilhar').hidden = !navigator.share;
    aviso($('aviso-link'), '');
    aviso($('aviso-imagem'), '');
    const pc = ehPC();
    $('imagens-pc').hidden = !pc;
    $('imagens-celular').hidden = pc;
    $('exercicios-pc').hidden = !pc;
    $('exercicios-celular').hidden = pc;
    $('receitas-pc').hidden = !pc;
    $('receitas-celular').hidden = pc;
    aviso($('aviso-exercicios'), '');
    aviso($('aviso-receitas'), '');
    desenharPrevias();
    atualizarInfoSync();
    atualizarInfoPlanilha();
    abrir('config');
  }
  function desenharPrevias() {
    for (const id of ['treino', 'estudo', 'alimentacao', 'leitura', 'filmes', 'jogos']) {
      const url = Dados.imagem(id);
      const el = $(`previa-${id}`);
      el.style.backgroundImage = url ? `url("${url}")` : '';
      el.textContent = url ? '' : 'Sem imagem';
    }
    desenharGradeExercicios();
    desenharGradeReceitas();
  }

  // Imagens das receitas (AL01…): mesma ideia da grade dos exercícios
  function desenharGradeReceitas() {
    const grade = $('grade-receitas');
    grade.innerHTML = '';
    for (const it of AlimentacaoPlano.itensImagem()) {
      const url = Dados.imagem(it.chave);
      const rot = document.createElement('label');
      rot.className = `mini-ex${url ? '' : ' sem'}`;
      rot.title = `${it.codigo ? it.codigo + ' · ' : ''}${it.nome} — clique para trocar`;
      const img = document.createElement('div');
      img.className = 'img-ex';
      if (url) img.style.backgroundImage = `url("${url}")`;
      const legenda = document.createElement('span');
      legenda.className = 'legenda-prato';
      legenda.textContent = it.codigo || it.nome;
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
      inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; if (f) enviarReceitas([[it, f]]); });
      rot.append(img, legenda, inp);
      grade.append(rot);
    }
  }
  async function enviarReceitas(pares) {
    const av = $('aviso-receitas');
    let ok = 0;
    for (const [it, arquivo] of pares) {
      const rotulo = it.codigo || it.nome;
      aviso(av, `Enviando ${rotulo} (${ok + 1} de ${pares.length})…`);
      try {
        const url = await reduzirImagem(arquivo, 1440); // fichas com texto: precisa de boa resolução
        await Conta.pedir('/imagem', { metodo: 'POST', dados: { id: it.chave, url } });
        Dados.guardarImagem(it.chave, url);
        ok++;
      } catch (e) { aviso(av, `${rotulo}: ${e.message}`, true); return 0; }
    }
    desenharGradeReceitas();
    aviso(av, `${ok} imagem(ns) enviada(s).`);
    return ok;
  }
  // Vários arquivos: AL01–AL18 pelo código; os outros pratos pelo NOME do arquivo
  $('entrada-receitas').addEventListener('change', async () => {
    const arquivos = [...$('entrada-receitas').files];
    $('entrada-receitas').value = '';
    const pares = [], fora = [], ignorados = [];
    for (const f of arquivos) {
      const it = AlimentacaoPlano.casarArquivo(f.name);
      if (!it) ignorados.push(f.name);
      else { pares.push([it, f]); if (it.foraDoCardapio) fora.push(it.codigo || it.nome); }
    }
    if (!pares.length) { aviso($('aviso-receitas'), 'Não reconheci nenhum arquivo. Use o código (AL01…AL18) ou o nome do prato no nome do arquivo.', true); return; }
    const ok = await enviarReceitas(pares);
    if (!ok) return;
    const extra = [fora.length && `${fora.length} não estão no cardápio (guardadas para depois: ${fora.join(', ')})`, ignorados.length && `não reconheci: ${ignorados.join(', ')}`].filter(Boolean);
    if (extra.length) aviso($('aviso-receitas'), `${ok} enviada(s). ${extra.join('. ')}.`, true);
  });

  // Grade com todos os códigos: mostra quais já têm imagem
  function desenharGradeExercicios() {
    const grade = $('grade-exercicios');
    grade.innerHTML = '';
    for (const codigo of TreinoPlano.codigos()) {
      const url = Dados.imagem(TreinoPlano.chaveImagem(codigo));
      const rot = document.createElement('label');
      rot.className = `mini-ex${url ? '' : ' sem'}`;
      rot.title = `${codigo} · ${TreinoPlano.nome(codigo)} — clique para trocar`;
      const img = document.createElement('div');
      img.className = 'img-ex';
      if (url) img.style.backgroundImage = `url("${url}")`;
      const legenda = document.createElement('span');
      legenda.textContent = codigo;
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
      inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; if (f) enviarExercicios([[codigo, f]]); });
      rot.append(img, legenda, inp);
      grade.append(rot);
    }
  }

  async function enviarExercicios(pares) {
    const el = $('aviso-exercicios');
    let ok = 0;
    for (const [codigo, arquivo] of pares) {
      aviso(el, `Enviando ${codigo} (${ok + 1} de ${pares.length})…`);
      try {
        const url = await reduzirImagem(arquivo, 1000); // as fichas têm texto: 1000 px para ler em tela cheia
        await Conta.pedir('/imagem', { metodo: 'POST', dados: { id: TreinoPlano.chaveImagem(codigo), url } });
        Dados.guardarImagem(TreinoPlano.chaveImagem(codigo), url);
        ok++;
      } catch (e) {
        aviso(el, `${codigo}: ${e.message}`, true);
        return;
      }
    }
    desenharGradeExercicios();
    aviso(el, `${ok} imagem(ns) enviada(s).`);
  }

  $('entrada-exercicios').addEventListener('change', () => {
    const arquivos = [...$('entrada-exercicios').files];
    $('entrada-exercicios').value = '';
    const validos = new Set(TreinoPlano.codigos());
    const pares = [];
    const ignorados = [];
    for (const f of arquivos) {
      const m = f.name.toUpperCase().match(/EX\s*-?\s*(\d{1,2})/);
      const codigo = m ? `EX${m[1].padStart(2, '0')}` : null;
      if (codigo && validos.has(codigo)) pares.push([codigo, f]); else ignorados.push(f.name);
    }
    if (!pares.length) { aviso($('aviso-exercicios'), 'Nenhum arquivo tem um código (EX01 a EX40) no nome.', true); return; }
    enviarExercicios(pares).then(() => {
      if (ignorados.length) aviso($('aviso-exercicios'), `${pares.length} enviada(s). Sem código no nome, ignorei: ${ignorados.join(', ')}`, true);
    });
  });
  function atualizarInfoSync() {
    const m = Dados.meta();
    const quando = m.ultimaSync ? new Date(m.ultimaSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca';
    const pend = m.pendentes.length;
    const prox = new Date(Sincronizacao.proxima());
    const quandoProx = prox <= new Date() ? 'na próxima vez que abrir o app' : prox.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    $('info-sync').textContent = `O app sincroniza 3 vezes por dia (a cada 8 horas) para gastar pouco do servidor. Última: ${quando}. Próxima: ${quandoProx}.`
      + (pend ? ` ${pend} mudança(s) guardadas no aparelho esperando para subir.` : ' Tudo em dia.')
      + (ultimoStatusSync === 'erro' ? ' A última tentativa falhou.' : '');
  }
  $('btn-sync').addEventListener('click', () => Sincronizacao.agora());
  $('btn-sync-tudo').addEventListener('click', async () => {
    aviso($('aviso-sync'), 'Baixando tudo do servidor…');
    await Sincronizacao.tudoDeNovo();
    aviso($('aviso-sync'), ultimoStatusSync === 'erro' ? 'Não consegui. Confira a internet e tente de novo.' : 'Pronto: todos os dados e imagens foram baixados de novo.', ultimoStatusSync === 'erro');
    desenharPrevias();
  });
  $('btn-copiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('campo-link').value); aviso($('aviso-link'), 'Link copiado.'); }
    catch { $('campo-link').select(); aviso($('aviso-link'), 'Não consegui copiar. O link ficou selecionado: copie manualmente.', true); }
  });
  $('btn-compartilhar').addEventListener('click', () => navigator.share({ title: 'Plano', url: $('campo-link').value }).catch(() => {}));
  let confirmandoLink = false;
  $('btn-novo-link').addEventListener('click', async () => {
    if (!confirmandoLink) { confirmandoLink = true; aviso($('aviso-link'), 'Toque de novo para confirmar. Os outros aparelhos vão precisar do link novo.'); return; }
    confirmandoLink = false;
    try {
      $('campo-link').value = await Conta.gerarNovoLink();
      aviso($('aviso-link'), 'Link novo criado. O antigo parou de funcionar.');
    } catch (e) { aviso($('aviso-link'), e.message, true); }
  });
  $('btn-sair').addEventListener('click', () => {
    if (!confirm('Sair deste aparelho? Para entrar de novo você vai precisar do link de acesso.')) return;
    Conta.sair();
    Dados.limparTudo();
    history.replaceState(null, '', location.pathname);
    iniciarEntrada();
  });

  // Reduz a imagem no próprio PC antes de subir (1600 px, JPEG): sobe rápido e cabe no plano grátis
  function reduzirImagem(arquivo, maxLado = 1600) {
    return new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; // PNG com fundo transparente não fica preto no JPEG
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let q = 0.82, url = c.toDataURL('image/jpeg', q);
        while (url.length > 1_400_000 && q > 0.4) { q -= 0.12; url = c.toDataURL('image/jpeg', q); }
        ok(url);
      };
      img.onerror = () => falha(new Error('Não consegui abrir esse arquivo como imagem.'));
      img.src = URL.createObjectURL(arquivo);
    });
  }
  document.querySelectorAll('input[data-banner]').forEach((inp) => inp.addEventListener('change', async () => {
    const arquivo = inp.files[0];
    inp.value = '';
    if (!arquivo) return;
    const id = inp.dataset.banner;
    try {
      aviso($('aviso-imagem'), 'Enviando…');
      const url = await reduzirImagem(arquivo);
      await Conta.pedir('/imagem', { metodo: 'POST', dados: { id, url } });
      Dados.guardarImagem(id, url);
      desenharPrevias();
      aviso($('aviso-imagem'), 'Imagem trocada. Os outros aparelhos pegam na próxima sincronização.');
    } catch (e) { aviso($('aviso-imagem'), e.message, true); }
  }));
  document.querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.remover;
    try {
      await Conta.pedir('/imagem', { metodo: 'POST', dados: { id, url: '' } });
      Dados.guardarImagem(id, '');
      desenharPrevias();
      aviso($('aviso-imagem'), 'Imagem removida.');
    } catch (e) { aviso($('aviso-imagem'), e.message, true); }
  }));

  // ---------- Status da sincronização ----------
  Sincronizacao.configurar((status, msg) => {
    ultimoStatusSync = status;
    const el = $('status-sync');
    el.textContent = { sincronizando: '↻', ok: '', offline: 'offline', erro: '!', guardado: '•' }[status] ?? '';
    el.title = status === 'erro' ? msg : status === 'offline' ? 'Sem internet: salvo no aparelho' : status === 'guardado' ? 'Salvo no aparelho. Sobe na próxima sincronização.' : '';
    el.className = `status-sync ${status}`;
    if (!telas.config.hidden) atualizarInfoSync();
  });

  // Chegou novidade do outro aparelho: redesenha o que estiver aberto
  Dados.quandoMudar(() => {
    if (!telas.inicio.hidden) desenharInicio();
    else if (!telas.dia.hidden) desenharDia();
    else if (!telas.leitura.hidden && modoLeitura !== 'form') desenharLeitura();
    else if (!telas.filmes.hidden && modoFilmes !== 'form' && modoSeries !== 'form') desenharMidia();
    else if (!telas.jogos.hidden && modoJogos !== 'form') desenharJogos();
    else if (!telas.config.hidden) desenharPrevias();
  });

  // ---------- Entrada ----------
  async function iniciarEntrada() {
    mostrar('entrada');
    $('entrada-criar').hidden = true;
    $('entrada-link').hidden = false;
    try {
      if (!(await Conta.servidorTemConta())) { $('entrada-criar').hidden = false; $('entrada-link').hidden = true; }
    } catch (e) { aviso($('aviso-entrada'), e.message, true); }
  }
  $('btn-criar-conta').addEventListener('click', async () => {
    try { await Conta.criarConta(); comecar(); } catch (e) { aviso($('aviso-entrada'), e.message, true); }
  });

  // Mudou o dia com o app aberto? Atualiza os banners
  let diaVisto = Dados.hoje();
  setInterval(() => {
    if (Dados.hoje() !== diaVisto) { diaVisto = Dados.hoje(); if (!telas.inicio.hidden) desenharInicio(); if (!telas.dia.hidden) desenharDia(); }
  }, 60000);

  function comecar() {
    history.replaceState(null, '', location.pathname);
    desenharInicio();
    mostrar('inicio');
    Sincronizacao.iniciar();
  }

  Conta.lerLinkDoEndereco();
  if (Conta.logado()) comecar(); else iniciarEntrada();
})();
