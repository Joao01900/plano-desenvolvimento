// =====================================================
// A GRADE DE ESTUDOS — formação de 90 aulas em 15 semanas
// 8 módulos (do pensamento computacional à Ciência de Dados e ao Argus).
// Segunda a sábado: 1 aula nova por dia, seguindo o calendário.
// Domingo: revisão da semana + simulado de 10 questões.
// Começa na segunda 07/12/2026.
// O ✓ NÃO zera: aula concluída continua concluída. Cada aula tem id fixo
// ("estudo-aula-17"), então dá para mudar o calendário sem perder as marcações.
// Para mudar a grade, é só mudar este arquivo.
// =====================================================

const EstudoPlano = (() => {
  const INICIO = '2026-12-07';
  const SEMANAS = 15;

  const MODULOS = [
    { chave: 'm1', nome: 'Pensamento Computacional', objetivo: 'Aprender a estruturar e resolver problemas.', de: 1, ate: 8,
      projeto: 'Construir um algoritmo para identificar divergências de estoque no supermercado.' },
    { chave: 'm2', nome: 'Conceitos de Computação', objetivo: 'Compreender como o computador funciona.', de: 9, ate: 16,
      projeto: 'Mapear a arquitetura do seu computador e compreender a função de cada componente.' },
    { chave: 'm3', nome: 'Práticas de Programação', objetivo: 'Aprender a desenvolver soluções utilizando Python.', de: 17, ate: 36,
      projeto: 'Desenvolver um sistema em Python que receba informações de produtos, calcule margens e identifique inconsistências.' },
    { chave: 'm4', nome: 'Sistemas Operacionais', objetivo: 'Compreender e controlar o ambiente computacional.', de: 37, ate: 44,
      projeto: 'Criar scripts para automatizar tarefas no computador.' },
    { chave: 'm5', nome: 'Infraestrutura de TI', objetivo: 'Aprender como sistemas são conectados e disponibilizados.', de: 45, ate: 54,
      projeto: 'Publicar uma aplicação utilizando GitHub, Cloudflare Workers e um banco de dados.' },
    { chave: 'm6', nome: 'Ciência de Dados', objetivo: 'Aprender a transformar informações em decisões.', de: 55, ate: 74,
      projeto: 'Desenvolver uma análise de vendas, faturamento, estoque e perdas, incluindo uma previsão de demanda.' },
    { chave: 'm7', nome: 'Fundamentos da Administração', objetivo: 'Desenvolver conhecimento empresarial e gerencial.', de: 75, ate: 84,
      projeto: 'Desenvolver um painel gerencial para acompanhar o desempenho de uma empresa.' },
    { chave: 'm8', nome: 'Projeto Integrador', objetivo: 'Unificar os conhecimentos adquiridos.', de: 85, ate: 90,
      projeto: 'Desenvolver uma primeira versão funcional do Argus, integrando coleta, processamento, análise e apresentação de informações empresariais.' },
  ];

  const AULAS = [null, // índice = número da aula
    // Módulo 1 — Pensamento Computacional
    'Introdução ao pensamento computacional', 'Lógica e raciocínio computacional', 'Decomposição de problemas', 'Reconhecimento de padrões',
    'Abstração e representação de problemas', 'Algoritmos e pseudocódigo', 'Fluxogramas e árvores de decisão', 'Resolução prática de problemas computacionais',
    // Módulo 2 — Conceitos de Computação
    'História e fundamentos da computação', 'Hardware e software', 'Arquitetura de computadores', 'Processadores e ciclos de instrução',
    'Memória RAM, cache e armazenamento', 'Sistema binário e hexadecimal', 'Representação digital de informações', 'Comunicação entre componentes computacionais',
    // Módulo 3 — Práticas de Programação
    'Introdução ao Python e ambiente de desenvolvimento', 'Variáveis, constantes e tipos de dados', 'Operadores aritméticos', 'Operadores relacionais e lógicos',
    'Entrada e saída de dados', 'Estruturas condicionais: if, elif e else', 'Condicionais compostas e aninhadas', 'Estruturas de repetição: while',
    'Estruturas de repetição: for', 'Strings e manipulação de textos', 'Listas e tuplas', 'Dicionários e conjuntos',
    'Funções, parâmetros e retornos', 'Escopo de variáveis e funções compostas', 'Tratamento de erros e exceções', 'Manipulação de arquivos CSV, TXT e JSON',
    'Bibliotecas, módulos e ambientes virtuais', 'Programação orientada a objetos', 'Depuração, testes e organização de código', 'Desenvolvimento de um programa completo',
    // Módulo 4 — Sistemas Operacionais
    'Fundamentos dos sistemas operacionais', 'Kernel e chamadas de sistema', 'Processos, threads e escalonamento', 'Gerenciamento de memória',
    'Paginação, segmentação e memória virtual', 'Concorrência, sincronização e deadlocks', 'Sistemas de arquivos e permissões', 'Windows, Linux, PowerShell e terminal',
    // Módulo 5 — Infraestrutura de TI
    'Fundamentos de infraestrutura de TI', 'Redes de computadores e modelo TCP/IP', 'Endereçamento IP, portas e DNS', 'HTTP, HTTPS e comunicação cliente-servidor',
    'Servidores e hospedagem', 'Computação em nuvem e arquitetura serverless', 'Virtualização e contêineres', 'Bancos de dados e arquitetura de armazenamento',
    'Segurança da informação, autenticação e backup', 'Git, GitHub, APIs e publicação de aplicações',
    // Módulo 6 — Ciência de Dados
    'Fundamentos da Ciência de Dados', 'Tipos de dados e variáveis', 'População, amostra e coleta de dados', 'Média, mediana e moda',
    'Variância, amplitude e desvio padrão', 'Probabilidade e distribuições', 'Correlação e causalidade', 'Bancos de dados relacionais',
    'SQL: SELECT, WHERE e ORDER BY', 'SQL: JOIN, GROUP BY e agregações', 'Introdução ao NumPy', 'Introdução ao Pandas',
    'Limpeza e tratamento de dados', 'Análise exploratória de dados', 'Visualização de dados e gráficos', 'Análise descritiva e diagnóstica',
    'Análise preditiva e prescritiva', 'Machine Learning: aprendizagem supervisionada e não supervisionada', 'Regressão, classificação e avaliação de modelos', 'Desenvolvimento de uma análise de dados completa',
    // Módulo 7 — Fundamentos da Administração
    'Fundamentos e teorias da administração', 'Planejamento, organização, direção e controle', 'Planejamento estratégico e análise SWOT', 'Gestão de processos empresariais',
    'Produtividade, eficiência e eficácia', 'Gestão financeira e fluxo de caixa', 'Custos, margem, lucro e rentabilidade', 'Gestão de estoque e operações',
    'Indicadores de desempenho e tomada de decisão', 'Gestão de projetos e modelos de negócios',
    // Módulo 8 — Projeto Integrador
    'Ferramentas Low Code e No Code', 'Identificação de problemas e levantamento de requisitos', 'Modelagem de sistemas e bancos de dados', 'Integração de APIs e automação de processos',
    'Desenvolvimento de dashboards e construção de MVP', 'Testes, documentação, publicação e apresentação',
  ];

  // Calendário: semana → aulas de segunda a sábado
  const CALENDARIO = [
    [17, 55, 1, 18, 37, 75], [19, 56, 2, 57, 38, 76], [20, 58, 3, 21, 39, 77], [22, 59, 4, 60, 40, 78], [23, 61, 5, 24, 41, 79],
    [25, 62, 6, 63, 42, 80], [26, 64, 7, 27, 43, 81], [28, 65, 8, 66, 44, 82], [29, 67, 9, 30, 45, 83], [31, 68, 10, 69, 46, 84],
    [32, 70, 11, 12, 47, 85], [33, 71, 13, 48, 49, 86], [34, 72, 14, 50, 51, 87], [35, 73, 15, 52, 53, 88], [36, 74, 16, 89, 54, 90],
  ];
  // Grade semanal fixa: seg Programação · ter Ciência de Dados · qua Fundamentos da Computação ·
  // qui Programação e Ciência de Dados · sex Sistemas Operacionais e Infraestrutura ·
  // sáb Administração e Projeto Integrador · dom Revisão (o calendário abaixo já segue essa grade)
  const FASES = [
    { ate: 4, nome: 'Fase 1 — Fundamentação' }, { ate: 8, nome: 'Fase 2 — Desenvolvimento' },
    { ate: 12, nome: 'Fase 3 — Aplicação' }, { ate: 15, nome: 'Fase 4 — Integração' },
  ];
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  const TOTAL = AULAS.length - 1; // 90
  const modulo = (n) => MODULOS.find((m) => n >= m.de && n <= m.ate);
  const aula = (n) => ({ id: `estudo-aula-${n}`, numero: n, nome: `Aula ${String(n).padStart(2, '0')} — ${AULAS[n]}`, modulo: modulo(n).nome });
  const faseDaSemana = (s) => FASES.find((f) => s <= f.ate).nome;

  // ---------- Datas ----------
  const meiaNoite = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const inicio = () => { const [a, m, d] = INICIO.split('-').map(Number); return new Date(a, m - 1, d); };
  const dataCurta = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const somaDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  // Semana da formação (1 a 15). Domingo pertence à semana que acabou de terminar.
  function semanaDe(data) {
    const dias = Math.round((meiaNoite(data) - inicio()) / 86400000);
    return Math.floor(dias / 7) + 1;
  }

  // ---------- O dia ----------
  // Devolve { dia, titulo, resumo, semana, materias:[{ chave, nome, objetivo, conteudos }] }
  // (o formato de "matérias" é o mesmo da tela, então a tela não muda)
  function doDia(data = new Date()) {
    const dsem = data.getDay();
    const dia = DIAS[dsem];
    const semana = semanaDe(data);

    // Antes do início: mostra a primeira semana
    if (semana < 1) {
      const conteudos = CALENDARIO[0].map(aula);
      return {
        dia, semana: 0, resumo: `Começa em ${dataCurta(inicio())}: ${conteudos[0].nome}`,
        titulo: `A formação começa na segunda, ${dataCurta(inicio())}`,
        materias: [{ chave: 'hoje', nome: 'Semana 1 (prévia)', objetivo: 'Já dá para adiantar: as aulas marcadas continuam marcadas.', conteudos }],
      };
    }
    // Depois da semana 15
    if (semana > SEMANAS) {
      const pend = [];
      for (let n = 1; n <= TOTAL; n++) pend.push(aula(n));
      return {
        dia, semana, resumo: 'Formação concluída — revise o que faltou',
        titulo: 'As 15 semanas terminaram 🎉',
        materias: [{ chave: 'hoje', nome: 'Todas as aulas', objetivo: 'Termine as aulas pendentes antes de dar a formação por concluída.', conteudos: pend }],
      };
    }
    const fase = faseDaSemana(semana);
    // Domingo: revisão das 6 aulas da semana + simulado
    if (dsem === 0) {
      const conteudos = CALENDARIO[semana - 1].map(aula);
      conteudos.push({ id: `estudo-simulado-${semana}`, numero: 0, nome: `Simulado da semana ${semana} (10 questões)`, modulo: 'Revisão', simulado: true });
      return {
        dia, semana, resumo: `Revisão e simulado da semana ${semana}`,
        titulo: `Domingo · Revisão da semana ${semana} de ${SEMANAS} — ${fase}`,
        materias: [{ chave: 'hoje', nome: `Revisão da semana ${semana}`, conteudos,
          objetivo: 'Simulado de 10 questões. Abaixo de 70%: revise o que errou. 70–89%: avance e guarde os erros. 90% ou mais: avance.' }],
      };
    }
    const n = CALENDARIO[semana - 1][dsem - 1];
    const a = aula(n);
    const m = modulo(n);
    return {
      dia, semana, resumo: a.nome,
      titulo: `${dia} · Semana ${semana} de ${SEMANAS} — ${fase}`,
      materias: [{ chave: 'hoje', nome: `Módulo ${m.chave.slice(1)} — ${m.nome}`, objetivo: `${m.objetivo} Projeto do módulo: ${m.projeto}`, conteudos: [a] }],
    };
  }

  // Os 8 módulos com as aulas em ordem (aba "Todos os módulos")
  function todas() {
    return MODULOS.map((m) => {
      const conteudos = [];
      for (let n = m.de; n <= m.ate; n++) conteudos.push(aula(n));
      return { chave: m.chave, nome: `Módulo ${m.chave.slice(1)} — ${m.nome}`, objetivo: `${m.objetivo} Projeto prático: ${m.projeto}`, conteudos };
    });
  }
  const totalConteudos = () => TOTAL;

  // Quando cada aula cai no calendário (para mostrar a data prevista)
  function dataPrevista(n) {
    for (let s = 0; s < CALENDARIO.length; s++) {
      const i = CALENDARIO[s].indexOf(n);
      if (i >= 0) return somaDias(inicio(), s * 7 + i);
    }
    return null;
  }

  return { doDia, todas, totalConteudos, dataPrevista, INICIO, SEMANAS, _CALENDARIO: CALENDARIO, _AULAS: AULAS, _MODULOS: MODULOS };
})();
