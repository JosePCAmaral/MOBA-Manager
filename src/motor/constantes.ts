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
  /** Um dia de treino tem dois períodos, e cada um é da equipe, individual ou de folga. */
  horasDoPeriodo: 4,
  /** O que o técnico faz em um dia de treino, e o que faz com o time cansado. */
  doTecnico: { normal: ['individual', 'equipe'], cansado: ['individual', 'folga'] },
  /** Por período contra outro time. Com a divisão do técnico, uma semana custa e rende como o treino semanal dos times da IA. */
  energia: 0.001,
  rende: 0.25,
  /** O treino individual rende conforme a parte dos períodos da semana que fica para ele. Com metade, rende 1. */
  individual: { minimo: 0.6, ganho: 0.8 },
  energiaDoEvento: 0.004,
  /** Contra times fortes rende mais. `escala` é a diferença de over que dobraria o ganho. */
  fator: { minimo: 0.6, maximo: 1.3, escala: 20 },
  /** Cobre esta semana e a anterior, no máximo de períodos. */
  guardados: 28,
  /** O técnico prefere quem não treinou com o time nestas últimas semanas. */
  semanasSemRepetir: 1,
} as const

export const EVOLUCAO = {
  /** Pontos de over por ano. */
  porIdade: [
    { ate: 20, pontos: 4 },
    { ate: 24, pontos: 2.5 },
    { ate: 26, pontos: 0.8 },
    { ate: 28, pontos: -1.2 },
    { ate: 30, pontos: -2.2 },
    { ate: Infinity, pontos: -3.5 },
  ],
  /** A menos pontos que isto do potencial, a subida vai freando. Quase todo titular está a menos de 6: um freio mais longo apaga o treino. */
  distanciaCheia: 3,
  /** A queda para aqui, em pontos abaixo do potencial. Os veteranos param antes de chegar muito fundo. */
  quedaMaxima: 12,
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
  /** Os jogadores sem time de cada região, no começo de cada ano. `abaixo`: pontos de over sob o nível da liga principal dela. */
  livres: { porRegiao: 10, idade: { de: 19, ate: 29 }, abaixo: { de: 2, ate: 12 }, sobra: [{ ate: 21, de: 3, a: 10 }, { ate: 24, de: 1, a: 5 }, { ate: 99, de: 0, a: 2 }] },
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
  clube: {
    /** Vezes o mínimo dele. */
    pedidoMaximo: 1.35,
    porTitular: 0.3,
    /** Partes do pedido: aceita a partir de uma, e encerra a conversa abaixo da outra. */
    aceitaDesde: 0.9,
    ofensa: 0.6,
    rodadas: 3,
    /** Quanto o pedido anda, a cada rodada, em direção ao mínimo. */
    desce: 1 / 3,
  },
  jogador: {
    /** Ninguém aceita menos que esta parte do salário de hoje. */
    doAtual: 0.9,
    variacao: { de: 0.95, ate: 1.15 },
    titularidade: 0.1,
    /** Quem não tem time pede menos, e menos ainda quem já começou a temporada assim. */
    semClube: { recente: 0.8, parado: 0.5 },
    /** Por nível de multa acima da baixa. */
    porMulta: 0.05,
    /** Por ano de contrato além do primeiro: a mais para os novos, a menos para os veteranos. */
    porAno: { peso: 0.03, novoAte: 24, velhoDesde: 27 },
    descontoMaximo: 0.08,
    tentativas: 3,
  },
  /** Quantos pontos acima do time o jogador ainda aceita. */
  recusa: { comTime: 8, livre: 12 },
  movimentosLembrados: 60,
  /** Os outros times. */
  ia: {
    /** Pontos de over a mais na posição para valer um negócio. */
    ganhoMinimo: 5,
    negociosPorJanela: 2,
    /** No meu time, enquanto eu não cuido das contratações. */
    negociosDaDirecao: 1,
    /** Pontos de over a mais na posição para ela comprar de outro clube. */
    compraDaDirecao: 11,
    /** Do orçamento, no máximo, para renovar com um reserva. */
    salarioDeReserva: 0.05,
    /** Vezes o valor que o olheiro dela estima. */
    pagaAte: 1.4,
    /** Um veterano precisa render mais para valer o negócio. */
    veterano: { desde: 27, menos: 2 },
    anosPorIdade: [{ ate: 22, anos: 3 }, { ate: 26, anos: 2 }, { ate: Infinity, anos: 1 }],
    /** Pelos meus jogadores: a chance de chegar alguma em um domingo, e o valor, vezes o mínimo do clube. */
    propostas: { semVenda: 0.3, comVenda: 0.8, preContrato: 0.12 },
    oferta: { de: 0.85, ate: 1.15 },
    /** Até quanto acima da oferta eles sobem se eu pedir mais. */
    aceitaAMais: 1.15,
  },
  /** Promessa de titularidade descumprida e salário baixo mexem com a moral toda semana. */
  humor: { semanas: 8, parteDosJogos: 0.6, promessa: 0.003, salario: 0.001, salarioBaixo: 0.7 },
  /** Do orçamento. */
  base: { academy: { criar: 0.02, manter: 0.03 }, trainee: { criar: 0.01, manter: 0.015 } },
} as const

