import {
  POSICOES, type Campeao, type Escalacao, type EstadoSemanal, type Jogador, type Lado, type Mundo, type Posicao,
} from '../tipos'
import type { EfeitoDraft } from './composicao'
import { PARTIDA, TRACOS_JOGADA } from './constantes'
import type { Decisao, Postura, TipoDecisao } from './decisoes'
import { outroLado, type Patch } from './draft'
import type { RegistroFatores } from './fatores'
import { indexar, obterCampeao } from './indice'
import { chanceDisputa, forcaTime, rendimento, type ParteRendimento } from './rendimento'

export type Rota = 'topo' | 'meio' | 'baixo'
export const ROTAS: Rota[] = ['topo', 'meio', 'baixo']

/** Onde algo acontece no mapa. */
export type Local = Rota | 'dragao' | 'batedor' | 'colosso' | 'baseAzul' | 'baseVermelho'

export interface ConfigPartida {
  semente: string
  mundo: Mundo
  escalacoes: Record<Lado, Escalacao>
  /** posição -> campeaoId */
  campeoes: Record<Lado, Record<Posicao, string>>
  patch: Patch
  decisivo: boolean
}

export interface StatsJogador {
  jogadorId: string
  campeaoId: string
  abates: number
  mortes: number
  assistencias: number
  ouro: number
  farm: number
}

export interface EventoPartida {
  minuto: number
  tipo: 'abate' | 'torre' | 'dragao' | 'batedor' | 'colosso' | 'luta' | 'decisao' | 'execucao' | 'fim'
  lado: Lado
  texto: string
  rota?: Rota
  jogadorId?: string
  vitimaId?: string
  ajudantesIds?: string[]
  local?: Local
}

/** Uma decisão já tomada, com o que cada lado escolheu e ganhou nela. */
export interface DecisaoTomada {
  tipo: TipoDecisao
  minuto: number
  escolhas: Record<Lado, { texto: string; postura: Postura }>
  /** Ouro que a jogada rendeu a cada lado. */
  ouro: Record<Lado, number>
}

export interface EstadoPartida {
  config: ConfigPartida
  minuto: number
  ouro: Record<Lado, number>
  /** Ouro do azul menos o do vermelho, por minuto. */
  historicoOuro: number[]
  /** Ouro total de cada lado, por minuto. */
  ouroPorMinuto: Record<Lado, number[]>
  /** Torres de pé de cada lado. */
  torres: Record<Lado, Record<Rota, number>>
  dragoes: Record<Lado, number>
  proximoDragao: number
  batedorFeito: boolean
  proximoColosso: number
  /** Minuto em que acaba o bônus do Colosso. */
  colossoAte: Record<Lado, number>
  /** jogadorId -> variação sorteada para este jogo */
  variacoes: Record<string, number>
  draft: Record<Lado, EfeitoDraft>
  proximoPonto: number
  ultimaDecisao: number
  totalDecisoes: number
  decisoes: DecisaoTomada[]
  aposLuta: { lado: Lado; minuto: number } | null
  stats: StatsJogador[]
  eventos: EventoPartida[]
  pendente: Decisao | null
  vencedor: Lado | null
  registro: RegistroFatores
}

export interface Jogada {
  posicoes: readonly Posicao[]
  tipo?: TipoDecisao
  /** Vantagem ou desvantagem da situação, em fração. */
  bonus?: number
}

/** O que igualar entre os times ao medir o peso de um fator. */
export type Neutro = ParteRendimento | 'elenco' | 'draft' | 'ouro' | 'objetivos'

const NEUTRO: EstadoSemanal = { forma: 0, moral: 0, energia: 0 }

export const jogadorDe = (e: EstadoPartida, lado: Lado, p: Posicao): Jogador => e.config.escalacoes[lado].jogadores[p]
export const campeaoDe = (e: EstadoPartida, lado: Lado, p: Posicao): Campeao =>
  obterCampeao(indexar(e.config.mundo), e.config.campeoes[lado][p])

