// =====================================================
// SERVIDOR DO PLANO DE DESENVOLVIMENTO — Cloudflare Worker
// - Uma conta só (a do João), com login por link (token)
// - "Conectar outro aparelho" = abrir o mesmo link em outro aparelho
// - Sincroniza: itens (projetos/objetivos/ideias), treino, estudo e as
//   imagens dos banners
// Banco: D1 ligado como "DB". Tabelas criadas sozinhas.
// =====================================================

const ORIGENS = ['https://joao01900.github.io'];
const TIPOS = ['item', 'treino', 'estudo', 'livro', 'nota', 'filme', 'serie', 'jogo', 'leitura', 'comida', 'alimentacao'];
const IMAGENS = ['treino', 'estudo', 'alimentacao', 'leitura', 'filmes', 'jogos'];            // banners
const IMAGEM_EXERCICIO = /^((ex|tb)-EX|al-AL)\d{2}$/; // imagens dos exercícios (tb-EX13 = Treinamento Barou; ex- = plano antigo) e das receitas do plano (al-AL06)
const IMAGEM_PRATO = /^al-[a-z0-9]+(-[a-z0-9]+){0,15}$/; // fichas dos pratos, pelo nome (al-arroz-feijao-frango-cenoura)
const IMAGEM_CAPA = /^capa-[A-Za-z0-9]{4,40}$/;     // capas dos livros (capa-<id do livro>)
const LIMITE_LOTE = 300;               // registros recebidos por pedido (o app manda em lotes de 250)
const LIMITE_PAGINA = 1000;            // registros devolvidos por página
const LIMITE_IMAGEM = 1_500_000;       // ~1,5 MB por imagem (já reduzida no app)

// ---------- Utilidades ----------
function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const novoToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
async function hash(texto) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))));
}
const texto = (v, max) => String(v ?? '').slice(0, max);

