// =====================================================
// PEÇA 4 — INTERFACE
// O que aparece na tela e o que acontece quando você toca.
// Nunca mexe direto no armazenamento: sempre pede ao Dados.
// =====================================================

(() => {
  const $ = (id) => document.getElementById(id);
  const telas = { entrada: $('tela-entrada'), inicio: $('tela-inicio'), dia: $('tela-dia'), item: $('tela-item'), config: $('tela-config') };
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
    const { feitos, total } = Dados.progresso(tipo);
    if (!total) return 'Toque para montar';
    if (feitos === total) return `Tudo feito hoje · ${total} de ${total}`;
    return `${feitos} de ${total} feitos`;
  }

  function desenharInicio() {
    pintarBanner($('banner-treino'), 'treino');
    pintarBanner($('banner-estudo'), 'estudo');
    $('progresso-treino').textContent = textoProgresso('treino');
    $('progresso-estudo').textContent = textoProgresso('estudo');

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
  function desenharDia() {
    const capa = $('capa-dia');
    const url = Dados.imagem(diaAtual);
    capa.hidden = !url;
    capa.style.backgroundImage = url ? `url("${url}")` : '';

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
  }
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
  function reduzirImagem(arquivo) {
    return new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, 1600 / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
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
