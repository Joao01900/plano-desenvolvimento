// =====================================================
// ALIMENTAÇÃO — as refeições do dia e o cardápio
// Cada coisa que você come vira um registro com NOME, PESO (g) e FOTO.
// A foto vai para a sua pasta no Google Drive; o app guarda só o link.
//
// CARDÁPIO: ainda está sendo feito. Quando ficar pronto, é só preencher
// o CARDAPIO abaixo. Cada alimento do cardápio ganha os botões
// "Comi / Substituí / Não comi" na tela do dia.
//   - Igual todo dia:        CARDAPIO.todos = { almoco: [{ nome: 'Frango', peso: 120 }], ... }
//   - Por dia da semana:     CARDAPIO[1] = { ... }  (0 = domingo … 6 = sábado)
// O dia da semana tem prioridade sobre "todos".
// =====================================================

const AlimentacaoPlano = (() => {
  const REFEICOES = [
    { chave: 'cafe', nome: 'Café da manhã' },
    { chave: 'lanche-manha', nome: 'Lanche da manhã' },
    { chave: 'almoco', nome: 'Almoço' },
    { chave: 'lanche-tarde', nome: 'Lanche da tarde' },
    { chave: 'jantar', nome: 'Jantar' },
    { chave: 'ceia', nome: 'Ceia' },
  ];

  const CARDAPIO = {
    // todos: { cafe: [{ nome: 'Ovos mexidos', peso: 100 }, { nome: 'Pão integral', peso: 50 }] },
  };

  const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // As refeições de hoje, cada uma com os alimentos planejados (vazio enquanto não houver cardápio)
  function doDia(data = new Date()) {
    const c = CARDAPIO[data.getDay()] || CARDAPIO.todos || {};
    return REFEICOES.map((r) => ({
      ...r,
      planejados: (c[r.chave] || []).map((a) => ({ ...a, chave: `${r.chave}--${slug(a.nome)}` })),
    }));
  }
  const nomeRefeicao = (chave) => (REFEICOES.find((r) => r.chave === chave) || {}).nome || chave;
  const temCardapio = () => Object.keys(CARDAPIO).length > 0;

  return { doDia, nomeRefeicao, temCardapio, REFEICOES };
})();