// ---------- Banco ----------
let bancoPronto = false;
async function prepararBanco(db) {
  if (bancoPronto) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS registros (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, dados TEXT NOT NULL, atualizado INTEGER NOT NULL, versao INTEGER NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_registros_versao ON registros(versao)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS imagens (id TEXT PRIMARY KEY, url TEXT NOT NULL, atualizado INTEGER NOT NULL, versao INTEGER NOT NULL)`),
  ]);
  bancoPronto = true;
}

const lerConfig = async (db, chave) => (await db.prepare(`SELECT valor FROM config WHERE chave = ?`).bind(chave).first())?.valor ?? null;

async function autorizado(request, db) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (token.length < 20) return false;
  const guardado = await lerConfig(db, 'token_hash');
  return Boolean(guardado) && guardado === (await hash(token));
}

async function trocarToken(db) {
  const token = novoToken();
  await db.prepare(`INSERT INTO config (chave, valor) VALUES ('token_hash', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`)
    .bind(await hash(token)).run();
  return token;
}

// ---------- Limpa o que vem do app (o servidor não confia cegamente) ----------
function limpar(r) {
  if (!r || typeof r.id !== 'string' || r.id.length > 64 || !TIPOS.includes(r.tipo) || !Number.isFinite(r.atualizadoEm)) return null;
  const base = { id: r.id, tipo: r.tipo, atualizadoEm: Number(r.atualizadoEm), criadoEm: Number(r.criadoEm) || Date.now(), apagado: Boolean(r.apagado) };
  if (r.tipo === 'item') {
    return {
      ...base,
      titulo: texto(r.titulo, 200),
      descricao: texto(r.descricao, 20000),
      categoria: ['projeto', 'objetivo', 'ideia'].includes(r.categoria) ? r.categoria : 'projeto',
      status: ['pendente', 'desenvolvimento', 'concluido'].includes(r.status) ? r.status : 'pendente',
    };
  }
  // Leitura: o livro (com a página em que você está) e as anotações tiradas dele
  const inteiro = (v) => Math.max(0, Math.min(100000, Math.floor(Number(v) || 0)));
  if (r.tipo === 'livro') {
    const data = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
    const status = ['iniciar', 'lendo', 'terminado'].includes(r.status) ? r.status : (r.lido ? 'terminado' : 'lendo');
    return {
      ...base, titulo: texto(r.titulo, 200), autor: texto(r.autor, 200), status,
      formato: r.formato === 'fisico' ? 'fisico' : 'kindle', // físico: posição = página
      totalPaginas: inteiro(r.totalPaginas), totalPosicoes: inteiro(r.totalPosicoes), posicao: inteiro(r.posicao),
      avaliacao: Math.max(0, Math.min(5, Math.round((Number(r.avaliacao) || 0) * 10) / 10)),
      inicio: data(r.inicio), fim: data(r.fim),
    };
  }
  if (r.tipo === 'filme') {
    return {
      ...base, titulo: texto(r.titulo, 200), diretor: texto(r.diretor, 200), generos: texto(r.generos, 200),
      ano: inteiro(r.ano), status: r.status === 'assistido' ? 'assistido' : 'assistir',
      nota: Math.max(0, Math.min(5, Math.round((Number(r.nota) || 0) * 10) / 10)),
      assistidoEm: /^\d{4}-\d{2}-\d{2}$/.test(r.assistidoEm || '') ? r.assistidoEm : null,
    };
  }
  if (r.tipo === 'serie') {
    // temporadas = "1:10,2:8,3:12" (número da temporada : episódios nela)
    const temporadas = /^(\d{1,3}:\d{1,4})(,\d{1,3}:\d{1,4}){0,59}$/.test(r.temporadas || '') ? r.temporadas : '';
    const data = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
    return {
      ...base, titulo: texto(r.titulo, 200), criador: texto(r.criador, 200), generos: texto(r.generos, 200),
      ano: inteiro(r.ano), status: ['assistir', 'assistindo', 'assistido'].includes(r.status) ? r.status : 'assistir',
      nota: Math.max(0, Math.min(5, Math.round((Number(r.nota) || 0) * 10) / 10)),
      temporadas, temporada: inteiro(r.temporada), episodio: inteiro(r.episodio), inicio: data(r.inicio), fim: data(r.fim),
    };
  }
  if (r.tipo === 'jogo') {
    const data = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
    return {
      ...base, titulo: texto(r.titulo, 200), desenvolvedora: texto(r.desenvolvedora, 200), generos: texto(r.generos, 200),
      plataformas: texto(r.plataformas, 300), ano: inteiro(r.ano),
      status: ['jogar', 'jogando', 'zerado'].includes(r.status) ? r.status : 'jogar',
      nota: Math.max(0, Math.min(5, Math.round((Number(r.nota) || 0) * 10) / 10)),
      horas: inteiro(r.horas), inicio: data(r.inicio), fim: data(r.fim),
    };
  }
  if (r.tipo === 'comida') {
    // Alimentação: o que comeu, quanto pesou, se trocou por outra coisa, e o link da foto no Drive
    const foto = /^https:\/\/(drive|docs)\.google\.com\/[^\s"<>]{10,300}$/.test(r.foto || '') ? r.foto : '';
    return {
      ...base, dia: /^\d{4}-\d{2}-\d{2}$/.test(r.dia || '') ? r.dia : null, refeicao: texto(r.refeicao, 40),
      planejado: texto(r.planejado, 160), planejadoNome: texto(r.planejadoNome, 160), nome: texto(r.nome, 160), peso: Math.max(0, Math.min(10000, Math.round(Number(r.peso) || 0))),
      situacao: ['comeu', 'substituiu', 'nao'].includes(r.situacao) ? r.situacao : 'comeu', foto,
    };
  }
  if (r.tipo === 'nota') {
    return { ...base, livroId: texto(r.livroId, 64), texto: texto(r.texto, 5000), pagina: inteiro(r.pagina) };
  }
  // treino / estudo / leitura / refeicao / comeu / alimentacao: itens com a data em que foram feitos
  return {
    ...base,
    texto: texto(r.texto, 300),
    feitoEm: /^\d{4}-\d{2}-\d{2}$/.test(r.feitoEm || '') ? r.feitoEm : null,
    ordem: Number(r.ordem) || 0,
  };
}

// ---------- Sincronização ----------
async function sincronizar(db, dados) {
  const agora = Date.now();
  const recebidos = Array.isArray(dados.registros) ? dados.registros.slice(0, LIMITE_LOTE) : [];
  const gravacoes = [];
  for (const bruto of recebidos) {
    const r = limpar(bruto);
    if (!r) continue;
    // "A última edição vence": só grava se for mais nova que a do servidor
    gravacoes.push(db.prepare(
      `INSERT INTO registros (id, tipo, dados, atualizado, versao) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(id) DO UPDATE SET tipo = excluded.tipo, dados = excluded.dados, atualizado = excluded.atualizado, versao = excluded.versao
       WHERE excluded.atualizado > registros.atualizado`
    ).bind(r.id, r.tipo, JSON.stringify(r), r.atualizadoEm, agora));
  }
  if (gravacoes.length) await db.batch(gravacoes);

  // "Só enviar": o app manda o que acumulou em lotes e só depois baixa as novidades
  if (dados.soEnviar) return { aceitos: recebidos.length, agora };

  // Devolve o que mudou desde a última vez deste aparelho, em páginas.
  // (">=" para não perder nada gravado no mesmo milissegundo; repetir é inofensivo)
  // A página seguinte continua de onde parou: (versão, id) do último que veio.
  const desde = Number(dados.desde) || 0;
  const depoisDe = typeof dados.depoisDe === 'string' ? dados.depoisDe.slice(0, 64) : '';
  const { results: regs } = await db.prepare(
    `SELECT id, versao, dados FROM registros WHERE versao > ?1 OR (versao = ?1 AND id > ?2) ORDER BY versao, id LIMIT ?3`
  ).bind(desde, depoisDe, LIMITE_PAGINA).all();
  // As imagens vêm só na primeira página
  const imgs = depoisDe ? [] : (await db.prepare(`SELECT id, url, atualizado FROM imagens WHERE versao >= ?`).bind(desde).all()).results;
  const ultimo = regs.at(-1);
  return {
    aceitos: recebidos.length, agora,
    registros: regs.map((x) => JSON.parse(x.dados)), imagens: imgs,
    mais: regs.length === LIMITE_PAGINA, cursor: ultimo ? { versao: ultimo.versao, id: ultimo.id } : null,
  };
}

// ---------- TMDB ----------
// Aceita os dois tipos de chave: o "token de leitura" (longo) ou a "chave da API" (curta)
async function tmdb(env, caminho) {
  const chave = env.TMDB_TOKEN.trim();
  const longa = chave.length > 40;
  const url = `https://api.themoviedb.org/3${caminho}${longa ? '' : `${caminho.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(chave)}`}`;
  const r = await fetch(url, { headers: longa ? { Authorization: `Bearer ${chave}`, accept: 'application/json' } : { accept: 'application/json' } });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

// ---------- RAWG (jogos) ----------
const GENEROS_PT = { Action: 'Ação', Adventure: 'Aventura', RPG: 'RPG', Shooter: 'Tiro', Strategy: 'Estratégia', Simulation: 'Simulação',
  Puzzle: 'Quebra-cabeça', Racing: 'Corrida', Sports: 'Esportes', Platformer: 'Plataforma', Fighting: 'Luta', Family: 'Família',
  'Board Games': 'Tabuleiro', Card: 'Cartas', Casual: 'Casual', Indie: 'Indie', Arcade: 'Arcade', 'Massively Multiplayer': 'MMO', Educational: 'Educativo' };
async function rawg(env, caminho) {
  const r = await fetch(`https://api.rawg.io/api${caminho}${caminho.includes('?') ? '&' : '?'}key=${encodeURIComponent(env.RAWG_KEY.trim())}`);
  if (!r.ok) throw new Error(`RAWG ${r.status}`);
  return r.json();
}

// ---------- Livros ----------
// Google Books: bom com edições brasileiras (páginas da edição, editora, capa).
// Sem a chave ainda funciona, mas divide a cota com o mundo todo (pode falhar).
async function buscarGoogleBooks(env, q) {
  const chave = (env.GOOGLE_BOOKS_KEY || '').trim();
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books&country=BR${chave ? `&key=${encodeURIComponent(chave)}` : ''}`;
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`Google Books ${r.status}`);
  const d = await r.json();
  const vistos = new Set();
  const livros = [];
  for (const it of d.items || []) {
    const v = it.volumeInfo || {};
    if (!v.title) continue;
    const titulo = v.title; // sem o subtítulo: fica comprido demais nos cartões
    const autor = (v.authors || []).slice(0, 2).join(', ');
    const chaveDup = `${titulo}|${autor}|${v.pageCount || 0}`.toLowerCase();
    if (vistos.has(chaveDup)) continue;
    vistos.add(chaveDup);
    let capa = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '';
    if (capa) capa = capa.replace(/^http:/, 'https:').replace('&edge=curl', '');
    livros.push({
      titulo: titulo.slice(0, 200), autor, paginas: Number(v.pageCount) || 0, editora: v.publisher || '',
      ano: Number(String(v.publishedDate || '').slice(0, 4)) || 0, idioma: v.language || '', capa,
    });
  }
  // Edições em português e com número de páginas primeiro
  livros.sort((a, b) => (b.idioma === 'pt') - (a.idioma === 'pt') || Boolean(b.paginas) - Boolean(a.paginas));
  return livros.slice(0, 8);
}
// Open Library: grátis e sem chave. Pede primeiro a EDIÇÃO EM PORTUGUÊS de cada obra
// (título, editora, capa e páginas daquela edição); completa com as outras se faltar.
const OL = 'https://openlibrary.org';
const OL_CAB = { headers: { 'User-Agent': 'PlanoDeDesenvolvimento/1.0 (app pessoal)' } };
const OL_CAMPOS = 'key,title,author_name,number_of_pages_median,first_publish_year,cover_i,editions,editions.key,editions.title,editions.language,editions.publisher,editions.cover_i,editions.publish_date';
async function buscaOL(q, emPortugues) {
  const consulta = emPortugues ? `${q} language:por` : q;
  const r = await fetch(`${OL}/search.json?q=${encodeURIComponent(consulta)}&lang=por&limit=8&fields=${OL_CAMPOS}`, OL_CAB);
  if (!r.ok) throw new Error(`Open Library ${r.status}`);
  return (await r.json()).docs || [];
}
async function buscarOpenLibrary(q) {
  const isbn = q.replace(/[-\s]/g, '');
  const ehIsbn = /^(\d{9}[\dXx]|\d{13})$/.test(isbn);
  let docs = ehIsbn ? await buscaOL(`isbn:${isbn}`, false) : await buscaOL(q, true);
  if (!ehIsbn && docs.length < 4) {
    const jaTem = new Set(docs.map((d) => d.key));
    docs = docs.concat((await buscaOL(q, false).catch(() => [])).filter((d) => !jaTem.has(d.key)));
  }
  docs = docs.slice(0, 8);
  // Páginas da edição: o índice de busca não traz, então lê a ficha de cada edição (em paralelo)
  const livros = await Promise.all(docs.map(async (d) => {
    const e = (d.editions?.docs || [])[0] || {};
    let paginas = 0;
    if (e.key) {
      const ed = await fetch(`${OL}${e.key}.json`, OL_CAB).then((x) => (x.ok ? x.json() : {})).catch(() => ({}));
      paginas = Number(ed.number_of_pages) || 0;
    }
    const capaId = e.cover_i || d.cover_i;
    const ano = Number(String(e.publish_date || '').match(/\d{4}/)?.[0]) || d.first_publish_year || 0;
    return {
      titulo: String(e.title || d.title || '').slice(0, 200), autor: (d.author_name || []).slice(0, 2).join(', '),
      paginas: paginas || d.number_of_pages_median || 0, editora: (e.publisher || [])[0] || '', ano,
      idioma: (e.language || []).includes('por') ? 'pt' : '', capa: capaId ? `https://covers.openlibrary.org/b/id/${capaId}-L.jpg` : '',
    };
  }));
  // Os mais completos primeiro (com autor e capa), sem perder a ordem de relevância entre eles
  const nota = (l) => (l.autor ? 2 : 0) + (l.capa ? 1 : 0);
  return livros.map((l, i) => ({ l, i })).sort((a, b) => nota(b.l) - nota(a.l) || a.i - b.i).map((x) => x.l);
}

