// =====================================================
// SERVIDOR DO PLANO DE DESENVOLVIMENTO — Cloudflare Worker
// - Uma conta só (a do João), com login por link (token)
// - "Conectar outro aparelho" = abrir o mesmo link em outro aparelho
// - Sincroniza: itens (projetos/objetivos/ideias), treino, estudo e as
//   imagens dos banners
// Banco: D1 ligado como "DB". Tabelas criadas sozinhas.
// =====================================================

const ORIGENS = ['https://joao01900.github.io'];
const TIPOS = ['item', 'treino', 'estudo', 'livro', 'nota'];
const IMAGENS = ['treino', 'estudo'];            // banners
const IMAGEM_EXERCICIO = /^ex-EX\d{2}$/;           // imagens dos exercícios (ex-EX13)
const IMAGEM_CAPA = /^capa-[A-Za-z0-9]{4,40}$/;     // capas dos livros (capa-<id do livro>)
const LIMITE_LOTE = 300;               // registros por sincronização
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
      totalPaginas: inteiro(r.totalPaginas), totalPosicoes: inteiro(r.totalPosicoes), posicao: inteiro(r.posicao),
      avaliacao: Math.max(0, Math.min(5, Math.round((Number(r.avaliacao) || 0) * 10) / 10)),
      inicio: data(r.inicio), fim: data(r.fim),
    };
  }
  if (r.tipo === 'nota') {
    return { ...base, livroId: texto(r.livroId, 64), texto: texto(r.texto, 5000), pagina: inteiro(r.pagina) };
  }
  // treino / estudo: itens de checklist que zeram a cada dia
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

  // Devolve o que mudou desde a última vez deste aparelho
  // (">=" para não perder nada gravado no mesmo milissegundo; repetir é inofensivo)
  const desde = Number(dados.desde) || 0;
  const { results: regs } = await db.prepare(`SELECT dados FROM registros WHERE versao >= ? ORDER BY versao LIMIT 2000`).bind(desde).all();
  const { results: imgs } = await db.prepare(`SELECT id, url, atualizado FROM imagens WHERE versao >= ?`).bind(desde).all();
  return { registros: regs.map((x) => JSON.parse(x.dados)), imagens: imgs, agora };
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
    if (!IMAGENS.includes(id) && !IMAGEM_EXERCICIO.test(id) && !IMAGEM_CAPA.test(id)) return responder({ erro: 'Banner inválido.' }, 400);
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

  // Gera um link novo: o antigo para de funcionar em todos os aparelhos
  if (metodo === 'POST' && pathname === '/novo-link') return responder({ token: await trocarToken(db) });

  return responder({ erro: 'não encontrado' }, 404);
}

export default {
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
      return responder({ erro: 'erro interno' }, 500);
    }
  },
};
