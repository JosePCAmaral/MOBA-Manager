import type { Atributo, Campeao, EstadoSemanal, Fase, Jogador, Posicao } from '../tipos'
import { DISPUTA, FORCA_FASE, RENDIMENTO } from './constantes'
import { jogaNaPosicao, type Patch } from './draft'
import { multiplicadorMaestria } from './jogador'
import { sortearNormal, type Rng } from './rng'

export interface ContextoRendimento {
  minuto: number
  patch: Patch
  /** Playoffs, torneios e jogos que decidem a série. */
  decisivo: boolean
  /** Sorteada uma vez por jogador em cada jogo. */
  variacao: number
  /** Ouro do time menos o do rival. */
  diferencaOuro: number
}

/** Partes do rendimento que podem ser neutralizadas para medir quanto cada uma pesou. */
export type ParteRendimento = 'maestria' | 'patch' | 'estado'

const ATRIBUTOS_DA_FASE: Record<Fase, Atributo[]> = {
  inicio: ['rota', 'farm', 'mecanica'],
  meio: ['farm', 'mecanica', 'teamfight'],
  fim: ['mecanica', 'teamfight'],
}

export function faseDoMinuto(minuto: number): Fase {
  if (minuto < RENDIMENTO.inicioDoMeio) return 'inicio'
  return minuto < RENDIMENTO.inicioDoFim ? 'meio' : 'fim'
}

export function sortearVariacao(j: Jogador, r: Rng): number {
  const inconsistencia = 1 - j.atributos.consistencia / 100
  return sortearNormal(r, 0, RENDIMENTO.variacaoMinima + RENDIMENTO.variacaoPorInconsistencia * inconsistencia)
}

function bonusTraco(c: Campeao, ctx: ContextoRendimento): number {
  switch (c.traco) {
    case 'bolaDeNeve':
      return RENDIMENTO.bolaDeNeve * Math.max(-1, Math.min(1, ctx.diferencaOuro / RENDIMENTO.ouroBolaDeNeve))
    case 'escala':
      return Math.min(RENDIMENTO.escalaMaxima, Math.max(0, ctx.minuto - RENDIMENTO.escalaInicio) * RENDIMENTO.escalaPorMinuto)
    case 'invasor':
      return ctx.minuto < RENDIMENTO.invasorFim ? RENDIMENTO.invasor : 0
    default:
      return 0
  }
}

export function rendimento(
  j: Jogador,
  c: Campeao,
  posicao: Posicao,
  estado: EstadoSemanal,
  ctx: ContextoRendimento,
  neutralizar?: ParteRendimento,
): number {
  const fase = faseDoMinuto(ctx.minuto)
  const atributos = ATRIBUTOS_DA_FASE[fase]
  let individual = atributos.reduce((s, a) => s + j.atributos[a], 0) / atributos.length
  if (neutralizar !== 'maestria') {
    individual *= multiplicadorMaestria(j.maestrias[c.id] ?? 0)
    if (!jogaNaPosicao(c, posicao)) individual *= RENDIMENTO.foraDePosicao
  }
  const coletivo = (j.atributos.macro + j.atributos.comunicacao) / 2
  const base = RENDIMENTO.pesoIndividual * individual + (1 - RENDIMENTO.pesoIndividual) * coletivo

  const forcaFase = FORCA_FASE.minimo + ((c.forca[fase] - 1) / 9) * FORCA_FASE.amplitude
  const patch = neutralizar === 'patch' ? 0 : (ctx.patch[c.id] ?? 0)
  const semana = neutralizar === 'estado' ? 0 : estado.forma + estado.moral + estado.energia + (estado.entrosamento ?? 0)
  const pressao = ctx.decisivo ? ((j.atributos.pressao - 50) / 49) * RENDIMENTO.pressao : 0
  return base * forcaFase * (1 + patch) * (1 + semana + ctx.variacao) * (1 + pressao) * (1 + bonusTraco(c, ctx))
}

/** Força de um grupo em uma jogada: média dos envolvidos, ajustada pelo draft e pela vantagem de ouro. */
export function forcaTime(rendimentos: number[], efeitoDraft: number, diferencaOuro: number): number {
  const media = rendimentos.reduce((s, x) => s + x, 0) / Math.max(1, rendimentos.length)
  return media * (1 + efeitoDraft) * (1 + DISPUTA.ouroMaximo * Math.tanh(diferencaOuro / DISPUTA.ouroEscala))
}

/** Chance de o lado A vencer. */
export function chanceDisputa(a: number, b: number): number {
  const media = (a + b) / 2
  if (media <= 0) return 0.5
  const chance = 1 / (1 + Math.exp((-DISPUTA.k * (a - b)) / media))
  return Math.min(1 - DISPUTA.minimo, Math.max(DISPUTA.minimo, chance))
}