// ---------- Corretor de busca ("você quis dizer…") ----------
// Só entra quando a busca normal não acha nada. Pergunta ao DuckDuckGo e à Wikipédia (grátis, sem chave)
// qual seria o jeito certo de escrever, e tenta de novo com a primeira que der resultado.
const SEM_ACENTO = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const LIXO_SUGESTAO = /\s+(pdf|resumo|livro|filme|serie|série|trailer|elenco|dublado|legendado|download|gameplay|jogo|online|completo|epub|mobi|kindle|audiobook|sinopse|resenha|frases|wiki|netflix|torrent|gratis|grátis)\b.*$/i;
async function sugestoesDeEscrita(q) {
  const achadas = [];
  const juntar = (t) => {
    if (!t) return;
    const limpo = String(t).replace(LIXO_SUGESTAO, '').replace(/<[^>]+>/g, '').trim();
    if (limpo && SEM_ACENTO(limpo) !== SEM_ACENTO(q) && !achadas.some((x) => SEM_ACENTO(x) === SEM_ACENTO(limpo))) achadas.push(limpo.slice(0, 100));
  };
  const tentar = async (f) => { try { await f(); } catch (e) { console.warn('corretor', e.message); } };
  await tentar(async () => {
    // Autocompletar do DuckDuckGo (o do Google bloqueia servidores)
    const r = await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&kl=br-pt`, { headers: { 'User-Agent': 'Mozilla/5.0', accept: 'application/json' } });
    if (r.ok) ((await r.json()) || []).slice(0, 4).forEach((x) => juntar(x.phrase));
  });
  for (const idioma of ['pt', 'en']) {
    if (achadas.length >= 3) break;
    await tentar(async () => {
      const r = await fetch(`https://${idioma}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srinfo=suggestion&srlimit=1&format=json`,
        { headers: { 'User-Agent': 'PlanoDeDesenvolvimento/1.0 (app pessoal)' } });
      if (r.ok) juntar((await r.json()).query?.searchinfo?.suggestion);
    });
  }
  return achadas;
}
async function comCorrecao(q, buscar) {
  const itens = await buscar(q);
  if (itens.length) return { itens };
  for (const s of (await sugestoesDeEscrita(q)).slice(0, 3)) {
    const outra = await buscar(s);
    if (outra.length) return { itens: outra, corrigido: s };
  }
  return { itens: [] };
}

