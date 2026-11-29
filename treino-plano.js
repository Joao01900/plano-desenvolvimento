// =====================================================
// PEÇA 0 — O TREINO DA SEMANA (Treinamento Barou)
// O app olha o dia da semana e mostra o treino daquele dia.
// Não precisa de servidor para trocar: à meia-noite já é o treino novo.
// Cada exercício tem um CÓDIGO (EX01, EX02…). A imagem do exercício
// é ligada ao código, então o mesmo exercício usa a mesma imagem em
// todos os dias em que aparece.
// Para mudar o treino, é só mudar este arquivo.
// =====================================================

const TreinoPlano = (() => {
  const EXERCICIOS = {
    EX01: 'Polichinelo sem salto',
    EX02: 'Agachamento livre',
    EX03: 'Flexão de braço',
    EX04: 'Prancha com toque no ombro',
    EX05: 'Barra fixa',
    EX06: 'Barra negativa',
    EX07: 'Paralelas',
    EX08: 'Prancha abdominal',
    EX09: 'Suspensão na barra',
    EX10: 'Abdominal tradicional',
    EX11: 'Superman',
    EX12: 'Prancha lateral',
    EX13: 'Supino reto com barra',
    EX14: 'Desenvolvimento com halteres',
    EX15: 'Elevação lateral',
    EX16: 'Rosca direta',
    EX17: 'Rosca de punho',
    EX18: 'Tríceps na corda',
    EX19: 'Puxada frontal',
    EX20: 'Remada baixa',
    EX21: 'Face pull',
    EX22: 'Leg press',
    EX23: 'Cadeira extensora',
    EX24: 'Cadeira flexora',
    EX25: 'Panturrilha na máquina',
    EX26: 'Apertar toalha',
    EX27: 'Flexão de punho com garrafa',
  };

  // Um exercício pode ter duas opções ("Barra fixa ou negativa"):
  // os dois códigos ficam juntos e a imagem usada é a do primeiro.
  // Índice 0 = domingo (igual ao relógio do celular).
  const SEMANA = [
    { nome: 'Condicionamento físico', info: 'Casa · 20–25 min · Leve', exercicios: [['EX01'], ['EX02'], ['EX03'], ['EX04']] },
    { nome: 'Força corporal e pegada', info: 'Casa ou parque · 25–35 min · Moderado', exercicios: [['EX05', 'EX06'], ['EX07', 'EX03'], ['EX08'], ['EX09']] },
    { nome: 'Push', info: 'Academia · 40–50 min · Peito, ombros e tríceps', exercicios: [['EX13'], ['EX14'], ['EX15'], ['EX18'], ['EX08']] },
    { nome: 'Pull', info: 'Academia · 40–50 min · Costas, bíceps e antebraços', exercicios: [['EX19'], ['EX20'], ['EX21'], ['EX16'], ['EX17']] },
    { nome: 'Pernas e abdômen', info: 'Academia · 40–50 min · Moderado', exercicios: [['EX22'], ['EX23'], ['EX24'], ['EX25'], ['EX10']] },
    { nome: 'Full Body', info: 'Academia · 25–35 min · Circuito, 3 voltas', exercicios: [['EX22'], ['EX20'], ['EX14'], ['EX08']] },
    { nome: 'Recuperação, postura e pegada', info: 'Casa · 20–25 min · Leve', exercicios: [['EX11'], ['EX12'], ['EX26'], ['EX27']] },
  ];
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  // O treino de hoje, já com nome e código de cada exercício
  function doDia(data = new Date()) {
    const d = SEMANA[data.getDay()];
    return {
      dia: DIAS[data.getDay()],
      nome: d.nome,
      info: d.info,
      exercicios: d.exercicios.map((codigos) => ({
        chave: codigos.join('-'),
        codigos,
        codigoImagem: codigos[0],
        nome: codigos.map((c) => EXERCICIOS[c]).join(' ou '),
      })),
    };
  }

  const codigos = () => Object.keys(EXERCICIOS);
  const nome = (codigo) => EXERCICIOS[codigo];

  return { doDia, codigos, nome };
})();
