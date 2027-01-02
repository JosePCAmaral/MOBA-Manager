import { ENTROSAMENTO, ESTADO } from '../motor/constantes'
import type { Patch } from '../motor/draft'
import { escalarTitulares } from '../motor/escalar'
import { calcularOver } from '../motor/jogador'
import type { Atributo, Escalacao, EstadoSemanal, FuncaoStaff, Mundo, Posicao } from '../tipos'
import type { Carreira } from './carreira'

export type Foco = { tipo: 'tecnico' } | { tipo: 'descanso' }
  | { tipo: 'atributo'; atributo: Atributo } | { tipo: 'campeao'; campeaoId: string }
export type Intensidade = 'leve' | 'normal' | 'forte'

export interface EstadoJogador {
  /** Nas faixas do motor. */
  forma: number
  moral: number
  energia: number
  /** Notas dos últimos 5 jogos, de -1 a 1. */
  ultimas: number[]
  /** O que falta para o atributo mudar 1 ponto, entre -1 e 1. */
  progresso: Partial<Record<Atributo, number>>
  /** campeaoId -> última semana em que jogou com ele, contando desde a primeira temporada */
  usos: Record<string, number>
  semanasParado: number
  jogosNaSemana: number
  /** Jogos dele e do time nas últimas semanas com jogo. Só de quem recebeu promessa de titularidade no meu time. */
  presencas?: [number, number][]
  /** Só os do meu time são lidos. */
  foco: Foco
  intensidade: Intensidade
}

export interface EstadoTime {
  /** 0 a 100 */
  entrosamento: number
  /** Quem começou a última série oficial. Vazia antes da primeira. */
  ultimaEscalacao: string[]
}

/** O que o time faz em um período de um dia de treino. */
export type Sessao = 'equipe' | 'individual' | 'folga'
export type DiaDeSessoes = readonly [Sessao, Sessao]

/** Um treino contra outro time. O placar e os campeões começam pelo meu. `periodo`: 0 de manhã, 1 à tarde. */
export interface TreinoEquipe { dia: number; periodo: number; rivalId: string; placar: [number, number]; campeoes: string[] }

/** Tudo o que muda de uma semana para outra. */
export interface Vestiario {
  /** jogadorId -> estado de todos os jogadores do mundo */
  jogadores: Record<string, EstadoJogador>
  times: Record<string, EstadoTime>
  /** Só as posições que escolhi. Nas outras, decide o técnico. */
  titulares: Partial<Record<Posicao, string>>
  /** `dias`: o que fazer de segunda a domingo, nos dias de treino. Nulo: o técnico decide. */
  planoTreinos: { dias: DiaDeSessoes[] | null; rivalId: string | null }
  /** O que o time já fez nesta semana. A chave é o dia dela, e 0 é segunda-feira. */
  sessoesFeitas: Partial<Record<number, readonly Sessao[]>>
  /** Os últimos do meu time nesta temporada. */
  treinos: TreinoEquipe[]
  patch: { numero: number; semana: number; efeitos: Patch; proximo: { semana: number; mudancas: Patch } | null }
  /** Funções já trocadas nesta janela. */
  trocasStaff: FuncaoStaff[]
  /** Os atributos que mudaram na última semana. */
  relatorio: { jogadorId: string; atributo: Atributo; de: number; para: number }[]
  /** jogadorId -> over no primeiro dia da temporada. Falta nas carreiras de antes dele, até a virada do ano. */
  overNoComeco?: Record<string, number>
}

/** O que uma série precisa saber além da tabela. */
export interface Sala { mundo: Mundo; vestiario: Vestiario; meuTime: string }

export const salaDe = (c: Carreira): Sala => ({ mundo: c.mundo, vestiario: c.vestiario, meuTime: c.timeId })

export const estadoNeutro = (): EstadoJogador => ({
  forma: 0, moral: 0, energia: 0, ultimas: [], progresso: {}, usos: {}, semanasParado: 0, jogosNaSemana: 0,
  foco: { tipo: 'tecnico' }, intensidade: 'normal',
})

