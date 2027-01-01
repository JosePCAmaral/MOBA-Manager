import type { Atributo, Posicao } from '../tipos'

/** Todos os números de balanceamento do motor ficam neste arquivo. */

/** Peso de cada atributo no over, em %. Cada linha soma 100. */
export const PESOS_OVER: Record<Posicao, Record<Atributo, number>> = {
  topo: { rota: 20, farm: 14, mecanica: 16, teamfight: 14, macro: 12, comunicacao: 8, consistencia: 8, pressao: 8 },
  cacador: { rota: 6, farm: 8, mecanica: 14, teamfight: 16, macro: 24, comunicacao: 16, consistencia: 8, pressao: 8 },
  meio: { rota: 16, farm: 14, mecanica: 20, teamfight: 14, macro: 12, comunicacao: 8, consistencia: 8, pressao: 8 },
  atirador: { rota: 14, farm: 20, mecanica: 18, teamfight: 20, macro: 6, comunicacao: 6, consistencia: 8, pressao: 8 },
  suporte: { rota: 12, farm: 2, mecanica: 12, teamfight: 18, macro: 20, comunicacao: 20, consistencia: 8, pressao: 8 },
}

/** Desempenho individual por nível de maestria, do maior para o menor. */
export const NIVEIS_MAESTRIA = [
  { nome: 'Main', minimo: 90, multiplicador: 1 },
  { nome: 'Confortável', minimo: 70, multiplicador: 0.95 },
  { nome: 'Treinado', minimo: 40, multiplicador: 0.88 },
  { nome: 'Improvisado', minimo: 0, multiplicador: 0.75 },
] as const

/** Quanto cada parte do draft pode pesar na força do time. */
export const DRAFT = {
  limiteTotal: 0.08,
  vantagemPlano: 0.03,
  limiteRotas: 0.02,
  /** Por ponto de diferença na força do início, em cada rota. */
  rotaPorPonto: 0.0007,
  rotaPorClasse: 0.003,
  limiteSinergia: 0.03,
  sinergiaFuncoes: 0.01,
  /** Média do time a partir da qual uma função é considerada forte. */
  funcaoForte: 5.5,
  danoUnico: -0.02,
  semResistencia: -0.01,
  semIniciacao: -0.01,
  /** Um campeão com este valor já cobre a função. */
  funcaoCoberta: 6,
} as const

/** Rendimento conforme a nota do campeão na fase: 1 vale 0,92 e 10 vale 1,08. */
export const FORCA_FASE = { minimo: 0.92, amplitude: 0.16 } as const

export const DRAFT_IA = {
  /** Desvio do erro na avaliação, com qualidade 1 e com qualidade 99. */
  erroPior: 0.12,
  erroMelhor: 0.01,
  pesoTecnico: 0.6,
  /** Desempata campeões do mesmo nível de maestria. */
  desempateMaestria: 0.03,
} as const

/** Conselhos no draft. */
export const OPINIOES = {
  /** Chance de um conselho bom, com nota 1 e com nota 99. */
  acertoPior: 0.3,
  acertoMelhor: 0.9,
  /** Um conselho bom está entre os primeiros do ranking; um ruim, dentro desta faixa. */
  bons: 3,
  inicioRuins: 10,
  fimRuins: 25,
  maestriaMinima: 40,
  maestriaPerigosa: 70,
} as const

export const SERIE = {
  recusasSeguidas: 2,
  perdaMoral: 0.01,
  limiteMoral: 0.03,
} as const

export const RENDIMENTO = {
  /** Primeiro minuto do meio e do fim de jogo. */
  inicioDoMeio: 14,
  inicioDoFim: 26,
  pesoIndividual: 0.5,
  foraDePosicao: 0.85,
  pressao: 0.04,
  variacaoMinima: 0.01,
  variacaoPorInconsistencia: 0.06,
  bolaDeNeve: 0.03,
  ouroBolaDeNeve: 5000,
  escalaPorMinuto: 0.004,
  escalaMaxima: 0.06,
  escalaInicio: 20,
  invasor: 0.04,
  invasorFim: 10,
} as const