function bonusTracoJogada(c: Campeao, tipo: TipoDecisao | undefined): number {
  if (c.traco === 'cacadorDeMonstros' && (tipo === 'dragao' || tipo === 'batedor' || tipo === 'colosso')) return TRACOS_JOGADA.cacadorDeMonstros
  if (c.traco === 'presencaGlobal' && tipo === 'emboscada') return TRACOS_JOGADA.presencaGlobal
  if (c.traco === 'fortaleza' && tipo === 'defesa') return TRACOS_JOGADA.fortaleza
  return 0
}

export function bonusDragoes(quantos: number): number {
  const { bonus, bonusQuarto } = PARTIDA.dragao
  return Math.min(3, quantos) * bonus + (quantos >= 4 ? bonusQuarto : 0)
}

export function forcaJogada(e: EstadoPartida, lado: Lado, jogada: Jogada, neutro?: Neutro): number {
  const diferencaOuro = neutro === 'ouro' ? 0 : e.ouro[lado] - e.ouro[outroLado(lado)]
  const rendimentos = jogada.posicoes.map((p) => {
    const c = campeaoDe(e, lado, p)
    let j = jogadorDe(e, lado, p)
    // Igualar o elenco é dar a mesma média de atributos aos dois lados.
    if (neutro === 'elenco') j = jogadorMedio(e, p, lado)
    const base = rendimento(
      j,
      c,
      p,
      e.config.escalacoes[lado].estados[j.id] ?? NEUTRO,
      {
        minuto: e.minuto,
        patch: e.config.patch,
        decisivo: e.config.decisivo,
        // A oscilação do dia conta como estado, não como qualidade do elenco.
        variacao: neutro === 'estado' ? 0 : (e.variacoes[j.id] ?? 0),
        diferencaOuro,
      },
      neutro === 'maestria' || neutro === 'patch' || neutro === 'estado' ? neutro : undefined,
    )
    return base * (1 + bonusTracoJogada(c, jogada.tipo))
  })
  const dragoes = neutro === 'objetivos' ? 0 : bonusDragoes(e.dragoes[lado])
  const colosso =
    neutro !== 'objetivos' && jogada.tipo === 'cerco' && e.minuto <= e.colossoAte[lado] ? PARTIDA.colosso.bonus : 0
  return (
    forcaTime(rendimentos, neutro === 'draft' ? 0 : e.draft[lado].total, diferencaOuro) *
    (1 + dragoes + colosso) *
    (1 + (jogada.bonus ?? 0))
  )
}

function jogadorMedio(e: EstadoPartida, p: Posicao, lado: Lado): Jogador {
  const meu = jogadorDe(e, lado, p)
  const rival = jogadorDe(e, outroLado(lado), p)
  const atributos = { ...meu.atributos }
  for (const a of Object.keys(atributos) as (keyof typeof atributos)[]) atributos[a] = (meu.atributos[a] + rival.atributos[a]) / 2
  return { ...meu, atributos }
}

/** Chance de `lado` vencer a jogada. */
export function chanceJogada(e: EstadoPartida, lado: Lado, minha: Jogada, dele: Jogada, neutro?: Neutro): number {
  return chanceDisputa(forcaJogada(e, lado, minha, neutro), forcaJogada(e, outroLado(lado), dele, neutro))
}

export const TODOS = POSICOES

/** Rota do rival mais perto de cair. Em empate, a do meio. */
export function rotaMaisAberta(e: EstadoPartida, atacante: Lado): Rota {
  const t = e.torres[outroLado(atacante)]
  return (['meio', 'topo', 'baixo'] as Rota[]).reduce((melhor, r) => (t[r] < t[melhor] ? r : melhor))
}

/** A rota com mais torres do rival de pé, para abrir o mapa. */
export function rotaLateral(e: EstadoPartida, lado: Lado): Rota {
  const t = e.torres[outroLado(lado)]
  return ROTAS.reduce((a, b) => (t[b] > t[a] ? b : a))
}