/** Quem sai do jogo e quem chega, na virada do ano. */
export const GERACOES = {
  aposentadoria: {
    /** Com time, ninguém para antes. */
    idadeMinima: 28,
    porIdade: [
      { ate: 27, chance: 0 }, { ate: 28, chance: 0.1 }, { ate: 29, chance: 0.15 }, { ate: 30, chance: 0.22 }, { ate: 31, chance: 0.28 },
      { ate: 32, chance: 0.4 }, { ate: 33, chance: 0.55 }, { ate: 34, chance: 0.7 }, { ate: 35, chance: 0.85 },
    ],
    semTime: { idade: 20, mais: 0.4 },
    /** Quantos de outros times a carreira guarda por ano. */
    lembrados: 20,
  },
  /** `abaixo`: quanto o potencial médio fica abaixo do over dos titulares da liga principal da região. */
  talento: {
    base: { abaixo: 9, desvio: 6 },
    soloq: { abaixo: 12, desvio: 7 },
    faltaPorIdade: [
      { ate: 16, pontos: 22 }, { ate: 17, pontos: 18 }, { ate: 18, pontos: 14 }, { ate: 19, pontos: 11 }, { ate: 20, pontos: 8 }, { ate: Infinity, pontos: 5 },
    ],
    variacao: 3,
  },
  nivelSemTimes: 70,
  /** Posição vazia no elenco. `livreAcima`: um jogador livre aceita times até tantos pontos mais fracos que ele. */
  buraco: { livreAcima: 12, idadeDoNovo: 20 },
  staff: { saem: 0.05, qualidade: { minima: 45, maxima: 92 } },
  /** Para quando os nomes do pack acabam. As sílabas foram escolhidas para não formar palavrões. */
  nomes: {
    silabas: ['be', 'bi', 'da', 'de', 'do', 'dri', 'fe', 'fi', 'ga', 'gue', 'ja', 'ju', 'ke', 'ki', 'le', 'li', 'lo', 'lu', 'ma', 'me', 'mi', 'mo', 'na', 'ne', 'ni', 'no', 're', 'ri', 'ru', 'sa', 'se', 'su', 'ta', 'ti', 'tri', 'va', 've', 'vi', 'za', 'ze'],
    finais: ['', '', '', 'n', 'r', 'x', 'l', 's'],
  },
} as const

export const SOLOQ = {
  porRegiao: 30,
  idade: { de: 16, ate: 20 },
  saemPorEtapa: 10,
  jogos: { minimo: 15, maximo: 40 },
  /** A nota do talento, comparada com a média da região, decide a chance de vencer. */
  pesos: { mecanica: 0.35, rota: 0.3, farm: 0.2, consistencia: 0.15 },
  chance: { minima: 0.44, maxima: 0.6, media: 0.52, porPonto: 0.006, sorte: 0.015 },
  notaPadrao: 60,
  pontosIniciais: 1000,
  pontosPorJogo: 18,
  campeoes: 5,
  semanasDeHistorico: 4,
  /** Os jogadores da liga principal começam mais alto e jogam menos, porque também treinam com o time. */
  profissionais: { pontosIniciais: 1350, jogos: { minimo: 12, maximo: 28 }, chanceMaxima: 0.63 },
  /** Por jogo, com o atributo médio. */
  abates: {
    atributoMedio: 65,
    porPosicao: {
      topo: { abates: 5.5, mortes: 5.5, assistencias: 5 }, cacador: { abates: 6, mortes: 5.5, assistencias: 8 }, meio: { abates: 7, mortes: 5.5, assistencias: 6.5 },
      atirador: { abates: 7.5, mortes: 5.5, assistencias: 6.5 }, suporte: { abates: 2, mortes: 6, assistencias: 12 },
    },
  },
  /** O tamanho da faixa de over sem nenhuma observação. */
  faixaOver: 12,
  /** Semanas até saber tudo, com um olheiro 1 e com um 99. */
  observar: { maximo: 3, pior: 6, melhor: 3 },
  /** Para os outros times, tantos pontos na soloQ valem um ponto de potencial. */
  pontosPorInteresse: 100,
} as const

/** Academy e trainee. Os custos estão em MERCADO.base. */
export const BASE = {
  tamanho: { academy: 7, trainee: 5 },
  /** Quantos a direção mantém em cada categoria. */
  inicial: 5,
  idadeInicial: { academy: { de: 17, ate: 21 }, trainee: { de: 16, ate: 18 } },
  idadeDeChegada: { academy: { de: 17, ate: 19 }, trainee: { de: 16, ate: 17 } },
  idadeMaxima: { academy: 22, trainee: 18 },
  idadeMaximaDaSoloQ: 20,
  idadeDoPrincipal: 17,
  elencoMaximo: 10,
  anosAoSubir: 2,
  /** Os outros times voltam a este tamanho quando alguém sobe. */
  elencoDaIA: 7,
  /** Sem reserva na posição, sobe quem está a até tantos pontos do titular. */
  abaixoDoTitular: 9,
  /** Na hora de cortar um reserva, uma promessa vale mais que o over dela. */
  idadeDePromessa: 21,
  bonusDePromessa: 5,
  /** Quem deixa a base fica livre se está a até tantos pontos do nível da região. */
  livreAbaixo: 6,
  /** O over de quem completa um time sem ninguém na posição. */
  convidado: 40,
  pesoOver: 0.17,
  abates: { minimo: 8, maximo: 24, vantagem: 5 },
  expoenteDoAtributo: 3,
  pesoDeAbate: { topo: 1, cacador: 0.9, meio: 1.3, atirador: 1.4, suporte: 0.35 },
} as const