export const ENTROSAMENTO = {
  /** A nota neutra, em que todo time começa. */
  inicial: 60,
  /** Quanto cada ponto muda o rendimento: de -1,5% com 0 a +1% com 100. */
  porPonto: 0.00025,
  /** Quanto do que falta para 100 um treino contra outro time dá. */
  porTreino: 0.08,
  /** Parte da nota que se perde por semana. */
  esquecido: 0.05,
  /** Por titular diferente da última série oficial. */
  porTroca: 6,
  /** Quantos pontos de over a mais um reserva precisa render para o técnico trocar quem vinha jogando. */
  margemParaTrocar: 2,
} as const

/** Como forma, moral e energia mudam. Frações do rendimento, nas faixas que o motor aceita. */
export const ESTADO = {
  formaMaxima: 0.03,
  moralMaxima: 0.03,
  energiaMinima: -0.06,
  /** Quanto cada ponto de over a mais pesa no resultado esperado: 5 pontos dão 70%. */
  pesoOver: 0.17,
  /** A nota de um jogo: o resultado contra o esperado e a atuação contra o rival da posição. */
  jogosDaForma: 5,
  notaResultado: 0.7,
  notaAtuacao: 0.3,
  escalaAtuacao: 6,
  moralPorSerie: 0.008,
  /** Quanto da moral se perde por semana, para mais ou para menos. */
  moralEsquecida: 0.1,
  banco: { semanas: 3, diferencaDeOver: 3, perda: 0.002 },
  energiaPorJogo: 0.006,
  /** Com duas séries por semana, o treino normal se paga, e o forte esgota em cerca de 8 semanas. */
  energiaDoDomingo: 0.04,
  energiaDoTreino: { leve: 0.003, normal: 0.006, forte: 0.011 },
} as const

export const MAESTRIA = {
  porJogo: 0.4,
  porJogoDeTreino: 0.4,
  /** Quanto o analista muda o que se aprende nos treinos contra outros times. */
  analista: { minimo: 0.85, ganho: 0.3 },
  /** Os times da IA não jogam os treinos: toda semana, os titulares ganham isto nos melhores campeões. */
  daIA: { campeoes: 3, ganho: 0.4 },
  /** Uma semana de treino normal com foco no campeão, pela dificuldade dele. */
  porTreino: { 1: 4, 2: 3, 3: 2 },
  /** Daqui para cima, o treino rende metade. */
  dificilAcimaDe: 90,
  /** Depois de tantas semanas sem jogar nem treinar, perde um pouco por semana até o piso. */
  semUso: { semanas: 8, perda: 1, piso: 40 },
} as const

/** Treinos contra outros times. */
export const TREINO = {
  /** Os dias da semana pela quantidade de treinos, na ordem de preferência. 0 é segunda-feira. */
  dias: { 1: [2, 1, 3], 2: [1, 3, 2] },
  energia: 0.004,
  /** Contra times fortes rende mais. `escala` é a diferença de over que dobraria o ganho. */
  fator: { minimo: 0.6, maximo: 1.3, escala: 20 },
  guardados: 6,
  /** O técnico prefere quem não treinou com o time nestas últimas semanas. */
  semanasSemRepetir: 2,
} as const