async function buscar_filmes(env, q) {
  const lista = await tmdb(env, `/search/movie?query=${encodeURIComponent(q)}&language=pt-BR&include_adult=false`);
  const top = (lista.results || []).slice(0, 6);
  // Para cada filme, busca os detalhes (gêneros em português e o diretor)
  const filmes = await Promise.all(top.map(async (f) => {
    const d = await tmdb(env, `/movie/${f.id}?language=pt-BR&append_to_response=credits`).catch(() => null);
    const diretores = (d?.credits?.crew || []).filter((c) => c.job === 'Director').map((c) => c.name);
    return {
      tmdb: f.id, titulo: f.title, original: f.original_title, ano: Number((f.release_date || '').slice(0, 4)) || 0,
      generos: (d?.genres || []).map((g) => g.name).join(', '), diretor: [...new Set(diretores)].slice(0, 2).join(', '),
      poster: f.poster_path || '',
    };
  }));
  return filmes;
}

async function buscar_series(env, q) {
  const lista = await tmdb(env, `/search/tv?query=${encodeURIComponent(q)}&language=pt-BR&include_adult=false`);
  const top = (lista.results || []).slice(0, 6);
  const series = await Promise.all(top.map(async (f) => {
    const d = await tmdb(env, `/tv/${f.id}?language=pt-BR`).catch(() => null);
    // Temporada 0 no TMDB são os "Especiais": fica de fora da conta
    const temps = (d?.seasons || []).filter((t) => t.season_number > 0 && t.episode_count > 0)
      .map((t) => `${t.season_number}:${t.episode_count}`).join(',');
    return {
      tmdb: f.id, titulo: f.name, original: f.original_name, ano: Number((f.first_air_date || '').slice(0, 4)) || 0,
      generos: (d?.genres || []).map((g) => g.name).join(', '),
      criador: (d?.created_by || []).map((c) => c.name).slice(0, 2).join(', '),
      temporadas: temps, poster: f.poster_path || '',
    };
  }));
  return series;
}

