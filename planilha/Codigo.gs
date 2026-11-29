// =====================================================
// PLANILHA DO PLANO DE DESENVOLVIMENTO (Apps Script)
// Recebe do servidor (Cloudflare) uma cópia de tudo e escreve
// uma aba para cada coisa. Roda toda segunda-feira e quando você
// aperta "Enviar para a planilha agora" no app.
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

    escreverTudo(dados.registros || [], dados.geradoEm);
    return resposta({ ok: true });
  } catch (erro) {
    return resposta({ ok: false, erro: String(erro) });
  }
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Ajudantes ----------
const STATUS = {
  item: { pendente: 'Pendente', desenvolvimento: 'Em desenvolvimento', concluido: 'Concluído' },
  livro: { iniciar: 'A iniciar', lendo: 'Em leitura', terminado: 'Terminado' },
  filme: { assistir: 'Quero assistir', assistido: 'Assistido' },
  serie: { assistir: 'Quero assistir', assistindo: 'Assistindo', assistido: 'Assistida' },
  jogo: { jogar: 'Quero jogar', jogando: 'Jogando', zerado: 'Zerado' },
};
const CATEGORIA = { projeto: 'Projeto', objetivo: 'Objetivo', ideia: 'Ideia' };
function data(iso) { // "2026-11-29" -> data de verdade na planilha
  if (!iso) return '';
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}
function dataHora(ms) { return ms ? new Date(ms) : ''; }
function pct(a, b) { return b ? Math.min(1, a / b) : 0; }

function escreverAba(nome, cabecalho, linhas, formatos) {
  const pl = SpreadsheetApp.getActiveSpreadsheet();
  const aba = pl.getSheetByName(nome) || pl.insertSheet(nome);
  aba.clear();
  aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho])
    .setFontWeight('bold').setBackground('#1f6f5c').setFontColor('#ffffff');
  if (linhas.length) aba.getRange(2, 1, linhas.length, cabecalho.length).setValues(linhas);
  aba.setFrozenRows(1);
  (formatos || []).forEach(function (f) {
    if (linhas.length) aba.getRange(2, f[0], linhas.length, 1).setNumberFormat(f[1]);
  });
  aba.autoResizeColumns(1, cabecalho.length);
  return linhas.length;
}

