// =====================================================
// PEÇA 0 — O TREINO (Treinamento Barou — 90 dias)
// Agora: FASE 1 (dias 1 a 30) — readaptação, corpo inteiro.
//   SEG A · TER Mob. · QUA B · QUI Mob. · SEX A · SÁB Mob. · DOM Descanso
//   Semanas ímpares: A/B/A. Semanas pares: B/A/B.
// O app olha a data e mostra o treino do dia; à meia-noite já troca.
// Contador: cada dia com pelo menos 1 ✓ desde o início conta 1 treino.
// A fase fecha com 30 treinos.
// Cada exercício tem um CÓDIGO (EX01…EX40), e a imagem é ligada a ele.
// As imagens deste plano ficam em "tb-EX01" (as do plano antigo, que
// usavam os mesmos códigos para outros exercícios, ficam guardadas em
// "ex-EX01" e não aparecem mais).
// Para mudar o treino, é só mudar este arquivo.
// =====================================================

const TreinoPlano = (() => {
  const INICIO = '2026-12-07';   // Dia 1 da Fase 1 (uma segunda-feira)
  const META = 30;               // treinos para fechar a Fase 1
  const PREFIXO_IMAGEM = 'tb';

  // Os 40 exercícios do programa (as fases 2 e 3 usam os outros códigos)
  const EXERCICIOS = {
    EX01: 'Leg press 45°', EX02: 'Supino reto na máquina', EX03: 'Puxada frontal', EX04: 'Mesa flexora',
    EX05: 'Elevação lateral', EX06: 'Rosca direta', EX07: 'Panturrilha em pé', EX08: 'Prancha abdominal',
    EX09: 'Agachamento no Smith', EX10: 'Supino inclinado com halteres', EX11: 'Remada baixa', EX12: 'Cadeira flexora',
    EX13: 'Desenvolvimento de ombros', EX14: 'Tríceps na polia', EX15: 'Panturrilha sentada', EX16: 'Abdominal tradicional',
    EX17: 'Supino reto com halteres', EX18: 'Flexão de punho', EX19: 'Cadeira extensora', EX20: 'Remada unilateral',
    EX21: 'Puxada com pegada neutra', EX22: 'Face pull', EX23: 'Rosca martelo', EX24: 'Tríceps com corda',
    EX25: 'Levantamento terra romeno com halteres', EX26: 'Elevação pélvica', EX27: 'Afundo com apoio', EX28: 'Elevação de joelhos deitado',
    EX29: 'Crucifixo na máquina', EX30: 'Caminhada do fazendeiro', EX31: 'Prancha lateral',
    EX32: 'Mobilidade cervical suave', EX33: 'Rotação dos ombros', EX34: 'Gato-vaca', EX35: 'Rotação torácica',
    EX36: 'Alongamento dos flexores do quadril', EX37: 'Alongamento posterior da coxa', EX38: 'Mobilidade de tornozelo',
    EX39: 'Alongamento de antebraço', EX40: 'Apertar toalha',
  };

  const FICHAS = {
    A: { nome: 'Treino A — Corpo inteiro', info: 'Academia · 05h30–06h30', exercicios: ['EX01', 'EX02', 'EX03', 'EX04', 'EX05', 'EX06', 'EX07', 'EX08'] },
    B: { nome: 'Treino B — Corpo inteiro', info: 'Academia · 05h30–06h30', exercicios: ['EX09', 'EX10', 'EX11', 'EX12', 'EX13', 'EX14', 'EX15', 'EX16'] },
    M: { nome: 'Mobilidade e pegada', info: 'Casa · 10–15 min', exercicios: ['EX32', 'EX33', 'EX34', 'EX35', 'EX36', 'EX37', 'EX38', 'EX39', 'EX40'] },
    R: { nome: 'Descanso', info: 'Mobilidade opcional', exercicios: ['EX32', 'EX33', 'EX34', 'EX35', 'EX36', 'EX37', 'EX38', 'EX39', 'EX40'] },
  };

  // Dicas da Fase 1 conforme o dia
  const PROGRESSAO = [
    [1, 7, 'Duas séries por exercício, cargas leves'],
    [8, 14, 'Melhorar a execução e a amplitude'],
    [15, 21, 'Introduzir a terceira série onde indicada'],
    [22, 30, 'Aumentar as cargas quando estiver preparado'],
  ];

  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const inicio = () => { const p = INICIO.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  // Dia do programa: 1 no INICIO (pode ser 0 ou negativo antes de começar)
  const diaDoPrograma = (data = new Date()) => Math.round((meiaNoite(data) - inicio()) / 86400000) + 1;

  function fichaDoDia(data) {
    const semana = Math.floor((diaDoPrograma(data) - 1) / 7);
    const par = ((semana % 2) + 2) % 2 === 1; // semanas pares (2ª, 4ª…) invertem: B/A/B
    switch (data.getDay()) {
      case 1: case 5: return par ? 'B' : 'A';
      case 3: return par ? 'A' : 'B';
      case 0: return 'R';
      default: return 'M';
    }
  }

  // O treino de hoje, já com nome e código de cada exercício
  function doDia(data = new Date()) {
    const letra = fichaDoDia(data);
    const f = FICHAS[letra];
    const dia = diaDoPrograma(data);
    const dica = letra === 'A' || letra === 'B' ? (PROGRESSAO.find(([a, b]) => dia >= a && dia <= b) || [])[2] : '';
    return {
      dia: DIAS[data.getDay()],
      letra,
      nome: f.nome,
      info: [f.info, dica].filter(Boolean).join(' · '),
      diaDoPrograma: dia,
      exercicios: f.exercicios.map((c) => ({ chave: c, codigos: [c], codigoImagem: c, nome: EXERCICIOS[c] })),
    };
  }

  const codigos = () => Object.keys(EXERCICIOS);
  const nome = (codigo) => EXERCICIOS[codigo];
  const chaveImagem = (codigo) => `${PREFIXO_IMAGEM}-${codigo}`;

  return { doDia, codigos, nome, chaveImagem, INICIO, META, diaDoPrograma };
})();