async function buscar_jogos(env, q) {
  const lista = await rawg(env, `/games?search=${encodeURIComponent(q)}&page_size=6`);
  const jogos = await Promise.all((lista.results || []).slice(0, 6).map(async (g) => {
    const d = await rawg(env, `/games/${g.id}`).catch(() => null);
    return {
      rawg: g.id, titulo: g.name, ano: Number((g.released || '').slice(0, 4)) || 0,
      generos: (g.genres || []).map((x) => GENEROS_PT[x.name] || x.name).join(', '),
      plataformas: (g.platforms || []).map((x) => x.platform?.name).filter(Boolean).slice(0, 6).join(', '),
      desenvolvedora: (d?.developers || []).map((x) => x.name).slice(0, 2).join(', '),
      capa: g.background_image || '',
    };
  }));
  return jogos;
}

// Google Books só se um dia tiver a chave (sem ela o Google recusa); senão, direto no Open Library
async function buscar_livros(env, q) {
  const doGoogle = env.GOOGLE_BOOKS_KEY ? await buscarGoogleBooks(env, q).catch((e) => { console.warn('Google Books', e.message); return []; }) : [];
  if (doGoogle.length) return doGoogle;
  return buscarOpenLibrary(q).catch((e) => { console.warn('Open Library', e.message); return []; });
}