function escreverTudo(registros, geradoEm) {
  const por = {};
  registros.forEach(function (r) { (por[r.tipo] = por[r.tipo] || []).push(r); });
  const lista = function (t) { return (por[t] || []).sort(function (a, b) { return (b.atualizadoEm || 0) - (a.atualizadoEm || 0); }); };
  const contagem = {};

  contagem['Livros'] = escreverAba('Livros',
    ['Livro', 'Autor', 'Status', 'Total de páginas', 'Total de posições', 'Posição atual', 'Página atual', '% lido', 'Avaliação', 'Começou', 'Terminou'],
    lista('livro').map(function (l) {
      const status = l.status || (l.lido ? 'terminado' : 'lendo');
      const pag = l.totalPosicoes ? Math.round((l.posicao / l.totalPosicoes) * l.totalPaginas) : 0;
      return [l.titulo, l.autor, STATUS.livro[status] || status, l.totalPaginas || '', l.totalPosicoes || '', l.posicao || 0, pag,
        status === 'terminado' ? 1 : pct(l.posicao, l.totalPosicoes), l.avaliacao || '', data(l.inicio), data(l.fim)];
    }), [[8, '0%'], [10, 'dd/mm/yyyy'], [11, 'dd/mm/yyyy']]);

  const nomesLivros = {};
  lista('livro').forEach(function (l) { nomesLivros[l.id] = l.titulo; });
  contagem['Anotações'] = escreverAba('Anotações',
    ['Livro', 'Página', 'Data', 'Anotação'],
    lista('nota').map(function (n) { return [nomesLivros[n.livroId] || '(livro apagado)', n.pagina || '', dataHora(n.criadoEm), n.texto]; }),
    [[3, 'dd/mm/yyyy']]);

  contagem['Filmes'] = escreverAba('Filmes',
    ['Filme', 'Ano', 'Diretor', 'Gêneros', 'Status', 'Nota', 'Assistido em'],
    lista('filme').map(function (f) { return [f.titulo, f.ano || '', f.diretor, f.generos, STATUS.filme[f.status] || f.status, f.nota || '', data(f.assistidoEm)]; }),
    [[7, 'dd/mm/yyyy']]);

  contagem['Séries'] = escreverAba('Séries',
    ['Série', 'Ano', 'Criador', 'Gêneros', 'Status', 'Temporadas', 'Episódios', 'Onde estou', '% visto', 'Nota', 'Começou', 'Terminou'],
    lista('serie').map(function (x) {
      const temps = (x.temporadas || '').split(',').filter(String).map(function (t) { const p = t.split(':').map(Number); return { n: p[0], eps: p[1] }; });
      const total = temps.reduce(function (a, t) { return a + t.eps; }, 0);
      let vistos = 0;
      temps.forEach(function (t) { if (t.n < x.temporada) vistos += t.eps; else if (t.n === x.temporada) vistos += Math.min(x.episodio, t.eps); });
      if (x.status === 'assistido') vistos = total;
      return [x.titulo, x.ano || '', x.criador, x.generos, STATUS.serie[x.status] || x.status, temps.length, total,
        x.temporada ? 'T' + x.temporada + ' E' + x.episodio : '', pct(vistos, total), x.nota || '', data(x.inicio), data(x.fim)];
    }), [[9, '0%'], [11, 'dd/mm/yyyy'], [12, 'dd/mm/yyyy']]);

  contagem['Jogos'] = escreverAba('Jogos',
    ['Jogo', 'Ano', 'Desenvolvedora', 'Gêneros', 'Plataformas', 'Status', 'Horas', 'Nota', 'Começou', 'Zerou'],
    lista('jogo').map(function (j) { return [j.titulo, j.ano || '', j.desenvolvedora, j.generos, j.plataformas, STATUS.jogo[j.status] || j.status, j.horas || 0, j.nota || '', data(j.inicio), data(j.fim)]; }),
    [[9, 'dd/mm/yyyy'], [10, 'dd/mm/yyyy']]);

  // Treino: cada ✓ vira uma linha (id = treino-AAAA-MM-DD-EX13)
  contagem['Treinos feitos'] = escreverAba('Treinos feitos',
    ['Data', 'Exercício', 'Código'],
    lista('treino').filter(function (t) { return /^treino-\d{4}-\d{2}-\d{2}-/.test(t.id); })
      .map(function (t) { return [data(t.feitoEm || t.id.slice(7, 17)), t.texto, t.id.slice(18)]; })
      .sort(function (a, b) { return b[0] - a[0]; }), [[1, 'dd/mm/yyyy']]);

  // Estudo: conteúdos marcados (id = estudo-<matéria>-<conteúdo>)
  const MATERIAS = { ingles: 'Inglês', psicologia: 'Psicologia', economia: 'Economia', financas: 'Finanças', administracao: 'Administração empresarial',
    programacao: 'Programação e automação', dados: 'Análise de dados', ciber: 'Cibersegurança', comunicacao: 'Comunicação e liderança', estrategia: 'Estratégia' };
  contagem['Estudos feitos'] = escreverAba('Estudos feitos',
    ['Data', 'Matéria', 'Conteúdo'],
    lista('estudo').filter(function (t) { return /^estudo-/.test(t.id) && t.feitoEm; })
      .map(function (t) { const m = t.id.split('-')[1]; return [data(t.feitoEm), MATERIAS[m] || m, t.texto]; })
      .sort(function (a, b) { return b[0] - a[0]; }), [[1, 'dd/mm/yyyy']]);

  contagem['Projetos e ideias'] = escreverAba('Projetos e ideias',
    ['Título', 'Tipo', 'Status', 'Descrição', 'Atualizado'],
    lista('item').map(function (i) { return [i.titulo, CATEGORIA[i.categoria] || i.categoria, STATUS.item[i.status] || i.status, i.descricao, dataHora(i.atualizadoEm)]; }),
    [[5, 'dd/mm/yyyy hh:mm']]);

  // Resumo na primeira aba
  const linhas = [['Última cópia', geradoEm ? new Date(geradoEm) : new Date()]];
  Object.keys(contagem).forEach(function (k) { linhas.push([k, contagem[k]]); });
  escreverAba('Resumo', ['O quê', 'Quantidade'], linhas, []);
  const pl = SpreadsheetApp.getActiveSpreadsheet();
  const resumo = pl.getSheetByName('Resumo');
  resumo.getRange(2, 2).setNumberFormat('dd/mm/yyyy hh:mm');
  pl.setActiveSheet(resumo);
  pl.moveActiveSheet(1);
  // Tira a aba vazia que toda planilha nova tem
  ['Página1', 'Sheet1', 'Planilha1'].forEach(function (n) {
    const a = pl.getSheetByName(n);
    if (a && pl.getSheets().length > 1 && a.getLastRow() === 0) pl.deleteSheet(a);
  });
}