export const EVOLUCAO = {
  /** Pontos de over por ano. */
  porIdade: [
    { ate: 20, pontos: 4 },
    { ate: 24, pontos: 2.5 },
    { ate: 26, pontos: 0.8 },
    { ate: 28, pontos: -0.8 },
    { ate: 30, pontos: -1.5 },
    { ate: Infinity, pontos: -2.5 },
  ],
  /** A menos pontos que isto do potencial, a subida vai freando. Quase todo titular está a menos de 6: um freio mais longo apaga o treino. */
  distanciaCheia: 3,
  /** A queda para aqui, em pontos abaixo do potencial. Sem aposentadoria nem jovens novos, um piso mais baixo esvazia as ligas em 10 anos. */
  quedaMaxima: 4,
  intensidade: { leve: 0.7, normal: 1, forte: 1.35 },
  descanso: 0.3,
  /** Quem não entra em jogo nenhum numa semana com jogos evolui só esta parte. */
  parado: 0.6,
  jogosCheios: 2,
  /** O atributo em foco e os outros, na subida. Na queda, o do foco não cai. */
  foco: 3,
  fora: 0.85,
  /** Sorte da semana em cada atributo, para mais ou para menos. */
  variacao: 0.5,
  tecnico: {
    minimo: 0.85, ganho: 0.3,
    energiaDeDescanso: -0.035, energiaDoForte: -0.02, idadeDoForte: 20, idadeDosAtributos: 24, chanceDeErro: 0.3,
  },
  /** Pontos de over por ano para cada palavra da ficha. */
  ritmo: { rapido: 3, normal: 1, lento: 0.25 },
  /** Um jovem a até tantos pontos do potencial aparece como lento, para a ficha não entregar quem já chegou. */
  quaseNoPotencial: 1,
} as const

export const STAFF = {
  /** A qualidade na função de quem não tem ninguém nela. */
  padrao: 50,
  /** O tamanho da faixa de potencial com um olheiro 1 e com um 99. */
  faixaPotencial: { pior: 20, melhor: 4 },
  /** A maior qualidade que aceita o time mais fraco do tier 1, e quanto a mais aceita o mais forte. */
  aceita: { minimo: 55, ganho: 40 },
  /** Os times da IA só trocam por alguém tantos pontos melhor. */
  vantagemParaTrocar: 8,
} as const

/** Mudanças na força dos campeões ao longo do ano, em pontos percentuais inteiros. */
export const PATCH = {
  campeoes: { minimo: 8, maximo: 14 },
  mudanca: { minima: 1, maxima: 3 },
  /** O máximo que um campeão acumula, para mais ou para menos. */
  limite: 5,
  /** A parte da lista que conta como mais usada, e como menos usada. */
  extremos: 0.25,
  chanceDeEnfraquecer: { maisUsados: 0.75, outros: 0.5, menosUsados: 0.25 },
} as const

export const DISPUTA = {
  /** Quanto a diferença de força decide uma disputa. */
  k: 3.1,
  minimo: 0.02,
  ouroMaximo: 0.1,
  ouroEscala: 10_000,
} as const

export const PARTIDA = {
  /** Ouro por minuto de cada jogador, do pior ao melhor farm. */
  rendaMinima: 250,
  rendaMaxima: 450,
  pesoFarm: { topo: 0.9, cacador: 0.7, meio: 0.95, atirador: 1, suporte: 0.25 } as Record<Posicao, number>,
  ouroPorMinion: 21,
  ouroAbate: 300,
  ouroAssistencias: 150,
  assistencia: {
    /** Chance de quem já estava na jogada. */
    presente: 0.8,
    /** Chance de quem chega de outro lugar do mapa: cresce do começo até `minutoAgrupado`. */
    chegada: { topo: 0.42, cacador: 0.6, meio: 0.5, atirador: 0.45, suporte: 0.7 } as Record<Posicao, number>,
    inicio: 0.3,
    minutoAgrupado: 20,
  },
  ouroTorre: 550,

  /** Chance por minuto de um abate comum e de uma torre comum. */
  chanceAbate: 0.5,
  chanceTorre: 0.175,
  inicioTorres: 9,

  /** Investidas comuns contra a base. */
  inicioInvestidas: 21,
  chanceInvestida: 0.18,
  crescimentoInvestida: 0.012,
  minutoAcelera: 40,
  crescimentoFinal: 0.05,
  minutoFinal: 55,
  /** Chance de a luta vencida virar avanço na base, a partir de `inicioInvestidas`. */
  avancoAposLuta: 0.75,
  bonusDefesaBase: 0.05,

  dragao: { inicio: 5, intervalo: 5, espera: 3, bonus: 0.01, bonusQuarto: 0.05 },
  batedor: { inicio: 8, fim: 18 },
  colosso: { inicio: 20, intervalo: 6, espera: 3, duracao: 3, bonus: 0.1, ouro: 1500, chanceTorre: 0.35 },

  falhaExecucao: { comunicacaoMinima: 60, chanceMaxima: 0.15, perda: 0.1 },
} as const