// ---------- Cópia na planilha do Google Drive ----------
// O servidor manda tudo para um Apps Script (que escreve na planilha).
// O endereço do Apps Script fica no banco (config "backup_url").
// A "senha" de envio é criada aqui mesmo e a planilha guarda a primeira que recebe.
async function enviarBackup(db) {
  await prepararBanco(db);
  const url = await lerConfig(db, 'backup_url');
  if (!url) return { ok: false, erro: 'A planilha ainda não foi ligada ao servidor.' };
  let segredo = await lerConfig(db, 'backup_segredo');
  if (!segredo) {
    segredo = novoToken();
    await db.prepare(`INSERT INTO config (chave, valor) VALUES ('backup_segredo', ?)`).bind(segredo).run();
  }
  const { results } = await db.prepare(`SELECT dados FROM registros`).all();
  const registros = results.map((x) => JSON.parse(x.dados)).filter((x) => !x.apagado);
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ segredo, geradoEm: new Date().toISOString(), registros }) });
  const corpo = await r.json().catch(() => ({}));
  if (!corpo.ok) return { ok: false, erro: corpo.erro || `A planilha respondeu ${r.status}.` };
  const quando = new Date().toISOString();
  await db.prepare(`INSERT INTO config (chave, valor) VALUES ('backup_ultimo', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`).bind(quando).run();
  return { ok: true, quando, linhas: registros.length };
}

