// =====================================================
// PEÇA 2 — CONTA (login por link)
// - O link de acesso traz um "token" no endereço: #acesso-XXXX
// - O app guarda o token no aparelho: daí em diante entra sozinho
// - Conectar outro aparelho = abrir esse mesmo link nele
// =====================================================

const Conta = (() => {
  const SERVIDOR = self.CONFIG.SERVIDOR;
  const ENDERECO_APP = new URL('./', location.href).href;

  const token = () => Dados.meta().token;
  const logado = () => Boolean(token());
  const link = (t = token()) => `${ENDERECO_APP}#acesso-${t}`;

  function guardarToken(novo) {
    const m = Dados.meta();
    if (m.token === novo) return;
    const primeiraVez = !m.token;
    m.token = novo;
    m.ultimaSync = 0; // aparelho novo nesta conta: baixa tudo
    Dados.salvarMeta(m);
    if (primeiraVez) Dados.marcarTodosPendentes(); // o que já existia aqui sobe para a conta
  }

  async function pedir(caminho, { metodo = 'GET', dados } = {}) {
    const cab = {};
    if (dados) cab['Content-Type'] = 'application/json';
    if (token()) cab.Authorization = `Bearer ${token()}`;
    let resp;
    try {
      resp = await fetch(`${SERVIDOR}${caminho}`, { method: metodo, headers: cab, body: dados ? JSON.stringify(dados) : undefined });
    } catch {
      throw new Error('Sem conexão com o servidor.');
    }
    const corpo = await resp.json().catch(() => ({}));
    if (resp.status === 401) {
      sair();
      throw new Error(corpo.erro || 'Seu acesso expirou. Abra o link de acesso de novo.');
    }
    if (!resp.ok) throw new Error(corpo.erro || 'O servidor recusou o pedido.');
    return corpo;
  }

  // Abriu o app pelo link de acesso? Guarda o token e limpa o endereço
  function lerLinkDoEndereco() {
    const m = location.hash.match(/^#acesso-([A-Za-z0-9_-]{20,})$/);
    if (!m) return false;
    guardarToken(m[1]);
    history.replaceState(null, '', location.pathname);
    return true;
  }

  const servidorTemConta = async () => (await pedir('/estado')).temConta;
  async function criarConta() {
    const r = await pedir('/iniciar', { metodo: 'POST', dados: {} });
    guardarToken(r.token);
  }
  async function gerarNovoLink() {
    const r = await pedir('/novo-link', { metodo: 'POST', dados: {} });
    const m = Dados.meta();
    m.token = r.token; // este aparelho continua entrando; os outros precisam do link novo
    Dados.salvarMeta(m);
    return link(r.token);
  }
  function sair() {
    const m = Dados.meta();
    m.token = null;
    Dados.salvarMeta(m);
  }

  return { logado, link, pedir, lerLinkDoEndereco, servidorTemConta, criarConta, gerarNovoLink, sair };
})();
