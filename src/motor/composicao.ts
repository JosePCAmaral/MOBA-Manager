import { POSICOES, type Campeao, type Classe, type Funcao, type Posicao, type Sinergia } from '../tipos'
import { DRAFT } from './constantes'

export type Plano = 'luta' | 'cerco' | 'protecao' | 'captura' | 'divisao'
export type Composicao = Record<Posicao, Campeao>

export interface ReferenciaPlanos {
  media: Record<Plano, number>
  desvio: Record<Plano, number>
}

export interface EfeitoDraft {
  total: number
  plano: number
  rotas: number
  sinergia: number
  penalidade: number
}

const FUNCOES_DO_PLANO: Record<Plano, Funcao[]> = {
  luta: ['iniciacao', 'explosao', 'resistencia'],
  cerco: ['alcance', 'danoContinuo'],
  protecao: ['protecao', 'danoContinuo'],
  captura: ['explosao', 'iniciacao', 'alcance'],
  divisao: ['pressaoLateral', 'resistencia'],
}
const PLANOS = Object.keys(FUNCOES_DO_PLANO) as Plano[]

export const VENCE: Record<Plano, Plano> = {
  luta: 'cerco',
  cerco: 'protecao',
  protecao: 'captura',
  captura: 'divisao',
  divisao: 'luta',
}

const CLASSE_VENCE: Record<Classe, Classe[]> = {
  assassino: ['mago'],
  mago: ['tanque'],
  tanque: ['assassino'],
  atirador: ['lutador'],
  lutador: ['tanque'],
  suporte: [],
}

const FUNCOES_QUE_COMBINAM: [Funcao, Funcao][] = [
  ['iniciacao', 'explosao'],
  ['protecao', 'danoContinuo'],
  ['alcance', 'danoContinuo'],
]

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const limitar = (v: number, limite: number) => Math.min(limite, Math.max(-limite, v))
const notaPlano = (c: Campeao, p: Plano) => media(FUNCOES_DO_PLANO[p].map((f) => c.funcoes[f]))

const notasGuardadas = new WeakMap<Campeao, number[]>()
/** A nota do campeão em cada plano, na ordem de PLANOS. A IA consulta isto milhares de vezes por draft. */
function notasDosPlanos(c: Campeao): number[] {
  let notas = notasGuardadas.get(c)
  if (!notas) {
    notas = PLANOS.map((p) => notaPlano(c, p))
    notasGuardadas.set(c, notas)
  }
  return notas
}

/** Média e desvio de cada plano no elenco inteiro, para nenhum plano sair favorecido. */
export function calcularReferencia(campeoes: Campeao[]): ReferenciaPlanos {
  const ref = { media: {}, desvio: {} } as ReferenciaPlanos
  for (const p of PLANOS) {
    const notas = campeoes.map((c) => notaPlano(c, p))
    ref.media[p] = media(notas)
    // Com todos os campeões iguais o desvio é 0; usar 1 evita divisão por zero.
    ref.desvio[p] = Math.sqrt(media(notas.map((n) => (n - ref.media[p]) ** 2))) || 1
  }
  return ref
}

export function identificarPlano(c: Composicao, r: ReferenciaPlanos): Plano {
  return planoDoTime(POSICOES.map((p) => c[p]), r)
}

export function planoDoTime(time: Campeao[], r: ReferenciaPlanos): Plano {
  const notas = time.map(notasDosPlanos)
  let melhor = PLANOS[0]!
  let maior = -Infinity
  for (let i = 0; i < PLANOS.length; i++) {
    const p = PLANOS[i]!
    let soma = 0
    for (const n of notas) soma += n[i]!
    const nota = (soma / time.length - r.media[p]) / r.desvio[p]
    if (nota > maior) [melhor, maior] = [p, nota]
  }
  return melhor
}

function vantagemPlano(meu: Plano, rival: Plano): number {
  if (VENCE[meu] === rival) return DRAFT.vantagemPlano
  if (VENCE[rival] === meu) return -DRAFT.vantagemPlano
  return 0
}

function vantagemRotas(meu: Composicao, rival: Composicao): number {
  let total = 0
  for (const p of POSICOES) {
    total += (meu[p].forca.inicio - rival[p].forca.inicio) * DRAFT.rotaPorPonto
    if (CLASSE_VENCE[meu[p].classe].includes(rival[p].classe)) total += DRAFT.rotaPorClasse
    if (CLASSE_VENCE[rival[p].classe].includes(meu[p].classe)) total -= DRAFT.rotaPorClasse
  }
  return limitar(total, DRAFT.limiteRotas)
}

function temCampeao(time: Campeao[], id: string): boolean {
  for (const c of time) if (c.id === id) return true
  return false
}

function funcaoForte(time: Campeao[], f: Funcao): boolean {
  let soma = 0
  for (const c of time) soma += c.funcoes[f]
  return soma / time.length > DRAFT.funcaoForte
}

function calcularSinergia(time: Campeao[], sinergias: Sinergia[]): number {
  let total = 0
  for (const s of sinergias) if (temCampeao(time, s.campeaoA) && temCampeao(time, s.campeaoB)) total += s.bonus
  for (const [a, b] of FUNCOES_QUE_COMBINAM) if (funcaoForte(time, a) && funcaoForte(time, b)) total += DRAFT.sinergiaFuncoes
  return Math.min(DRAFT.limiteSinergia, total)
}

function calcularPenalidade(time: Campeao[]): number {
  const cobre = (f: Funcao) => time.some((c) => c.funcoes[f] >= DRAFT.funcaoCoberta)
  let total = 0
  if (time[0]!.dano !== 'misto' && time.every((c) => c.dano === time[0]!.dano)) total += DRAFT.danoUnico
  if (!cobre('resistencia')) total += DRAFT.semResistencia
  if (!cobre('iniciacao')) total += DRAFT.semIniciacao
  return total
}

/** Quanto a composição soma ou tira da força do time. Patch e maestria entram à parte. */
export function efeitoDraft(meu: Composicao, rival: Composicao, sinergias: Sinergia[], r: ReferenciaPlanos): EfeitoDraft {
  const time = POSICOES.map((p) => meu[p])
  const plano = vantagemPlano(identificarPlano(meu, r), identificarPlano(rival, r))
  const rotas = vantagemRotas(meu, rival)
  const sinergia = calcularSinergia(time, sinergias)
  const penalidade = calcularPenalidade(time)
  return { total: limitar(plano + rotas + sinergia + penalidade, DRAFT.limiteTotal), plano, rotas, sinergia, penalidade }
}

/**
 * Avaliação de um draft em andamento, usada pela IA. O confronto de rotas só entra no efeito final.
 * Quem avalia muitas opções contra o mesmo rival pode informar o plano dele, para não recalcular.
 */
export function efeitoParcial(
  meus: Campeao[], rivais: Campeao[], sinergias: Sinergia[], r: ReferenciaPlanos,
  planoRival = rivais.length > 0 ? planoDoTime(rivais, r) : null,
): number {
  if (meus.length === 0) return 0
  const certeza = (Math.min(meus.length, rivais.length) / POSICOES.length) ** 2
  const plano = planoRival ? vantagemPlano(planoDoTime(meus, r), planoRival) * certeza : 0
  // Cedo no draft ainda dá tempo de corrigir o que falta.
  const penalidade = calcularPenalidade(meus) * (meus.length / POSICOES.length) ** 2
  return limitar(plano + calcularSinergia(meus, sinergias) + penalidade, DRAFT.limiteTotal)
}
