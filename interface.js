// =====================================================
// PEÇA 4 — INTERFACE
// O que aparece na tela e o que acontece quando você toca.
// Nunca mexe direto no armazenamento: sempre pede ao Dados.
// =====================================================

(() => {
  const $ = (id) => document.getElementById(id);
  const telas = { entrada: $('tela-entrada'), inicio: $('tela-inicio'), dia: $('tela-dia'), leitura: $('tela-leitura'), item: $('tela-item'), config: $('tela-config') };
  const NOMES_STATUS = { pendente: 'Pendentes', desenvolvimento: 'Em desenvolvimento', concluido: 'Concluídos' };
  const NOMES_CATEGORIA = { projeto: 'Projeto', objetivo: 'Objetivo', ideia: 'Ideia' };
  const DIA = {
    treino: { titulo: 'Treino do dia', vazio: 'Nenhum exercício ainda. Adicione o primeiro aqui embaixo.', placeholder: 'Ex.: Supino 4x10' },
    estudo: { titulo: 'Estudo do dia', vazio: 'Nada para estudar ainda. Adicione aqui embaixo.', placeholder: 'Ex.: 1 aula de Python' },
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
  function pintarBanner(el, id) {
    const url = Dados.imagem(id);
    el.style.backgroundImage = url ? `linear-gradient(to top, rgba(0,0,0,.55), rgba(0,0,0,.05) 60%), url("${url}")` : '';
    el.classList.toggle('com-imagem', Boolean(url));
  }
  function textoProgresso(tipo) {
    if (tipo === 'estudo') {
      const hoje = EstudoPlano.doDia();
      const nomes = hoje.materias.map((m) => m.nome.split(' ')[0]);
      const geral = Dados.progressoMaterias(EstudoPlano.todas());
      return `${hoje.dia} · ${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)} — ${geral.feitos} de ${geral.total} conteúdos`;
    }
    const { feitos, total } = Dados.progresso(tipo);
    const antes = tipo === 'treino' ? `${TreinoPlano.doDia().dia} · ${TreinoPlano.doDia().nome} — ` : '';
    if (!total) return 'Toque para montar';
    if (feitos === total) return `${antes}Tudo feito hoje ✓`;
    return `${antes}${feitos} de ${total} feitos`;
  }

  function desenharSequencias() {
    for (const tipo of ['treino', 'estudo']) {
      const { dias, fezHoje } = Dados.sequencia(tipo);
      const el = $(`seq-${tipo}`);
      el.querySelector('.seq-num').textContent = dias;
      el.classList.toggle('ativa', fezHoje);
      el.classList.toggle('zerada', dias === 0);
      const nome = tipo === 'treino' ? 'treino' : 'estudo';
      el.title = dias === 0 ? `Marque 1 item de ${nome} hoje para começar a sequência`
        : fezHoje ? `${dias} dia(s) seguidos de ${nome}. Hoje já contou.`
        : `${dias} dia(s) seguidos de ${nome}. Marque 1 item hoje para não perder.`;
    }
  }

  function desenharInicio() {
    desenharSequencias();
    pintarBanner($('banner-treino'), 'treino');
    pintarBanner($('banner-estudo'), 'estudo');
    $('progresso-treino').textContent = textoProgresso('treino');
    $('progresso-estudo').textContent = textoProgresso('estudo');
    const livro = Dados.livros().find((l) => !l.lido);
    $('progresso-leitura').textContent = livro
      ? `${livro.titulo} — pág. ${livro.pagina}${livro.total ? ` de ${livro.total}` : ''}`
      : 'Toque para colocar o livro que você está lendo';

    for (const s of Object.keys(NOMES_STATUS)) {
      const n = Dados.itensDoStatus(s).length;
      $(`conta-${s}`).textContent = n || '';
    }
    document.querySelectorAll('.aba').forEach((a) => a.classList.toggle('ativa', a.dataset.status === abaAtual));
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

  document.querySelectorAll('.aba').forEach((a) => a.addEventListener('click', () => { abaAtual = a.dataset.status; desenharInicio(); }));
  $('banner-treino').addEventListener('click', () => abrirDia('treino'));
  $('banner-estudo').addEventListener('click', () => abrirDia('estudo'));
  $('btn-config').addEventListener('click', abrirConfig);
  $('banner-leitura').addEventListener('click', () => { livroAberto = null; desenharLeitura(); abrir('leitura'); });

  // ---------- Leitura: livro, página atual e anotações ----------
  let livroAberto = null;   // id do livro na tela (null = o que você está lendo)
  let editandoLivro = null; // id do livro sendo editado no formulário
  let timerPagina = null;
  const livroNaTela = () => Dados.obter(livroAberto) || Dados.livros()[0] || null;

  function desenharLeitura() {
    const lista = Dados.livros();
    const livro = livroNaTela();
    $('sem-livro').hidden = lista.length > 0 || !$('form-livro').hidden;
    $('painel-livro').hidden = !livro;
    if (!livro) return;
    livroAberto = livro.id;

    // Chips para trocar de livro (só aparecem se houver mais de um)
    const chips = $('chips-livros');
    chips.innerHTML = '';
    chips.hidden = lista.length < 2;
    for (const l of lista) {
      const c = document.createElement('button');
      c.className = `chip${l.id === livro.id ? ' ativo' : ''}${l.lido ? ' lido' : ''}`;
      c.textContent = (l.lido ? '✓ ' : '') + l.titulo;
      c.addEventListener('click', () => { livroAberto = l.id; desenharLeitura(); });
      chips.append(c);
    }

    $('livro-nome').textContent = livro.titulo;
    $('livro-info').textContent = [livro.autor, livro.lido ? 'Lido ✓' : 'Lendo'].filter(Boolean).join(' · ');
    if (document.activeElement !== $('livro-pagina')) $('livro-pagina').value = livro.pagina;
    $('livro-de').textContent = livro.total ? `de ${livro.total} (${Math.min(100, Math.round((livro.pagina / livro.total) * 100))}%)` : '';
    $('barra-livro').parentElement.hidden = !livro.total;
    $('barra-livro').style.width = livro.total ? `${Math.min(100, (livro.pagina / livro.total) * 100)}%` : '0';
    $('btn-livro-lido').textContent = livro.lido ? 'Voltar a ler' : 'Terminei o livro';
    if (document.activeElement !== $('nota-pagina') && !$('nota-texto').value) $('nota-pagina').value = livro.pagina || '';

    const ul = $('lista-notas');
    ul.innerHTML = '';
    const notas = Dados.notasDoLivro(livro.id);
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
        Dados.apagar(n.id); desenharLeitura();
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

  function mudarPagina(valor) {
    const livro = livroNaTela();
    if (!livro) return;
    let p = Math.max(0, Math.floor(Number(valor) || 0));
    if (livro.total) p = Math.min(p, livro.total);
    if (p === livro.pagina) return;
    Dados.salvar({ ...livro, pagina: p });
    desenharLeitura();
  }
  $('btn-pag-menos').addEventListener('click', () => { const l = livroNaTela(); if (l) mudarPagina(l.pagina - 1); });
  $('btn-pag-mais').addEventListener('click', () => { const l = livroNaTela(); if (l) mudarPagina(l.pagina + 1); });
  $('livro-pagina').addEventListener('input', () => { clearTimeout(timerPagina); timerPagina = setTimeout(() => mudarPagina($('livro-pagina').value), 600); });
  $('livro-pagina').addEventListener('change', () => { clearTimeout(timerPagina); mudarPagina($('livro-pagina').value); });

  function abrirFormLivro(livro) {
    editandoLivro = livro ? livro.id : null;
    $('titulo-form-livro').textContent = livro ? 'Editar livro' : 'Novo livro';
    $('livro-titulo').value = livro ? livro.titulo : '';
    $('livro-autor').value = livro ? livro.autor : '';
    $('livro-total').value = livro && livro.total ? livro.total : '';
    $('form-livro').hidden = false;
    $('painel-livro').hidden = true;
    $('sem-livro').hidden = true;
    $('livro-titulo').focus();
  }
  function fecharFormLivro() { $('form-livro').hidden = true; editandoLivro = null; desenharLeitura(); }
  $('btn-novo-livro').addEventListener('click', () => abrirFormLivro(null));
  $('btn-editar-livro').addEventListener('click', () => abrirFormLivro(livroNaTela()));
  $('btn-cancelar-livro').addEventListener('click', fecharFormLivro);
  $('form-livro').addEventListener('submit', (e) => {
    e.preventDefault();
    const dados = { titulo: $('livro-titulo').value.trim(), autor: $('livro-autor').value.trim(), total: Math.max(0, Math.floor(Number($('livro-total').value) || 0)) };
    if (!dados.titulo) return;
    const atual = editandoLivro && Dados.obter(editandoLivro);
    livroAberto = atual ? Dados.salvar({ ...atual, ...dados }).id : Dados.novoLivro(dados).id;
    fecharFormLivro();
  });
  $('btn-livro-lido').addEventListener('click', () => { const l = livroNaTela(); if (l) { Dados.salvar({ ...l, lido: !l.lido, pagina: !l.lido && l.total ? l.total : l.pagina }); desenharLeitura(); } });
  let confirmandoLivro = false;
  $('btn-apagar-livro').addEventListener('click', () => {
    const l = livroNaTela();
    if (!l) return;
    if (!confirmandoLivro) { confirmandoLivro = true; $('btn-apagar-livro').textContent = 'Toque de novo para apagar (some com as anotações)'; setTimeout(() => { confirmandoLivro = false; $('btn-apagar-livro').textContent = 'Apagar livro'; }, 4000); return; }
    confirmandoLivro = false;
    $('btn-apagar-livro').textContent = 'Apagar livro';
    Dados.apagarLivro(l.id);
    livroAberto = null;
    desenharLeitura();
  });
  $('form-nota').addEventListener('submit', (e) => {
    e.preventDefault();
    const l = livroNaTela();
    const txt = $('nota-texto').value.trim();
    if (!l || !txt) return;
    Dados.novaNota(l.id, txt, Math.max(0, Math.floor(Number($('nota-pagina').value) || 0)));
    $('nota-texto').value = '';
    desenharLeitura();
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

  // Treino: vem pronto do TreinoPlano. Cartão = imagem + código + nome + ✓
  function desenharTreino() {
    const t = TreinoPlano.doDia();
    $('nome-treino').textContent = `${t.dia} · ${t.nome}`;
    $('info-treino').textContent = t.info;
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
      const url = Dados.imagem(`ex-${ex.codigoImagem}`);
      if (url) img.style.backgroundImage = `url("${url}")`;
      else img.textContent = ex.codigoImagem;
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

    const ehTreino = diaAtual === 'treino';
    const ehEstudo = diaAtual === 'estudo';
    $('cabecalho-treino').hidden = !ehTreino;
    $('cabecalho-estudo').hidden = !ehEstudo;
    $('materias-estudo').hidden = !ehEstudo;
    $('criterio-estudo').hidden = !ehEstudo;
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
    aviso($('aviso-exercicios'), '');
    desenharPrevias();
    atualizarInfoSync();
    abrir('config');
  }
  function desenharPrevias() {
    for (const id of ['treino', 'estudo']) {
      const url = Dados.imagem(id);
      const el = $(`previa-${id}`);
      el.style.backgroundImage = url ? `url("${url}")` : '';
      el.textContent = url ? '' : 'Sem imagem';
    }
    desenharGradeExercicios();
  }

  // Grade com todos os códigos: mostra quais já têm imagem
  function desenharGradeExercicios() {
    const grade = $('grade-exercicios');
    grade.innerHTML = '';
    for (const codigo of TreinoPlano.codigos()) {
      const url = Dados.imagem(`ex-${codigo}`);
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
        const url = await reduzirImagem(arquivo, 480);
        await Conta.pedir('/imagem', { metodo: 'POST', dados: { id: `ex-${codigo}`, url } });
        Dados.guardarImagem(`ex-${codigo}`, url);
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
    if (!pares.length) { aviso($('aviso-exercicios'), 'Nenhum arquivo tem um código (EX01 a EX27) no nome.', true); return; }
    enviarExercicios(pares).then(() => {
      if (ignorados.length) aviso($('aviso-exercicios'), `${pares.length} enviada(s). Sem código no nome, ignorei: ${ignorados.join(', ')}`, true);
    });
  });
  function atualizarInfoSync() {
    const m = Dados.meta();
    const quando = m.ultimaSync ? new Date(m.ultimaSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca';
    const pend = m.pendentes.length;
    $('info-sync').textContent = `Última sincronização: ${quando}.` + (pend ? ` ${pend} mudança(s) esperando para subir.` : ' Tudo em dia.') + (ultimoStatusSync === 'erro' ? ' A última tentativa falhou.' : '');
  }
  $('btn-sync').addEventListener('click', () => Sincronizacao.agora());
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
    el.textContent = { sincronizando: '↻', ok: '', offline: 'offline', erro: '!' }[status] ?? '';
    el.title = status === 'erro' ? msg : status === 'offline' ? 'Sem internet: salvo no aparelho' : '';
    el.className = `status-sync ${status}`;
    if (!telas.config.hidden) atualizarInfoSync();
  });

  // Chegou novidade do outro aparelho: redesenha o que estiver aberto
  Dados.quandoMudar(() => {
    if (!telas.inicio.hidden) desenharInicio();
    else if (!telas.dia.hidden) desenharDia();
    else if (!telas.leitura.hidden && $('form-livro').hidden) desenharLeitura();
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