// ---------- Rotas ----------
async function atender(request, env, responder) {
  const db = env.DB;
  await prepararBanco(db);
  const { pathname } = new URL(request.url);
  const metodo = request.method;

  if (metodo === 'GET' && pathname === '/') return responder({ servico: 'Plano de Desenvolvimento', ok: true });
  if (metodo === 'GET' && pathname === '/estado') return responder({ temConta: Boolean(await lerConfig(db, 'token_hash')) });

  const dados = metodo === 'POST' ? await request.json().catch(() => ({})) : {};

  // Primeiro acesso: cria a conta (só funciona se ainda não existe)
  if (metodo === 'POST' && pathname === '/iniciar') {
    if (await lerConfig(db, 'token_hash')) return responder({ erro: 'A conta já foi criada.' }, 403);
    return responder({ token: await trocarToken(db) });
  }

  if (!(await autorizado(request, db))) return responder({ erro: 'Acesso não autorizado. Abra o seu link de acesso de novo.' }, 401);

  if (metodo === 'GET' && pathname === '/eu') return responder({ ok: true });
  if (metodo === 'POST' && pathname === '/sync') return responder(await sincronizar(db, dados));

  // Troca a imagem de um banner (o app só mostra essa opção no PC)
  if (metodo === 'POST' && pathname === '/imagem') {
    const id = String(dados.id);
    if (!IMAGENS.includes(id) && !IMAGEM_EXERCICIO.test(id) && !IMAGEM_PRATO.test(id) && !IMAGEM_CAPA.test(id)) return responder({ erro: 'Banner inválido.' }, 400);
    const agora = Date.now();
    if (!dados.url) {
      // Remover: guarda vazio para os outros aparelhos saberem que saiu
      await db.prepare(`INSERT INTO imagens (id, url, atualizado, versao) VALUES (?, '', ?, ?) ON CONFLICT(id) DO UPDATE SET url = '', atualizado = excluded.atualizado, versao = excluded.versao`).bind(id, agora, agora).run();
      return responder({ ok: true, agora });
    }
    const url = String(dados.url);
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return responder({ erro: 'Arquivo de imagem inválido.' }, 400);
    if (url.length > LIMITE_IMAGEM) return responder({ erro: 'Imagem grande demais.' }, 400);
    await db.prepare(`INSERT INTO imagens (id, url, atualizado, versao) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET url = excluded.url, atualizado = excluded.atualizado, versao = excluded.versao`)
      .bind(id, url, agora, agora).run();
    return responder({ ok: true, agora });
  }

  // ---------- Filmes: busca no TMDB (a chave fica só aqui, como segredo TMDB_TOKEN) ----------
  if (metodo === 'GET' && pathname === '/filmes/buscar') {
    const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100);
    if (!q) return responder({ erro: 'Digite o nome do filme.' }, 400);
    if (!env.TMDB_TOKEN) return responder({ erro: 'A chave do TMDB ainda não foi colocada no servidor.' }, 503);
    const r = await comCorrecao(q, (x) => buscar_filmes(env, x));
    return responder({ filmes: r.itens, corrigido: r.corrigido });
  }

  // ---------- Séries: busca no TMDB com temporadas e episódios de cada uma ----------
  if (metodo === 'GET' && pathname === '/series/buscar') {
    const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100);
    if (!q) return responder({ erro: 'Digite o nome do série.' }, 400);
    if (!env.TMDB_TOKEN) return responder({ erro: 'A chave do TMDB ainda não foi colocada no servidor.' }, 503);
    const r = await comCorrecao(q, (x) => buscar_series(env, x));
    return responder({ series: r.itens, corrigido: r.corrigido });
  }


  // ---------- Jogos: busca no RAWG (chave no segredo RAWG_KEY) ----------
  if (metodo === 'GET' && pathname === '/jogos/buscar') {
    const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100);
    if (!q) return responder({ erro: 'Digite o nome do jogo.' }, 400);
    if (!env.RAWG_KEY) return responder({ erro: 'A chave do RAWG ainda não foi colocada no servidor.' }, 503);
    const r = await comCorrecao(q, (x) => buscar_jogos(env, x));
    return responder({ jogos: r.itens, corrigido: r.corrigido });
  }

  // Baixa a capa do jogo (do RAWG, já reduzida) e guarda
  if (metodo === 'POST' && pathname === '/jogos/capa') {
    const id = String(dados.id), capa = String(dados.capa || '');
    if (!IMAGEM_CAPA.test(id) || !/^https:\/\/media\.rawg\.io\/media\/[A-Za-z0-9_\/.-]{5,200}\.(jpg|jpeg|png|webp)$/i.test(capa)) return responder({ erro: 'Capa inválida.' }, 400);
    const img = await fetch(capa.replace('/media/', '/media/resize/640/-/'));
    if (!img.ok) return responder({ erro: 'Não consegui baixar a capa.' }, 502);
    const bytes = new Uint8Array(await img.arrayBuffer());
    if (bytes.length > 1_000_000) return responder({ erro: 'Capa grande demais.' }, 400);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const ct = img.headers.get('content-type') || '';
    const tipo = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpeg';
    const url = `data:image/${tipo};base64,${btoa(bin)}`;
    const agora = Date.now();
    await db.prepare(`INSERT INTO imagens (id, url, atualizado, versao) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET url = excluded.url, atualizado = excluded.atualizado, versao = excluded.versao`)
      .bind(id, url, agora, agora).run();
    return responder({ ok: true, url, agora });
  }

  // ---------- Livros: Open Library (grátis); Google Books se existir a chave GOOGLE_BOOKS_KEY ----------
  if (metodo === 'GET' && pathname === '/livros/buscar') {
    const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 120);
    if (!q) return responder({ erro: 'Digite o nome do livro.' }, 400);
    const r = await comCorrecao(q, (x) => buscar_livros(env, x));
    return responder({ livros: r.itens, corrigido: r.corrigido });
  }
  // Baixa a capa escolhida (Google Books ou Open Library) e guarda como capa do livro
  if (metodo === 'POST' && pathname === '/livros/capa') {
    const id = String(dados.id), capa = String(dados.capa || '');
    let u;
    try { u = new URL(capa); } catch { return responder({ erro: 'Capa inválida.' }, 400); }
    const permitido = u.protocol === 'https:' && ['books.google.com', 'books.googleusercontent.com', 'covers.openlibrary.org'].includes(u.hostname);
    if (!IMAGEM_CAPA.test(id) || !permitido || capa.length > 500) return responder({ erro: 'Capa inválida.' }, 400);
    const img = await fetch(capa, { redirect: 'follow' });
    const ct = img.headers.get('content-type') || '';
    if (!img.ok || !ct.startsWith('image/')) return responder({ erro: 'Não consegui baixar a capa.' }, 502);
    const bytes = new Uint8Array(await img.arrayBuffer());
    if (bytes.length < 1500) return responder({ erro: 'Esse livro não tem capa disponível.' }, 404);
    if (bytes.length > 1_000_000) return responder({ erro: 'Capa grande demais.' }, 400);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const tipo = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpeg';
    const url = `data:image/${tipo};base64,${btoa(bin)}`;
    const agora = Date.now();
    await db.prepare(`INSERT INTO imagens (id, url, atualizado, versao) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET url = excluded.url, atualizado = excluded.atualizado, versao = excluded.versao`)
      .bind(id, url, agora, agora).run();
    return responder({ ok: true, url, agora });
  }

  // ---------- Foto da comida: vai direto para a pasta no Google Drive (pelo Apps Script da planilha) ----------
  if (metodo === 'POST' && pathname === '/comida/foto') {
    const id = String(dados.id || ''), nome = texto(dados.nome, 140).replace(/[\\/:*?"<>|]/g, '-');
    const pasta = /^\d{4}-\d{2}$/.test(dados.pasta || '') ? dados.pasta : new Date().toISOString().slice(0, 7);
    const foto = String(dados.dados || '');
    if (!/^[A-Za-z0-9]{4,40}$/.test(id)) return responder({ erro: 'Registro inválido.' }, 400);
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto) || foto.length > LIMITE_IMAGEM) return responder({ erro: 'Foto inválida ou grande demais.' }, 400);
    const url = await lerConfig(db, 'backup_url');
    const segredo = await lerConfig(db, 'backup_segredo');
    if (!url || !segredo) return responder({ erro: 'A planilha do Drive ainda não está ligada ao servidor.' }, 503);
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ segredo, acao: 'foto', nome: `${nome}.jpg`, pasta, dados: foto.split(',')[1] }) });
    const corpo = await r.json().catch(() => ({}));
    if (!corpo.ok || !corpo.url) return responder({ erro: corpo.erro || 'O Drive não aceitou a foto agora. Tento de novo depois.' }, 502);
    return responder({ ok: true, url: corpo.url });
  }

  // ---------- Planilha: enviar agora / ver quando foi a última ----------
  if (metodo === 'POST' && pathname === '/backup') return responder(await enviarBackup(db));
  if (metodo === 'GET' && pathname === '/backup') {
    return responder({ ligada: Boolean(await lerConfig(db, 'backup_url')), ultimo: await lerConfig(db, 'backup_ultimo') });
  }

  // Baixa o cartaz do TMDB e guarda como a capa do filme (igual às outras imagens)
  if (metodo === 'POST' && pathname === '/filmes/capa') {
    const id = String(dados.id), poster = String(dados.poster || '');
    if (!IMAGEM_CAPA.test(id) || !/^\/[A-Za-z0-9_-]{5,60}\.(jpg|png)$/.test(poster)) return responder({ erro: 'Capa inválida.' }, 400);
    const img = await fetch(`https://image.tmdb.org/t/p/w342${poster}`);
    if (!img.ok) return responder({ erro: 'Não consegui baixar o cartaz.' }, 502);
    const bytes = new Uint8Array(await img.arrayBuffer());
    if (bytes.length > 1_000_000) return responder({ erro: 'Cartaz grande demais.' }, 400);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const tipo = poster.endsWith('.png') ? 'png' : 'jpeg';
    const url = `data:image/${tipo};base64,${btoa(bin)}`;
    const agora = Date.now();
    await db.prepare(`INSERT INTO imagens (id, url, atualizado, versao) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET url = excluded.url, atualizado = excluded.atualizado, versao = excluded.versao`)
      .bind(id, url, agora, agora).run();
    return responder({ ok: true, url, agora });
  }

  // Gera um link novo: o antigo para de funcionar em todos os aparelhos
  if (metodo === 'POST' && pathname === '/novo-link') return responder({ token: await trocarToken(db) });

  return responder({ erro: 'não encontrado' }, 404);
}

export default {
  // Toda semana (Cron no Cloudflare): manda a cópia para a planilha
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(enviarBackup(env.DB).then((r) => console.log('backup', JSON.stringify(r))));
  },
  async fetch(request, env) {
    const origem = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400', // guarda a "pergunta de segurança" por 1 dia: menos requisições
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const responder = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    try {
      return await atender(request, env, responder);
    } catch (erro) {
      console.error(erro);
      if (String(erro.message).startsWith('RAWG 401')) return responder({ erro: 'A chave do RAWG foi recusada. Confira se colou a chave certa.' }, 502);
      if (String(erro.message).startsWith('TMDB 401')) return responder({ erro: 'A chave do TMDB foi recusada. Confira se colou a chave certa.' }, 502);
      return responder({ erro: 'erro interno' }, 500);
    }
  },
};
