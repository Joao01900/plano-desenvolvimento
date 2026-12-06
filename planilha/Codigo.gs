// =====================================================
// PLANILHA DO PLANO DE DESENVOLVIMENTO (Apps Script)
// Uma aba por mês ("2026-11 · Novembro") com o que você fez naquele mês.
// O servidor (Cloudflare) manda tudo toda noite às 23:50 e quando você
// aperta "Enviar para a planilha agora" no app.
//
// O que é reescrito a cada envio:
//  - o mês atual (inteiro, com o quadro "Como está hoje" do lado);
//  - o mês anterior, só a lista (colunas A a D), para pegar o que o
//    celular sincronizou atrasado. O quadro do lado fica como estava
//    na última noite do mês;
//  - meses mais antigos só são criados se ainda não existirem.
//
// Segurança: o servidor manda uma senha longa junto. A planilha
// guarda a PRIMEIRA senha que recebe e recusa qualquer outra.
// =====================================================

function doPost(e) {
  try {
    const dados = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const guardada = props.getProperty('SEGREDO');
    if (!dados.segredo || String(dados.segredo).length < 30) return resposta({ ok: false, erro: 'Pedido sem senha.' });
    if (!guardada) props.setProperty('SEGREDO', dados.segredo);
    else if (guardada !== dados.segredo) return resposta({ ok: false, erro: 'Senha errada.' });

    if (dados.acao === 'foto') return resposta(salvarFoto(dados));

    const meses = escreverMeses(dados.registros || []);
    escreverAlimentacao(dados.registros || []);
    return resposta({ ok: true, meses: meses });
  } catch (erro) {
    return resposta({ ok: false, erro: String(erro) });
  }
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Ajudantes ----------
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// Formação de 90 aulas: módulo de cada aula (pelo número)
const MODULOS = [[8, 'Pensamento Computacional'], [16, 'Conceitos de Computação'], [36, 'Práticas de Programação'], [44, 'Sistemas Operacionais'],
  [54, 'Infraestrutura de TI'], [74, 'Ciência de Dados'], [84, 'Fundamentos da Administração'], [90, 'Projeto Integrador']];
const TOTAL_AULAS = 90;
function moduloDoEstudo(id) {
  const s = /^estudo-simulado-(\d+)/.exec(id);
  if (s) return 'Simulado da semana ' + s[1];
  const a = /^estudo-aula-(\d+)/.exec(id);
  if (!a) return 'Estudo';
  const n = Number(a[1]);
  for (let i = 0; i < MODULOS.length; i++) if (n <= MODULOS[i][0]) return MODULOS[i][1];
  return 'Estudo';
}
const CATEGORIA = { projeto: 'projeto', objetivo: 'objetivo', ideia: 'ideia' };
const CORES = { titulo: '#1f6f5c', cabecalho: '#e7f1ee', lado: '#fff7e6' };

function fuso() { return Session.getScriptTimeZone() || 'America/Sao_Paulo'; }
function diaDeMs(ms) { return ms ? Utilities.formatDate(new Date(ms), fuso(), 'yyyy-MM-dd') : ''; }
function hojeTxt() { return Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd'); }
function data(iso) { const p = String(iso).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function mesDe(iso) { return String(iso || '').slice(0, 7); }
function nomeAba(mes) { return mes + ' · ' + NOMES_MES[Number(mes.slice(5, 7)) - 1]; }
function mesAnterior(mes) {
  const a = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7));
  return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0');
}
function estrelas(n) { return n ? ' ★ ' + String(n).replace('.', ',') : ''; }
function pct(a, b) { return b ? Math.min(1, a / b) : 0; }

// ---------- O que aconteceu, com data ----------
// Cada evento: { dia: 'AAAA-MM-DD', area, oque, detalhe, conta }
function montarEventos(registros) {
  const ev = [];
  const porId = {};
  registros.forEach(function (r) { porId[r.id] = r; });
  const add = function (dia, area, oque, detalhe, conta) { if (dia) ev.push({ dia: dia, area: area, oque: oque, detalhe: detalhe || '', conta: conta || '' }); };

  // Treino: um dia por linha, com os exercícios marcados
  const treinoPorDia = {};
  registros.filter(function (r) { return r.tipo === 'treino' && r.feitoEm; }).forEach(function (t) {
    (treinoPorDia[t.feitoEm] = treinoPorDia[t.feitoEm] || []).push(t.texto);
  });
  Object.keys(treinoPorDia).forEach(function (dia) {
    const lista = treinoPorDia[dia];
    add(dia, 'Treino', lista.length + (lista.length === 1 ? ' exercício' : ' exercícios'), lista.join(', '), 'treino');
  });

  registros.forEach(function (r) {
    if (r.tipo === 'estudo' && r.feitoEm && /^estudo-(aula|simulado)-/.test(r.id)) {
      add(r.feitoEm, 'Estudo', moduloDoEstudo(r.id), r.texto, /^estudo-aula-/.test(r.id) ? 'estudo' : 'simulado');
    } else if (r.tipo === 'livro') {
      const nome = r.titulo + (r.autor ? ' (' + r.autor + ')' : '');
      if (r.inicio) add(r.inicio, 'Leitura', 'Começou a ler', nome);
      if (r.fim && r.status === 'terminado') add(r.fim, 'Leitura', 'Terminou', nome + estrelas(r.avaliacao), 'livro');
    } else if (r.tipo === 'nota') {
      const l = porId[r.livroId];
      add(diaDeMs(r.criadoEm), 'Leitura', 'Anotação' + (l ? ' — ' + l.titulo : '') + (r.pagina ? ' (pág. ' + r.pagina + ')' : ''), r.texto, 'nota');
    } else if (r.tipo === 'filme') {
      if (r.status === 'assistido' && r.assistidoEm) add(r.assistidoEm, 'Filmes', 'Assistiu', r.titulo + (r.ano ? ' (' + r.ano + ')' : '') + estrelas(r.nota), 'filme');
    } else if (r.tipo === 'serie') {
      if (r.inicio) add(r.inicio, 'Séries', 'Começou a ver', r.titulo);
      if (r.fim && r.status === 'assistido') add(r.fim, 'Séries', 'Terminou', r.titulo + estrelas(r.nota), 'serie');
    } else if (r.tipo === 'jogo') {
      if (r.inicio) add(r.inicio, 'Jogos', 'Começou a jogar', r.titulo);
      if (r.fim && r.status === 'zerado') add(r.fim, 'Jogos', 'Zerou', r.titulo + (r.horas ? ' · ' + r.horas + ' h' : '') + estrelas(r.nota), 'jogo');
    } else if (r.tipo === 'alimentacao' && r.feitoEm) {
      add(r.feitoEm, 'Alimentação', 'Todas as refeições registradas', '', 'alimentacao');
    } else if (r.tipo === 'leitura' && r.feitoEm) {
      ev.push({ dia: r.feitoEm, area: '', oque: '', detalhe: '', conta: 'leitura', oculto: true });
    } else if (r.tipo === 'item') {
      add(diaDeMs(r.criadoEm), 'Projetos', 'Novo ' + (CATEGORIA[r.categoria] || 'item'), r.titulo);
      if (r.status === 'concluido') add(diaDeMs(r.atualizadoEm), 'Projetos', 'Concluiu', r.titulo, 'projeto');
    }
  });
  return ev;
}

// ---------- Como está hoje (só no mês atual) ----------
function sequencia(registros, tipo) {
  const dias = {};
  registros.forEach(function (r) { if (r.tipo === tipo && r.feitoEm) dias[r.feitoEm] = true; });
  const d = data(hojeTxt());
  if (!dias[hojeTxt()]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dias[Utilities.formatDate(d, fuso(), 'yyyy-MM-dd')]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function situacaoAtual(registros) {
  const linhas = [];
  const de = function (tipo) { return registros.filter(function (r) { return r.tipo === tipo; }); };
  de('livro').filter(function (l) { return (l.status || 'lendo') === 'lendo'; }).forEach(function (l) {
    const pag = l.totalPosicoes ? Math.round((l.posicao / l.totalPosicoes) * l.totalPaginas) : 0;
    linhas.push(['Lendo', l.titulo, 'pág. ' + pag + ' de ' + (l.totalPaginas || '?') + ' (' + Math.round(pct(l.posicao, l.totalPosicoes) * 100) + '%)']);
  });
  de('serie').filter(function (s) { return s.status === 'assistindo'; }).forEach(function (s) {
    const temps = String(s.temporadas || '').split(',').filter(String).map(function (t) { const p = t.split(':').map(Number); return { n: p[0], eps: p[1] }; });
    const total = temps.reduce(function (a, t) { return a + t.eps; }, 0);
    let vistos = 0;
    temps.forEach(function (t) { if (t.n < s.temporada) vistos += t.eps; else if (t.n === s.temporada) vistos += Math.min(s.episodio, t.eps); });
    linhas.push(['Assistindo', s.titulo, 'T' + (s.temporada || 1) + 'E' + (s.episodio || 0) + ' (' + Math.round(pct(vistos, total) * 100) + '%)']);
  });
  de('jogo').filter(function (j) { return j.status === 'jogando'; }).forEach(function (j) {
    linhas.push(['Jogando', j.titulo, j.horas ? j.horas + ' h' : '']);
  });
  de('item').filter(function (i) { return i.status === 'desenvolvimento'; }).forEach(function (i) {
    linhas.push(['Em desenvolvimento', i.titulo, CATEGORIA[i.categoria] || '']);
  });
  const estudados = de('estudo').filter(function (e) { return e.feitoEm && /^estudo-aula-/.test(e.id); }).length;
  linhas.push(['🔥 Treino', sequencia(registros, 'treino') + ' dia(s) seguidos', '']);
  linhas.push(['🔥 Estudo', sequencia(registros, 'estudo') + ' dia(s) seguidos', '']);
  linhas.push(['🔥 Alimentação', sequencia(registros, 'alimentacao') + ' dia(s) seguidos', '']);
  linhas.push(['🔥 Leitura', sequencia(registros, 'leitura') + ' dia(s) seguidos', '']);
  linhas.push(['Formação (90 aulas)', estudados + ' de ' + TOTAL_AULAS + ' aulas', Math.round(pct(estudados, TOTAL_AULAS) * 100) + '%']);
  return linhas;
}

// ---------- Escreve as abas ----------
function escreverMeses(registros) {
  const pl = SpreadsheetApp.getActiveSpreadsheet();
  const eventos = montarEventos(registros);
  const porMes = {};
  eventos.forEach(function (e) { (porMes[mesDe(e.dia)] = porMes[mesDe(e.dia)] || []).push(e); });
  const atual = mesDe(hojeTxt());
  const anterior = mesAnterior(atual);
  porMes[atual] = porMes[atual] || [];

  const escritos = [];
  Object.keys(porMes).sort().forEach(function (mes) {
    const aba = pl.getSheetByName(nomeAba(mes));
    if (mes === atual) {
      const a = aba || pl.insertSheet(nomeAba(mes));
      a.clear();
      escreverLista(a, mes, porMes[mes]);
      escreverSituacao(a, situacaoAtual(registros));
      escritos.push(mes);
    } else if (mes === anterior || !aba) {
      const a = aba || pl.insertSheet(nomeAba(mes));
      if (aba) a.getRange(1, 1, Math.max(a.getMaxRows(), 1), 4).clear(); // só a lista; o quadro do lado fica
      escreverLista(a, mes, porMes[mes]);
      escritos.push(mes);
    }
  });

  // Mês mais recente primeiro; tira a aba vazia que toda planilha nova tem
  const mesesAbas = pl.getSheets().map(function (s) { return s.getName(); }).filter(function (n) { return /^\d{4}-\d{2} · /.test(n); }).sort().reverse();
  mesesAbas.forEach(function (n, i) { pl.setActiveSheet(pl.getSheetByName(n)); pl.moveActiveSheet(i + 1); });
  ['Página1', 'Sheet1', 'Planilha1'].forEach(function (n) {
    const a = pl.getSheetByName(n);
    if (a && pl.getSheets().length > 1 && a.getLastRow() === 0) pl.deleteSheet(a);
  });
  if (mesesAbas.length) pl.setActiveSheet(pl.getSheetByName(mesesAbas[0]));
  return escritos;
}

function escreverLista(aba, mes, eventos) {
  eventos.sort(function (a, b) { return a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0; });
  const conta = function (c) { return eventos.filter(function (e) { return e.conta === c; }).length; };
  const resumo = [
    ['Dias de treino', conta('treino')],
    ['Aulas concluídas', conta('estudo')],
    ['Simulados feitos', conta('simulado')],
    ['Livros terminados', conta('livro')],
    ['Anotações de leitura', conta('nota')],
    ['Filmes assistidos', conta('filme')],
    ['Séries terminadas', conta('serie')],
    ['Jogos zerados', conta('jogo')],
    ['Projetos concluídos', conta('projeto')],
    ['Dias com alimentação toda registrada', conta('alimentacao')],
    ['Dias de leitura', conta('leitura')],
  ];
  aba.getRange(1, 1, 1, 4).setValues([[NOMES_MES[Number(mes.slice(5, 7)) - 1] + ' de ' + mes.slice(0, 4), '', '', '']])
    .setFontWeight('bold').setFontColor(CORES.titulo);
  aba.getRange(3, 1, resumo.length, 2).setValues(resumo);
  const inicio = 3 + resumo.length + 1;
  aba.getRange(inicio, 1, 1, 4).setValues([['Data', 'Área', 'O quê', 'Detalhe']]).setFontWeight('bold').setBackground(CORES.cabecalho);
  const visiveis = eventos.filter(function (e) { return !e.oculto; });
  if (visiveis.length) {
    aba.getRange(inicio + 1, 1, visiveis.length, 4)
      .setValues(visiveis.map(function (e) { return [data(e.dia), e.area, e.oque, e.detalhe]; }));
    aba.getRange(inicio + 1, 1, visiveis.length, 1).setNumberFormat('dd/mm/yyyy');
  } else {
    aba.getRange(inicio + 1, 1, 1, 4).setValues([['', 'Nada registrado ainda neste mês.', '', '']]);
  }
  aba.setFrozenRows(0);
  aba.autoResizeColumns(1, 4);
}

function escreverSituacao(aba, linhas) {
  const quando = Utilities.formatDate(new Date(), fuso(), "dd/MM 'às' HH:mm");
  aba.getRange(1, 6, 1, 3).setValues([['Como está hoje (' + quando + ')', '', '']]).setFontWeight('bold').setFontColor(CORES.titulo);
  if (linhas.length) aba.getRange(3, 6, linhas.length, 3).setValues(linhas).setBackground(CORES.lado);
  aba.autoResizeColumns(6, 3);
}

// ---------- Fotos da alimentação: pasta no Drive, uma subpasta por mês ----------
function pastaFotos(mes) {
  const props = PropertiesService.getScriptProperties();
  let raiz = null;
  const idRaiz = props.getProperty('PASTA_FOTOS');
  if (idRaiz) { try { raiz = DriveApp.getFolderById(idRaiz); } catch (e) { raiz = null; } }
  if (!raiz) {
    raiz = DriveApp.createFolder('Plano — Fotos da alimentação');
    props.setProperty('PASTA_FOTOS', raiz.getId());
  }
  const sub = raiz.getFoldersByName(mes);
  return sub.hasNext() ? sub.next() : raiz.createFolder(mes);
}
function salvarFoto(d) {
  if (!d.dados || !/^\d{4}-\d{2}$/.test(d.pasta || '')) return { ok: false, erro: 'Foto sem dados.' };
  const blob = Utilities.newBlob(Utilities.base64Decode(d.dados), 'image/jpeg', String(d.nome || 'foto.jpg').slice(0, 150));
  const arquivo = pastaFotos(d.pasta).createFile(blob);
  return { ok: true, url: arquivo.getUrl() };
}

// ---------- Aba "Alimentação": tudo o que comeu (ou não), com peso e foto ----------
const NOMES_REFEICAO = { cafe: 'Café da manhã', 'lanche-manha': 'Lanche da manhã', almoco: 'Almoço', 'lanche-tarde': 'Lanche da tarde', jantar: 'Jantar', ceia: 'Ceia' };
const ORDEM_REFEICAO = ['cafe', 'lanche-manha', 'almoco', 'lanche-tarde', 'jantar', 'ceia'];
const SITUACAO = { comeu: 'Comeu', substituiu: 'Substituiu', nao: 'Não comeu' };
function escreverAlimentacao(registros) {
  const comidas = registros.filter(function (r) { return r.tipo === 'comida' && r.dia; });
  const ordem = function (c) { const i = ORDEM_REFEICAO.indexOf(c.refeicao); return i < 0 ? 99 : i; };
  comidas.sort(function (a, b) { return a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : ordem(a) - ordem(b) || (a.criadoEm || 0) - (b.criadoEm || 0); });
  const planejadoNome = function (c) { return c.planejadoNome || (c.planejado ? String(c.planejado).split('--').pop().replace(/-/g, ' ') : ''); };
  const linhas = comidas.map(function (c) {
    return [data(c.dia), NOMES_REFEICAO[c.refeicao] || c.refeicao, planejadoNome(c), c.situacao === 'nao' ? '' : c.nome,
      c.peso || '', SITUACAO[c.situacao] || c.situacao, c.foto || (c.situacao === 'nao' ? '' : 'sem foto')];
  });
  const pl = SpreadsheetApp.getActiveSpreadsheet();
  const aba = pl.getSheetByName('Alimentação') || pl.insertSheet('Alimentação');
  aba.clear();
  aba.getRange(1, 1, 1, 7).setValues([['Data', 'Refeição', 'Era para comer', 'O que comeu', 'Peso (g)', 'Situação', 'Foto']])
    .setFontWeight('bold').setBackground(CORES.cabecalho);
  if (linhas.length) {
    aba.getRange(2, 1, linhas.length, 7).setValues(linhas);
    aba.getRange(2, 1, linhas.length, 1).setNumberFormat('dd/mm/yyyy');
  }
  aba.setFrozenRows(1);
  aba.autoResizeColumns(1, 7);
}

// Rodar uma vez no editor quando o Google pedir permissão de novo:
// cria (ou acha) a pasta das fotos do mês e, com isso, o Google pede o acesso de criar no Drive.
function autorizarDrive() {
  const p = pastaFotos(Utilities.formatDate(new Date(), fuso(), 'yyyy-MM'));
  Logger.log('Pasta pronta: ' + p.getName());
}