/** O dinheiro, a torcida e o que a org vende. Só do meu time. Partes do orçamento da planilha. */
export const FINANCAS = {
  cota: { normal: 0.7, semEtapas: 0.8 },
  /** Da soma dos orçamentos da liga, dividida pelas etapas do ano. */
  bolsaDasEtapas: 0.08,
  /** Vezes o orçamento médio do tier 1, no torneio que vale mais pontos. */
  bolsaDoTorneio: 1,
  /** Por pessoa e por ano, do orçamento médio da liga, com a qualidade `qualidade`. Dobra a cada `dobraA`. */
  staff: { parte: 0.006, qualidade: 60, dobraA: 15 },
  torcida: {
    /** `fas` para um orçamento de um milhão. */
    iniciais: { fas: 60_000, expoente: 0.8 },
    aprovacaoInicial: 50,
    /** Da distância até a aprovação inicial, por semana. */
    esquecido: 0.05,
    porSerie: 6,
    /** A diferença de over que faz o esperado ir de 50% a 91%. */
    escalaDoOver: 10,
    esperado: { de: 0.1, ate: 0.9 },
    titulo: { etapa: { aprovacao: 8, fas: 0.02 }, torneio: { aprovacao: 15, fas: 0.04 } },
    chegada: { aprovacao: 4, fas: 0.01 },
    saida: { aprovacao: -8, fas: -0.01 },
    /** Por semana, com a aprovação em 100. */
    porSemana: 0.0028,
    /** Vezes os iniciais. */
    minimo: 0.3,
    teto: 6,
    idolos: { maximo: 2, acimaDaLiga: 2 },
  },
  patrocinios: {
    /** Principal, camisa e apoio, do orçamento por ano. */
    espacos: [0.12, 0.07, 0.04],
    expoenteDosFas: 0.5,
    aprovacao: { base: 0.85, ganho: 0.3 },
    perfis: [{ fixo: 0.95, bonus: 0.1 }, { fixo: 0.75, bonus: 0.5 }, { fixo: 0.5, bonus: 1 }],
    /** Domingos com o espaço vazio até a direção escolher. */
    prazo: 3,
    /** As vitórias pedidas, em porcento, do time mais fraco da liga ao mais forte. */
    vitorias: { de: 25, ate: 75 },
    /** A pior colocação pedida, sobre os times da liga: quem fica em último nunca cumpre. */
    piorPosicao: 0.75,
    /** Sobre os fãs de hoje. Sem etapas, só os eventos trazem fãs. */
    fas: { normal: 1.05, semEtapas: 1.02 },
  },
  eventos: {
    encontro: { porFa: 0.15, aprovacao: 3, fas: 0, cansa: true },
    torneio: { porFa: 0.37, aprovacao: 0, fas: 0.01, cansa: false },
    transmissao: { porFa: 0.09, aprovacao: 1, fas: 0.003, cansa: true },
  },
  /** Semanas até o evento. */
  antecedencia: { de: 2, ate: 8 },
  /** A renda, sobre o custo por fã: com a aprovação em 0 e quanto soma até 100. */
  rendaDoEvento: { base: 0.5, ganho: 1.4 },
  repetirEvento: { semanas: 12, fator: 0.7 },
  devolucao: 0.5,
  sorte: { de: 0.8, ate: 1.2 },
  produtos: {
    camisa: { custo: 60, preco: 150, taxa: 0.003 },
    mousepad: { custo: 35, preco: 90, taxa: 0.0022 },
    colecao: { custo: 90, preco: 240, taxa: 0.00075 },
  },
  /** Vezes o preço de referência que a torcida aceita. */
  precoAceito: { base: 0.7, ganho: 0.6 },
  colecaoDeIdolo: 2,
  semanasDoLote: 12,
  repetirProduto: { semanas: 24, fator: 0.85 },
  sobra: 0.2,
  loteMinimo: 10,
  precoMaximo: 3,
  lembrados: 12,
  vermelho: { semanas: 8 },
  /** O orçamento do ano seguinte, sobre o deste e sobre o da planilha. */
  crescimento: { queda: 0.9, subida: 1.15, maximo: 2 },
} as const

export const CARREIRA = {
  /** Aumentar quando o formato da carreira guardada mudar, com a migração da versão anterior. */
  versaoSave: 6,
} as const

export const DIA = {
  /** Aumentar quando uma mudança no motor puder fazer uma série salva terminar diferente, ou quando o formato do save mudar. */
  versaoSave: 4,
} as const
