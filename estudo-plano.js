// =====================================================
// PEÇA 0.2 — A GRADE DE ESTUDOS (formação pessoal, 10 matérias, 83 conteúdos)
// O app olha o dia da semana e mostra as matérias daquele dia.
// Diferente do treino, o ✓ NÃO zera: conteúdo estudado continua estudado.
// Cada conteúdo tem um id fixo (matéria + nome), então dá para mudar a
// ordem da lista sem perder o que já foi marcado.
// Para mudar a grade, é só mudar este arquivo.
// =====================================================

const EstudoPlano = (() => {
  const MATERIAS = {
    ingles: { nome: 'Inglês', objetivo: 'Dominar um idioma que amplia seu acesso ao conhecimento e às oportunidades.', conteudos: ['Vocabulário cotidiano', 'Gramática fundamental', 'Construção de frases', 'Compreensão auditiva (Listening)', 'Leitura e interpretação (Reading)', 'Escrita (Writing)', 'Conversação e pronúncia (Speaking)', 'Inglês empresarial e tecnológico'] },
    psicologia: { nome: 'Psicologia', objetivo: 'Compreender a mente e o comportamento humano.', conteudos: ['Fundamentos da psicologia', 'Psicologia comportamental', 'Psicologia cognitiva', 'Emoções e inteligência emocional', 'Motivação humana', 'Vieses cognitivos', 'Psicologia social', 'Personalidade e relações interpessoais'] },
    economia: { nome: 'Economia', objetivo: 'Compreender o funcionamento do mercado e da sociedade econômica.', conteudos: ['Fundamentos da economia', 'Oferta e demanda', 'Microeconomia', 'Macroeconomia', 'Inflação e poder de compra', 'Política monetária e fiscal', 'Sistemas econômicos', 'Economia internacional'] },
    financas: { nome: 'Finanças', objetivo: 'Aprender a administrar, proteger e multiplicar capital.', conteudos: ['Finanças pessoais', 'Matemática financeira', 'Juros simples e compostos', 'Crédito e endividamento', 'Fluxo de caixa', 'Investimentos em renda fixa', 'Investimentos em renda variável', 'Gestão de patrimônio e riscos'] },
    administracao: { nome: 'Administração empresarial', objetivo: 'Desenvolver capacidade para construir e administrar uma empresa.', conteudos: ['Fundamentos da administração', 'Modelos de negócio', 'Gestão de custos e precificação', 'Gestão de estoque e logística', 'Gestão de processos', 'Contabilidade empresarial', 'Marketing e vendas', 'Empreendedorismo e gestão estratégica'] },
    programacao: { nome: 'Programação e automação', objetivo: 'Construir soluções tecnológicas para problemas reais.', conteudos: ['Lógica de programação', 'Algoritmos e estruturas de dados', 'Python', 'HTML, CSS e JavaScript', 'Bancos de dados e SQL', 'APIs e integrações', 'Git e GitHub', 'Inteligência artificial e automação de processos', 'Arquitetura e publicação de sistemas'] },
    dados: { nome: 'Análise de dados', objetivo: 'Transformar informações em decisões fundamentadas.', conteudos: ['Estatística descritiva', 'Probabilidade', 'Planilhas e fórmulas avançadas', 'Tratamento e organização de dados', 'Indicadores de desempenho (KPIs)', 'Visualização de dados', 'Business Intelligence (BI)', 'Análise preditiva'] },
    ciber: { nome: 'Cibersegurança', objetivo: 'Compreender, identificar e prevenir riscos tecnológicos.', conteudos: ['Sistemas operacionais', 'Redes de computadores', 'Protocolos de comunicação', 'Fundamentos da segurança da informação', 'Criptografia', 'Engenharia social', 'Vulnerabilidades e ataques cibernéticos', 'Testes de segurança em ambientes autorizados', 'Defesa e resposta a incidentes'] },
    comunicacao: { nome: 'Comunicação e liderança', objetivo: 'Desenvolver capacidade de influenciar, negociar e liderar.', conteudos: ['Comunicação verbal', 'Comunicação não verbal', 'Oratória', 'Argumentação e retórica', 'Persuasão ética', 'Técnicas de negociação', 'Gestão de conflitos', 'Liderança e gestão de equipes'] },
    estrategia: { nome: 'Estratégia', objetivo: 'Desenvolver capacidade de interpretar cenários e tomar decisões.', conteudos: ['Lógica e pensamento crítico', 'Teoria dos jogos', 'Teoria da decisão', 'Análise de cenários', 'Gestão de riscos', 'Estratégia competitiva', 'Geopolítica', 'Pensamento sistêmico', 'Planejamento estratégico'] },
  };
  const ORDEM = Object.keys(MATERIAS);

  // Inglês todo dia + as duas matérias do dia (índice 0 = domingo)
  const SEMANA = [
    ['psicologia', 'estrategia'],
    ['economia', 'financas'],
    ['programacao', 'ciber'],
    ['administracao', 'dados'],
    ['psicologia', 'comunicacao'],
    ['programacao', 'dados'],
    ['administracao', 'estrategia'],
  ];
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

  function materia(chave) {
    const m = MATERIAS[chave];
    return { chave, nome: m.nome, objetivo: m.objetivo, conteudos: m.conteudos.map((nome) => ({ id: `estudo-${chave}-${slug(nome)}`, nome })) };
  }
  function doDia(data = new Date()) {
    return { dia: DIAS[data.getDay()], materias: ['ingles', ...SEMANA[data.getDay()]].map(materia) };
  }
  const todas = () => ORDEM.map(materia);
  const totalConteudos = () => ORDEM.reduce((s, k) => s + MATERIAS[k].conteudos.length, 0);

  return { doDia, todas, totalConteudos };
})();