/** Ao mudar o que existe aqui, mude também a passagem de versão em src/save/formato.ts. */
export function criarVestiario(mundo: Mundo): Vestiario {
  return {
    jogadores: Object.fromEntries(mundo.jogadores.map((j) => [j.id, estadoNeutro()])),
    times: Object.fromEntries(mundo.times.map((t): [string, EstadoTime] => [t.id, { entrosamento: ENTROSAMENTO.inicial, ultimaEscalacao: [] }])),
    titulares: {},
    planoTreinos: { dias: null, rivalId: null },
    sessoesFeitas: {},
    treinos: [],
    patch: { numero: 0, semana: 0, efeitos: {}, proximo: null },
    trocasStaff: [],
    relatorio: [],
    overNoComeco: oversDe(mundo),
  }
}

export const oversDe = (mundo: Mundo) => Object.fromEntries(mundo.jogadores.map((j) => [j.id, calcularOver(j)]))

const entre = (min: number, max: number, v: number) => Math.min(max, Math.max(min, v)) + 0 // O +0 troca -0 por 0, que é o que volta do JSON.
export const limitarForma = (v: number) => entre(-ESTADO.formaMaxima, ESTADO.formaMaxima, v)
export const limitarMoral = (v: number) => entre(-ESTADO.moralMaxima, ESTADO.moralMaxima, v)
export const limitarEnergia = (v: number) => entre(ESTADO.energiaMinima, 0, v)

export const limitarEntrosamento = (v: number) => entre(0, 100, v)
/** A nota depois de um treino contra outro time. */
export const treinarEntrosamento = (nota: number, fator: number) => limitarEntrosamento(nota + ENTROSAMENTO.porTreino * fator * (100 - nota))

/** Nota do time -> fração do rendimento. */
const efeitoDoEntrosamento = (nota: number) => (nota - ENTROSAMENTO.inicial) * ENTROSAMENTO.porPonto

/** Quem joga, no estado de hoje. As minhas escolhas só valem para o meu time. */
export function escalar(mundo: Mundo, v: Vestiario, timeId: string, meuTime: string): Escalacao {
  const time = v.times[timeId]!
  const entrosamento = efeitoDoEntrosamento(time.entrosamento)
  const estados = Object.fromEntries(mundo.jogadores.filter((j) => j.timeId === timeId).map((j): [string, EstadoSemanal] => {
    const { forma, moral, energia } = v.jogadores[j.id]!
    return [j.id, { forma, moral, energia, entrosamento }]
  }))
  return escalarTitulares(mundo, timeId, { estados, anteriores: time.ultimaEscalacao, titulares: timeId === meuTime ? v.titulares : {} })
}

export const escalarNaCarreira = (c: Carreira, timeId: string) => escalar(c.mundo, c.vestiario, timeId, c.timeId)

/** Quem deixa o time deixa de ser titular por escolha minha. */
export function semTitular(c: Carreira, jogadorId: string): Carreira {
  const ficam = Object.entries(c.vestiario.titulares).filter(([, id]) => id !== jogadorId)
  return ficam.length === Object.keys(c.vestiario.titulares).length ? c : { ...c, vestiario: { ...c.vestiario, titulares: Object.fromEntries(ficam) } }
}

/** Sem jogador, a posição volta para o técnico. */
export function definirTitular(c: Carreira, posicao: Posicao, jogadorId: string | null): Carreira {
  const { [posicao]: _, ...titulares } = c.vestiario.titulares
  if (jogadorId !== null) {
    const jogador = c.mundo.jogadores.find((j) => j.id === jogadorId)
    if (jogador?.timeId !== c.timeId || jogador.posicao !== posicao) throw new Error(`"${jogadorId}" não joga nesta posição no seu time.`)
    Object.assign(titulares, { [posicao]: jogadorId })
  }
  return { ...c, vestiario: { ...c.vestiario, titulares } }
}