export const DECISOES = {
  /** Minutos em que surgem pontos de ação. O espaço cresce para caber em jogos longos. */
  minutos: [1, 6, 11, 16, 21, 26, 32],
  maximo: 7,
  espacoMinimo: 2,
  /** Quanto o posicionamento varia de um ponto de ação para outro, em fração da força. */
  desvioSituacao: 0.18,
  ouroCeder: 700,
  /** Valor de destruir o Núcleo, em ouro, para comparar opções. */
  premioNucleo: 6000,
  /** Quem evita a luta com a base aberta ainda defende o Núcleo, mas pior. */
  penalidadeDefesaVazia: -0.12,
  bonusTroca: 0.3,
  /** Ouro que acompanha a torre quando a troca dá certo. */
  ouroTrocaTorre: 900,
  /** Quanto custa uma troca que falha: um abate para o rival. */
  custoTrocaFalha: 450,
  /** Escala das compensações em ouro. */
  escalaCompensacao: 2,
  riscoAlto: 0.45,
  riscoMedio: 0.65,
  erroRisco: 0.15,
  /** Peso de uma luta além do prêmio, em ouro, para a IA comparar opções. */
  valorLuta: 900,
  erroIA: { pior: 700, melhor: 30 },
  viesEstilo: 150,
} as const

export const TRACOS_JOGADA = {
  cacadorDeMonstros: 0.04,
  presencaGlobal: 0.03,
  fortaleza: 0.05,
  demolidor: 0.1,
  sobrevivente: 0.7,
  executor: 0.35,
  guardiao: 0.75,
} as const

export const MERCADO = {
  /** Por ano, em uma liga de riqueza 1: `base` com este over, e o dobro a cada `dobraA` pontos. */
  salario: { base: 120_000, over: 60, dobraA: 6 },
  /** A riqueza de cada liga faz os salários somarem esta parte dos orçamentos dela. */
  parteDosSalarios: 0.6,
  /** Do orçamento de um ano. */
  caixaInicial: 0.4,
  /** Salários e base, sobre o orçamento. */
  folhaMaxima: 0.9,
  anosDeContrato: 3,
  valor: {
    anosDeSalario: 2,
    porIdade: [
      { ate: 20, fator: 1.5 },
      { ate: 24, fator: 1.25 },
      { ate: 26, fator: 1 },
      { ate: 28, fator: 0.7 },
      { ate: Infinity, fator: 0.4 },
    ],
    porPontoDePotencial: 0.05,
    contrato: { acabando: 0.5, ultimoAno: 0.8, normal: 1, longo: 1.15 },
  },
  /** A parte final do ano, em que o contrato que termina vale menos: 24 semanas em um ano de 48. */
  parteFinalDoAno: 0.5,
  /** Vezes o valor de mercado. */
  multa: { baixa: 1.5, normal: 2, alta: 3 },
  olheiroDaMulta: 50,
  /** Do orçamento. */
  base: { academy: { criar: 0.02, manter: 0.03 }, trainee: { criar: 0.01, manter: 0.015 } },
} as const

export const CARREIRA = {
  /** Aumentar quando o formato da carreira guardada mudar, com a migração da versão anterior. */
  versaoSave: 4,
} as const

export const DIA = {
  /** Aumentar quando uma mudança no motor puder fazer uma série salva terminar diferente, ou quando o formato do save mudar. */
  versaoSave: 4,
} as const
