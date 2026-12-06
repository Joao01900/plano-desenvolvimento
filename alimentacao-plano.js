// =====================================================
// ALIMENTAÇÃO — Projeto Barou: plano alimentar de 90 dias
// 3 fases de 30 dias. Cada fase tem um cardápio por dia da semana.
// Dia 1 = segunda-feira 07/12/2026 (o mesmo início do treino).
//
// IMAGENS (fichas "como fazer"): enviadas em Configurações → "Imagens das receitas".
//   AL01–AL18 (vitaminas, sucos, sanduíches): ligadas pelo código.
//   Os outros pratos: ligados pelo NOME do arquivo (ex.: AL24_Arroz_feijao_frango_e_cenoura.png),
//   porque o catálogo das fichas tem numeração própria. Os códigos das fichas
//   recebidas ficam em CODIGO_FICHA. "com", "e", "de"… são ignorados ao comparar nomes.
//
// "Como fazer": cada prato é montado pelos ingredientes que ele tem.
// Cada ingrediente tem o modo de preparo e a quantidade de referência
// da fase. Quantidade com * = sugestão (o plano não define essa).
// =====================================================

const AlimentacaoPlano = (() => {
  const INICIO = '2026-12-07';
  const TOTAL_DIAS = 90;
  const PREFIXO_IMAGEM = 'al';

  const REFEICOES = [
    { chave: 'cafe', nome: 'Café da manhã', hora: '05h00' },
    { chave: 'lanche-manha', nome: 'Lanche da manhã', hora: '09h00' },
    { chave: 'almoco', nome: 'Almoço', hora: '12h00' },
    { chave: 'lanche-tarde', nome: 'Lanche da tarde', hora: '16h00' },
    { chave: 'jantar', nome: 'Jantar', hora: '19h00' },
    { chave: 'ceia', nome: 'Vitamina noturna', hora: '20h00' }, // a chave continua "ceia" para não perder o que já foi lançado
  ];

  const FASES = [
    { numero: 1, nome: 'Adaptação alimentar', objetivo: 'Regularidade, variedade e aumentar aos poucos a quantidade de comida.' },
    { numero: 2, nome: 'Desenvolvimento', objetivo: 'Energia para o treino mais pesado e para o ganho muscular.' },
    { numero: 3, nome: 'Consolidação', objetivo: 'Firmar os hábitos e ajustar a comida conforme os resultados.' },
  ];
  // Missão da Fase 1 (progressão alimentar)
  const MISSOES = [
    { ate: 7, texto: 'Introduzir um lanche diário e regularizar as refeições.' },
    { ate: 14, texto: 'Estabelecer cinco refeições, conforme tolerância.' },
    { ate: 21, texto: 'Aproximar as porções das quantidades de referência.' },
    { ate: 30, texto: 'Consolidar a rotina e acrescentar a vitamina noturna, se necessário.' },
  ];

  // ---------- Ingredientes: quantidade por fase [F1, F2, F3] e modo de preparo ----------
  const Q = (f1, f2 = f1, f3 = f2) => [f1, f2, f3];
  const PROTEINA = Q('100–120 g', '120–150 g', '120–150 g');
  const ING = {
    pao: { nome: 'Pão', qtd: Q('1 unidade ou 2 fatias'), preparo: 'Abra o pão. Se quiser, aqueça na frigideira ou na sanduicheira por 1–2 min.' },
    queijo: { nome: 'Queijo', qtd: Q('30 g (2 fatias)*'), preparo: 'Fatie e coloque no pão. Aquecido junto, ele derrete.' },
    banana: { nome: 'Banana', qtd: Q('1 unidade'), preparo: 'Descasque e coma junto, inteira ou em rodelas.' },
    fruta: { nome: 'Fruta', qtd: Q('1 porção', '1–2 porções', '1 porção'), preparo: 'Lave e coma inteira: maçã, laranja, mamão, manga, morango ou banana.' },
    leite: { nome: 'Leite', qtd: Q('200–250 ml', '250–300 ml', '250–300 ml'), preparo: 'Um copo, puro ou com um pouco de cacau.' },
    ovo: { nome: 'Ovos', qtd: Q('1–2 unidades', '2 unidades', '2–3 unidades'), preparo: 'Mexidos (frigideira untada, fogo baixo, mexendo até firmar), cozidos (10 min na água fervendo) ou fritos com pouco óleo. Sal a gosto.' },
    omelete: { nome: 'Omelete', qtd: Q('1–2 ovos', '2 ovos', '2–3 ovos'), preparo: 'Bata os ovos com uma pitada de sal. Despeje na frigideira untada em fogo baixo, tampe por 2–3 min até firmar e dobre ao meio. Pode juntar tomate, queijo ou legumes picados.' },
    tapioca: { nome: 'Tapioca', qtd: Q('50–60 g de goma*'), preparo: 'Peneire a goma na frigideira antiaderente fria formando um disco. Ligue em fogo médio; quando a goma grudar (1–2 min), vire, coloque o recheio numa metade e dobre.' },
    cuscuz: { nome: 'Cuscuz', qtd: Q('80–100 g de flocão*'), preparo: 'Hidrate o flocão com água (mais ou menos metade do volume) e uma pitada de sal por 10 min. Coloque na cuscuzeira e cozinhe no vapor por 10 min.' },
    panqueca: { nome: 'Panqueca de banana', qtd: Q('1 banana + 2 ovos + 20–30 g de aveia', '1 banana + 2 ovos + 30–40 g de aveia', '1 banana + 2 ovos + 30–50 g de aveia'), preparo: 'Amasse a banana bem madura, misture os ovos e a aveia até virar massa. Na frigideira untada em fogo baixo, coloque 2–3 colheres de massa por panqueca e deixe ~2 min de cada lado.' },
    iogurte: { nome: 'Iogurte', qtd: Q('1 pote (170 g)*'), preparo: 'Coloque numa tigela (de preferência natural, sem açúcar).' },
    aveia: { nome: 'Aveia', qtd: Q('20–30 g', '30–40 g', '30–50 g'), preparo: 'Misture por cima.' },
    granola: { nome: 'Granola', qtd: Q('30 g*'), preparo: 'Coloque por cima só na hora de comer, para ficar crocante.' },
    amendoim: { nome: 'Amendoim', qtd: Q('20–30 g*'), preparo: 'Coma junto, de preferência sem sal.' },
    pastaAmendoim: { nome: 'Pasta de amendoim', qtd: Q('15 g*', '15 g', '15–30 g'), preparo: 'Passe no pão.' },
    arroz: { nome: 'Arroz cozido', qtd: Q('100–150 g', '150–200 g', '150–250 g'), preparo: 'Refogue o arroz com alho e um fio de óleo, junte o dobro de água quente e sal e cozinhe tampado em fogo baixo até secar (~15 min). Dá para fazer a semana no domingo e porcionar.' },
    feijao: { nome: 'Feijão cozido', qtd: Q('80–100 g', '100–120 g', '100–150 g'), preparo: 'Deixe de molho por 8 h, troque a água e cozinhe na pressão por ~25 min depois de pegar pressão. Tempere com alho refogado e sal. Congele em porções.' },
    lentilha: { nome: 'Lentilha cozida', qtd: Q('80–100 g', '100–120 g', '100–150 g'), preparo: 'Não precisa de molho: cozinhe em água por 20–25 min até ficar macia e tempere com alho refogado e sal.' },
    frango: { nome: 'Frango', qtd: PROTEINA, preparo: 'Grelhado: tempere com sal, alho e limão e grelhe 5–6 min de cada lado. Desfiado: cozinhe o peito na pressão por 15 min, desfie e refogue com cebola e tomate.' },
    frangoDesfiado: { nome: 'Frango desfiado', qtd: PROTEINA, preparo: 'Cozinhe o peito de frango na pressão por 15 min, desfie com dois garfos e refogue com cebola, alho e tomate. Faça no domingo e guarde em potes.' },
    carne: { nome: 'Carne bovina', qtd: PROTEINA, preparo: 'Bife: tempere com sal e alho e grelhe em frigideira bem quente, 2–3 min de cada lado. Ou em cubos, cozida na pressão por ~30 min.' },
    carneMoida: { nome: 'Carne moída', qtd: PROTEINA, preparo: 'Refogue cebola e alho, junte a carne e mexa até soltar e dourar. Tempere com sal e tomate picado.' },
    carneAssada: { nome: 'Carne assada', qtd: PROTEINA, preparo: 'Tempere a peça com sal, alho e cebola, cubra com papel-alumínio e asse a 200 °C por ~1 h. Tire o papel nos últimos 15 min para dourar.' },
    bolonhesa: { nome: 'Molho à bolonhesa', qtd: PROTEINA, preparo: 'Refogue cebola e alho, doure a carne moída, junte molho de tomate (ou tomate picado), sal e deixe 10 min em fogo baixo.' },
    sardinha: { nome: 'Sardinha', qtd: Q('1 lata (~85 g escorrida)*'), preparo: 'Escorra o óleo. Coma como vem ou refogada com cebola e tomate. As espinhas são moles e podem ser comidas: têm cálcio.' },
    peixe: { nome: 'Peixe', qtd: PROTEINA, preparo: 'Tempere o filé com sal e limão e grelhe na frigideira untada 3–4 min de cada lado, ou asse a 200 °C por ~20 min.' },
    atum: { nome: 'Atum', qtd: Q('½ a 1 lata*'), preparo: 'Escorra a água ou o óleo da lata.' },
    macarrao: { nome: 'Macarrão cozido', qtd: Q('100–150 g*', '150–200 g*', '150–250 g*'), preparo: 'Cozinhe em bastante água fervendo com sal pelo tempo da embalagem (8–10 min) e escorra.' },
    batata: { nome: 'Batata', qtd: Q('150–200 g*'), preparo: 'Descasque, corte em cubos e cozinhe em água com sal por 15–20 min, ou asse a 200 °C por ~30 min.' },
    pure: { nome: 'Purê de batata', qtd: Q('150–200 g*'), preparo: 'Cozinhe a batata até desmanchar e amasse ainda quente com um pouco de leite, sal e uma colher de manteiga.' },
    cenoura: { nome: 'Cenoura', qtd: Q('à vontade'), preparo: 'Ralada crua, ou em rodelas no vapor por 8–10 min.' },
    couve: { nome: 'Couve', qtd: Q('à vontade'), preparo: 'Lave, enrole as folhas, corte bem fininho e refogue com alho por 1–2 min.' },
    brocolis: { nome: 'Brócolis', qtd: Q('à vontade'), preparo: 'No vapor por 5–7 min (fica verde vivo e firme). Tempere com azeite e sal.' },
    abobora: { nome: 'Abóbora', qtd: Q('à vontade'), preparo: 'Em cubos, cozida no vapor ou na água por ~15 min, ou assada.' },
    beterraba: { nome: 'Beterraba', qtd: Q('à vontade'), preparo: 'Cozinhe com casca por ~40 min (ou 15 min na pressão), descasque e corte. Ou rale crua.' },
    tomate: { nome: 'Tomate', qtd: Q('à vontade'), preparo: 'Lave, fatie e tempere com sal e azeite.' },
    salada: { nome: 'Salada', qtd: Q('à vontade'), preparo: 'Alface, tomate e cenoura ralada, temperados com azeite, sal e limão.' },
    legumes: { nome: 'Legumes', qtd: Q('à vontade'), preparo: 'Cenoura, abobrinha, chuchu ou vagem no vapor por 8–10 min, temperados com azeite e sal.' },
  };

  // Palavras do nome do prato → ingredientes (o prato é montado a partir do nome)
  const PALAVRAS = {
    'pão': 'pao', 'queijo': 'queijo', 'banana': 'banana', 'fruta': 'fruta', 'frutas': 'fruta', 'leite': 'leite',
    'ovo': 'ovo', 'ovos': 'ovo', 'omelete': 'omelete', 'tapioca': 'tapioca', 'cuscuz': 'cuscuz',
    'panqueca': 'panqueca', 'panqueca de banana': 'panqueca', 'iogurte': 'iogurte', 'aveia': 'aveia', 'granola': 'granola',
    'amendoim': 'amendoim', 'pasta de amendoim': 'pastaAmendoim', 'arroz': 'arroz', 'feijão': 'feijao', 'lentilha': 'lentilha',
    'frango': 'frango', 'carne': 'carne', 'carne moída': 'carneMoida', 'carne assada': 'carneAssada', 'sardinha': 'sardinha',
    'peixe': 'peixe', 'macarrão': 'macarrao', 'macarrão à bolonhesa': ['macarrao', 'bolonhesa'], 'batata': 'batata',
    'purê': 'pure', 'purê de batata': 'pure', 'cenoura': 'cenoura', 'couve': 'couve', 'brócolis': 'brocolis',
    'abóbora': 'abobora', 'beterraba': 'beterraba', 'tomate': 'tomate', 'salada': 'salada', 'legumes': 'legumes',
  };
  function ingredientesDoNome(nome) {
    const partes = nome.toLowerCase().split(/,\s*|\s+e\s+|\s+com\s+/).map((p) => p.trim()).filter(Boolean);
    return partes.flatMap((p) => {
      const k = PALAVRAS[p];
      if (!k) throw new Error(`Alimentação: não sei montar "${p}" (de "${nome}")`);
      return Array.isArray(k) ? k : [k];
    });
  }

  // ---------- Receitas do plano (AL01–AL18) ----------
  const VITAMINA = 'Coloque tudo no liquidificador e bata por cerca de 1 min. Com a fruta congelada (porcionada no domingo), ela fica geladinha sem gelo.';
  const SUCO = 'Bata as frutas com água no liquidificador e coe se quiser. Sem açúcar. Suco não substitui refeição.';
  const MARMITA = 'Leve em pote fechado, na geladeira ou na bolsa térmica com gelo reutilizável até a hora de comer.';
  const RECEITAS = {
    AL01: { nome: 'Vitamina de banana', kcal: 450, itens: ['250 ml de leite', '1 banana', '30 g de aveia', '15 g de pasta de amendoim'], passos: [VITAMINA] },
    AL02: { nome: 'Vitamina de abacate', kcal: 390, itens: ['250 ml de leite', '100 g de abacate', '20 g de aveia'], passos: [VITAMINA] },
    AL03: { nome: 'Vitamina de morango', kcal: 350, itens: ['250 ml de leite', '100 g de morango', '1 banana', '20 g de aveia'], passos: [VITAMINA] },
    AL04: { nome: 'Vitamina de mamão', kcal: 330, itens: ['250 ml de leite', '150 g de mamão', '30 g de aveia'], passos: [VITAMINA] },
    AL05: { nome: 'Vitamina de manga', kcal: 360, itens: ['250 ml de leite', '150 g de manga', '30 g de aveia'], passos: [VITAMINA] },
    AL06: { nome: 'Vitamina de banana e cacau', kcal: 390, itens: ['250 ml de leite', '1 banana', '30 g de aveia', '10 g de cacau'], passos: [VITAMINA] },
    AL07: { nome: 'Vitamina de banana e abacate', kcal: 480, itens: ['250 ml de leite', '1 banana', '100 g de abacate', '20 g de aveia'], passos: [VITAMINA] },
    AL08: { nome: 'Suco de laranja e acerola', itens: ['Laranja', 'Acerola', 'Água'], passos: [SUCO] },
    AL09: { nome: 'Suco de abacaxi e hortelã', itens: ['Abacaxi', 'Hortelã', 'Água'], passos: [SUCO] },
    AL10: { nome: 'Suco de laranja e cenoura', itens: ['Laranja', 'Cenoura', 'Água'], passos: [SUCO] },
    AL11: { nome: 'Sanduíche de frango', itens: ['pao', 'frangoDesfiado', 'tomate'], passos: ['Recheie o pão com o frango desfiado (feito no domingo) e rodelas de tomate.', MARMITA], base: ['frangoDesfiado'] },
    AL12: { nome: 'Sanduíche de ovo', itens: ['pao', '2 ovos'], passos: ['Faça os ovos mexidos, ou cozidos (10 min) e fatiados, e recheie o pão.', MARMITA] },
    AL13: { nome: 'Sanduíche de atum', itens: ['pao', 'atum', 'Cenoura ralada'], passos: ['Escorra o atum, misture com a cenoura ralada e recheie o pão.', MARMITA] },
    AL14: { nome: 'Sanduíche de carne', itens: ['pao', 'carneMoida'], passos: ['Recheie o pão com a carne moída refogada (feita no domingo).', MARMITA], base: ['carneMoida'] },
    AL15: { nome: 'Sanduíche de frango e queijo', itens: ['pao', 'frangoDesfiado', 'queijo'], passos: ['Recheie o pão com o frango desfiado e o queijo. Aquecido, o queijo derrete.', MARMITA], base: ['frangoDesfiado'] },
    AL16: { nome: 'Sanduíche de ovo e queijo', itens: ['pao', '1–2 ovos', 'queijo'], passos: ['Faça o ovo mexido ou frito, coloque no pão com o queijo por cima.', MARMITA] },
    AL17: { nome: 'Sanduíche de pasta de amendoim', itens: ['pao', 'pastaAmendoim', 'banana'], passos: ['Passe a pasta de amendoim no pão e coloque a banana em rodelas.'] },
    AL18: { nome: 'Sanduíche de queijo', itens: ['pao', 'queijo', 'tomate'], passos: ['Recheie o pão com o queijo e rodelas de tomate.', MARMITA] },
  };
  // Nomes do cardápio que são uma receita do plano
  const NOME_PARA_RECEITA = {
    'Vitamina de banana': 'AL01', 'Vitamina de banana e aveia': 'AL01',
    'Sanduíche de frango': 'AL11', 'Sanduíche de ovo': 'AL12', 'Sanduíche de atum': 'AL13', 'Sanduíche de carne': 'AL14',
    'Sanduíche de frango e queijo': 'AL15', 'Sanduíche de ovo e queijo': 'AL16', 'Sanduíche de queijo': 'AL18',
  };

  // ---------- Os outros pratos do cardápio (código fixo, para as imagens não trocarem) ----------
  const PRATOS = [
    'Pão, queijo e banana', 'Iogurte e aveia', 'Arroz, feijão, frango e cenoura', 'Macarrão com carne moída',
    'Tapioca e ovo', 'Banana e amendoim', 'Arroz, feijão, carne e couve', 'Batata, frango e brócolis',
    'Pão com queijo', 'Arroz, feijão, sardinha e tomate', 'Arroz e omelete', 'Pão, ovo e fruta',
    'Arroz, feijão, frango e abóbora', 'Macarrão com frango', 'Cuscuz e ovo', 'Iogurte e fruta',
    'Arroz, feijão, carne e salada', 'Arroz, peixe e legumes', 'Pão, queijo e leite', 'Banana e aveia',
    'Macarrão, carne e legumes', 'Arroz, feijão e ovos', 'Panqueca de banana', 'Arroz, feijão, carne assada e salada',
    'Purê de batata e frango', 'Pão, ovo e banana', 'Iogurte com granola', 'Arroz, feijão, frango e brócolis',
    'Macarrão à bolonhesa', 'Pão com pasta de amendoim', 'Arroz, feijão, carne e cenoura', 'Batata, ovos e legumes',
    'Tapioca e queijo', 'Iogurte e banana', 'Arroz, lentilha, sardinha e salada', 'Frango, arroz e abóbora',
    'Cuscuz e ovos', 'Iogurte com aveia', 'Arroz, feijão, frango e beterraba', 'Batata, peixe e legumes',
    'Pão e omelete', 'Frutas e amendoim', 'Macarrão, carne e salada', 'Arroz, feijão e omelete',
    'Panqueca e leite', 'Iogurte com frutas', 'Arroz, feijão, carne assada e legumes', 'Purê, frango e salada',
    'Iogurte, aveia e fruta', 'Arroz, feijão, carne e brócolis', 'Sanduíche de carne e queijo', 'Batata, carne moída e legumes',
    'Tapioca e ovos', 'Arroz, lentilha, sardinha e couve', 'Arroz, ovos e legumes', 'Pão, queijo e fruta',
    'Iogurte e granola', 'Arroz, feijão, carne e beterraba', 'Arroz, feijão, frango e salada', 'Arroz, peixe e brócolis',
    'Banana, aveia e leite', 'Arroz, feijão e frango', 'Batata, omelete e legumes', 'Iogurte e frutas',
  ];
  // Prato com receita feita à mão (os demais saem dos ingredientes do nome)
  const ESPECIAIS = {
    'Sanduíche de carne e queijo': { itens: ['pao', 'carneMoida', 'queijo'], passos: ['Recheie o pão com a carne moída refogada e o queijo. Aquecido, o queijo derrete.', MARMITA], base: ['carneMoida'] },
    'Pão com pasta de amendoim': { base: ['pao', 'pastaAmendoim'] },
  };
  // Códigos das fichas já recebidas (pratos sem ficha ainda ficam sem código)
  const CODIGO_FICHA = {
    'Arroz, feijão, frango e cenoura': 'AL24', 'Arroz, feijão, carne assada e salada': 'AL36',
    'Arroz, feijão, frango e brócolis': 'AL39', 'Arroz, feijão, carne assada e legumes': 'AL60',
    'Macarrão, carne e salada': 'AL69',
  };
  const PALAVRAS_VAZIAS = new Set(['com', 'e', 'de', 'do', 'da', 'a', 'o', 'ao', 'à']);
  const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Chave de comparação: "Macarrão com carne e salada" = "Macarrão, carne e salada"
  const chaveNome = (t) => slug(t).split('-').filter((w) => w && !PALAVRAS_VAZIAS.has(w)).join('-');
  const PRATO_DA_CHAVE = new Map(PRATOS.map((n) => [chaveNome(n), n]));

  // ---------- Cardápio: [café, lanche da manhã, almoço, lanche da tarde, jantar], segunda → domingo ----------
  const SEMANAS = [
    [ // Fase 1
      ['Pão, queijo e banana', 'Sanduíche de frango', 'Arroz, feijão, frango e cenoura', 'Iogurte e aveia', 'Macarrão com carne moída'],
      ['Tapioca e ovo', 'Sanduíche de queijo', 'Arroz, feijão, carne e couve', 'Banana e amendoim', 'Batata, frango e brócolis'],
      ['Vitamina de banana', 'Sanduíche de ovo', 'Arroz, feijão, sardinha e tomate', 'Pão com queijo', 'Arroz e omelete'],
      ['Pão, ovo e fruta', 'Iogurte e aveia', 'Arroz, feijão, frango e abóbora', 'Sanduíche de frango', 'Macarrão com frango'],
      ['Cuscuz e ovo', 'Sanduíche de atum', 'Arroz, feijão, carne e salada', 'Iogurte e fruta', 'Arroz, peixe e legumes'],
      ['Pão, queijo e leite', 'Sanduíche de frango', 'Macarrão, carne e legumes', 'Banana e aveia', 'Arroz, feijão e ovos'],
      ['Panqueca de banana', 'Iogurte e fruta', 'Arroz, feijão, carne assada e salada', 'Sanduíche de ovo', 'Purê de batata e frango'],
    ],
    [ // Fase 2
      ['Pão, ovo e banana', 'Sanduíche de frango e queijo', 'Arroz, feijão, frango e brócolis', 'Iogurte com granola', 'Macarrão à bolonhesa'],
      ['Vitamina de banana e aveia', 'Sanduíche de carne', 'Arroz, feijão, carne e cenoura', 'Pão com pasta de amendoim', 'Batata, ovos e legumes'],
      ['Tapioca e queijo', 'Sanduíche de ovo', 'Arroz, lentilha, sardinha e salada', 'Iogurte e banana', 'Frango, arroz e abóbora'],
      ['Pão, queijo e leite', 'Sanduíche de frango', 'Arroz, feijão, carne e couve', 'Panqueca de banana', 'Macarrão com frango'],
      ['Cuscuz e ovos', 'Sanduíche de atum', 'Arroz, feijão, frango e beterraba', 'Iogurte com aveia', 'Batata, peixe e legumes'],
      ['Pão e omelete', 'Sanduíche de queijo', 'Macarrão, carne e salada', 'Frutas e amendoim', 'Arroz, feijão e omelete'],
      ['Panqueca e leite', 'Iogurte com frutas', 'Arroz, feijão, carne assada e legumes', 'Sanduíche de frango', 'Purê, frango e salada'],
    ],
    [ // Fase 3
      ['Pão, ovo e banana', 'Sanduíche de frango e queijo', 'Arroz, feijão, carne e brócolis', 'Iogurte, aveia e fruta', 'Macarrão com frango'],
      ['Vitamina de banana', 'Sanduíche de carne e queijo', 'Arroz, feijão, frango e cenoura', 'Pão com pasta de amendoim', 'Batata, carne moída e legumes'],
      ['Tapioca e ovos', 'Sanduíche de atum', 'Arroz, lentilha, sardinha e couve', 'Panqueca de banana', 'Arroz, ovos e legumes'],
      ['Pão, queijo e fruta', 'Sanduíche de frango', 'Arroz, feijão, carne e beterraba', 'Iogurte e granola', 'Macarrão à bolonhesa'],
      ['Cuscuz e ovos', 'Sanduíche de ovo e queijo', 'Arroz, feijão, frango e salada', 'Banana, aveia e leite', 'Arroz, peixe e brócolis'],
      ['Pão e omelete', 'Sanduíche de carne', 'Macarrão, carne e legumes', 'Frutas e amendoim', 'Arroz, feijão e frango'],
      ['Panqueca e leite', 'Iogurte e frutas', 'Arroz, feijão, carne assada e salada', 'Sanduíche de frango', 'Batata, omelete e legumes'],
    ],
  ];
  const ORDEM = ['cafe', 'lanche-manha', 'almoco', 'lanche-tarde', 'jantar'];
  // Vitamina noturna: a mesma nas 3 fases (segunda → domingo)
  const VITAMINA_DA_SEMANA = ['AL01', 'AL02', 'AL03', 'AL04', 'AL05', 'AL06', 'AL07'];

  // ---------- Datas ----------
  const meiaNoite = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const inicio = () => { const [a, m, d] = INICIO.split('-').map(Number); return new Date(a, m - 1, d); };
  // Dia 1 = 07/12. Antes disso: 0 ou negativo
  const diaDoPrograma = (data = new Date()) => Math.round((meiaNoite(data) - inicio()) / 86400000) + 1;
  // Antes de começar, mostra a Fase 1; depois do dia 90, continua na Fase 3
  const faseDoDia = (dia) => (dia <= 30 ? 1 : dia <= 60 ? 2 : 3);

  // ---------- Receita completa de um prato ----------
  function receita(nome, fase = 1) {
    const f = Math.min(Math.max(fase, 1), 3) - 1;
    const doPlano = RECEITAS[NOME_PARA_RECEITA[nome]] || Object.values(RECEITAS).find((r) => r.nome === nome);
    const codigo = codigoDe(nome);
    const especial = ESPECIAIS[nome] || doPlano;
    // Receita fixa (vitaminas, sucos, sanduíches): os ingredientes já vêm com a quantidade
    if (especial && especial.itens) {
      const passos = [...especial.passos];
      // Quando o sanduíche usa algo preparado antes (frango desfiado, carne moída), mostra como fazer
      for (const k of especial.base || []) passos.unshift(`${ING[k].nome}: ${ING[k].preparo}`);
      return { codigo, chave: chaveImagemPrato(nome), nome, kcal: especial.kcal || null, ingredientes: especial.itens.map((t) => (ING[t] ? { nome: ING[t].nome, qtd: ING[t].qtd[f] } : { nome: t, qtd: '' })), passos };
    }
    const chaves = especial && especial.base ? especial.base : ingredientesDoNome(nome);
    const ingredientes = chaves.map((k) => ({ nome: ING[k].nome, qtd: ING[k].qtd[f] }));
    const passos = chaves.map((k) => `${ING[k].nome}: ${ING[k].preparo}`);
    if (chaves.length > 1) passos.push('Monte o prato com as quantidades da lista acima.');
    return { codigo, chave: chaveImagemPrato(nome), nome, kcal: null, ingredientes, passos };
  }

  // ---------- O dia ----------
  function doDia(data = new Date()) {
    const dia = diaDoPrograma(data);
    const fase = faseDoDia(dia);
    const semana = (data.getDay() + 6) % 7; // 0 = segunda … 6 = domingo
    const pratos = SEMANAS[fase - 1][semana];
    return REFEICOES.map((r) => {
      const nome = r.chave === 'ceia' ? RECEITAS[VITAMINA_DA_SEMANA[semana]].nome : pratos[ORDEM.indexOf(r.chave)];
      return { ...r, planejados: [{ nome, codigo: codigoDe(nome), peso: 0, chave: `${r.chave}--${slug(nome)}` }] };
    });
  }

  // Fase, dia e missão (para o cabeçalho e o banner)
  function situacao(data = new Date()) {
    const dia = diaDoPrograma(data);
    const fase = FASES[faseDoDia(dia) - 1];
    const missao = fase.numero === 1 && dia >= 1 ? MISSOES.find((m) => dia <= m.ate).texto : '';
    let texto;
    if (dia < 1) { const [, m, d] = INICIO.split('-'); texto = `O plano começa em ${d}/${m} (segunda). Já dá para seguir o cardápio da Fase 1.`; }
    else if (dia > TOTAL_DIAS) texto = `Os 90 dias acabaram 🎉 Seguindo o cardápio da Fase 3.`;
    else texto = `Dia ${dia} de ${TOTAL_DIAS} · Fase ${fase.numero} — ${fase.nome}`;
    return { dia, fase: fase.numero, nomeFase: fase.nome, objetivo: fase.objetivo, missao, texto };
  }

  // ---------- Códigos e imagens ----------
  const codigoDoPlano = (nome) => NOME_PARA_RECEITA[nome] || Object.keys(RECEITAS).find((k) => RECEITAS[k].nome === nome) || '';
  function codigoDe(nome) {
    const doPlano = codigoDoPlano(nome);
    if (doPlano) return doPlano;
    return CODIGO_FICHA[nome] || '';
  }
  // AL01–AL18: "al-AL01". Outros pratos: pelo nome ("al-arroz-feijao-frango-cenoura")
  function chaveImagemPrato(nome) {
    const doPlano = codigoDoPlano(nome);
    return doPlano ? `${PREFIXO_IMAGEM}-${doPlano}` : `${PREFIXO_IMAGEM}-${chaveNome(nome)}`;
  }
  const chaveImagem = (codigo) => `${PREFIXO_IMAGEM}-${codigo}`;
  // Tudo que pode ter imagem (para a grade em Configurações)
  function itensImagem() {
    return [
      ...Object.keys(RECEITAS).map((c) => ({ chave: chaveImagem(c), codigo: c, nome: RECEITAS[c].nome })),
      ...PRATOS.map((n) => ({ chave: chaveImagemPrato(n), codigo: codigoDe(n), nome: n })),
    ];
  }
  // Nome do arquivo → onde a imagem vai. "AL24_Arroz_feijao_frango_e_cenoura.png"
  //   { chave, codigo, nome } se for do cardápio; { chave, codigo, nome, foraDoCardapio: true } se não for
  function casarArquivo(arquivo) {
    const base = arquivo.replace(/\.[a-z0-9]+$/i, '');
    const m = base.match(/^\s*AL\s*-?\s*(\d{1,3})/i);
    const codigo = m ? `AL${m[1].padStart(2, '0')}` : '';
    if (codigo && RECEITAS[codigo]) return { chave: chaveImagem(codigo), codigo, nome: RECEITAS[codigo].nome };
    const resto = base.replace(/^\s*AL\s*-?\s*\d{1,3}[\s_-]*/i, '').replace(/_/g, ' ');
    const k = chaveNome(resto);
    if (!k) return null;
    const prato = PRATO_DA_CHAVE.get(k);
    if (prato) return { chave: chaveImagemPrato(prato), codigo, nome: prato };
    if (!codigo) return null; // sem código e sem prato do cardápio: não sei o que é
    return { chave: `${PREFIXO_IMAGEM}-${k}`, codigo, nome: resto, foraDoCardapio: true };
  }
  const nomeRefeicao = (chave) => (REFEICOES.find((r) => r.chave === chave) || {}).nome || chave;
  const temCardapio = () => true;

  return { doDia, receita, situacao, itensImagem, casarArquivo, chaveImagem, chaveImagemPrato, nomeRefeicao, temCardapio, REFEICOES, INICIO, TOTAL_DIAS, _ingredientesDoNome: ingredientesDoNome, _PRATOS: PRATOS, _SEMANAS: SEMANAS };
})();
