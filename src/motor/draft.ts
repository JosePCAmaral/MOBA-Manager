import { POSICOES, type Campeao, type Escalacao, type Lado, type Mundo, type Posicao, type Regras } from '../tipos'
import { indexar, obterCampeao } from './indice'

export interface EstadoDraft {
  passo: number
  /** Lado que escolhe primeiro. */
  primeiro: Lado
  bans: Record<Lado, string[]>
  picks: Record<Lado, string[]>
  /** Campeões já usados na série (Fearless). */
  bloqueados: string[]
}

/** campeaoId -> ajuste do patch atual, de -0,05 a 0,05 */
export type Patch = Record<string, number>

export interface ContextoDraft {
  mundo: Mundo
  escalacoes: Record<Lado, Escalacao>
  patch: Patch
}

export const outroLado = (l: Lado): Lado => (l === 'azul' ? 'vermelho' : 'azul')

export function iniciarDraft(primeiro: Lado, bloqueados: string[]): EstadoDraft {
  return {
    passo: 0,
    primeiro,
    bans: { azul: [], vermelho: [] },
    picks: { azul: [], vermelho: [] },
    bloqueados: [...bloqueados],
  }
}

export function proximaAcao(e: EstadoDraft, regras: Regras): { lado: Lado; tipo: 'ban' | 'pick' } | null {
  const passo = regras.draft[e.passo]
  if (!passo) return null
  return { lado: passo.vez === 1 ? e.primeiro : outroLado(e.primeiro), tipo: passo.tipo }
}

const TODAS_LIVRES = (1 << POSICOES.length) - 1
const bit = (p: Posicao) => 1 << POSICOES.indexOf(p)

/** Conjuntos de posições que podem sobrar para o time, conforme onde cada escolha joga. */
function posicoesLivres(picks: Campeao[]): number[] {
  let livres = new Set([TODAS_LIVRES])
  for (const c of picks) {
    const proximos = new Set<number>()
    for (const l of livres) {
      if (l & bit(c.posicao)) proximos.add(l & ~bit(c.posicao))
      if (c.posicao2 && l & bit(c.posicao2)) proximos.add(l & ~bit(c.posicao2))
    }
    livres = proximos
  }
  return [...livres]
}

/** Verifica se os dois times ainda conseguem um campeão da posição principal em cada posição livre. */
function daParaCompletar(livresA: number[], livresB: number[], sobram: number[]): boolean {
  return livresA.some((a) =>
    livresB.some((b) => sobram.every((n, i) => n >= ((a >> i) & 1) + ((b >> i) & 1))),
  )
}

export function campeoesLivres(e: EstadoDraft, mundo: Mundo): Campeao[] {
  const usados = new Set([...e.bloqueados, ...e.bans.azul, ...e.bans.vermelho, ...e.picks.azul, ...e.picks.vermelho])
  return mundo.campeoes.filter((c) => !usados.has(c.id))
}

/**
 * Bans e escolhas que ainda deixam os dois times preencherem as cinco posições.
 * Se isso já for impossível, qualquer campeão disponível vale (com a penalidade de fora de posição).
 */
export function opcoesValidas(e: EstadoDraft, ctx: ContextoDraft): string[] {
  const acao = proximaAcao(e, ctx.mundo.regras)
  if (!acao) return []
  const indice = indexar(ctx.mundo)
  const livres = campeoesLivres(e, ctx.mundo)
  const sobram = POSICOES.map((p) => livres.filter((c) => c.posicao === p).length)
  const picks = (l: Lado) => e.picks[l].map((id) => obterCampeao(indice, id))
  const meus = picks(acao.lado)
  const livresMeus = posicoesLivres(meus)
  const livresRival = posicoesLivres(picks(outroLado(acao.lado)))

  const validos = livres.filter((c) => {
    const depois = [...sobram]
    depois[POSICOES.indexOf(c.posicao)]!--
    const meusDepois = acao.tipo === 'pick' ? posicoesLivres([...meus, c]) : livresMeus
    return daParaCompletar(meusDepois, livresRival, depois)
  })
  return (validos.length > 0 ? validos : livres).map((c) => c.id)
}

export function aplicarAcao(e: EstadoDraft, campeaoId: string, ctx: ContextoDraft): EstadoDraft {
  if (!proximaAcao(e, ctx.mundo.regras)) throw new Error('O draft já terminou.')
  if (!opcoesValidas(e, ctx).includes(campeaoId)) throw new Error(`O campeão "${campeaoId}" não pode ser usado agora.`)
  return registrarAcao(e, campeaoId, ctx.mundo.regras)
}

/** Como aplicarAcao, mas para quem já sabe que o campeão é válido. */
export function registrarAcao(e: EstadoDraft, campeaoId: string, regras: Regras): EstadoDraft {
  const acao = proximaAcao(e, regras)
  if (!acao) throw new Error('O draft já terminou.')
  const lista = acao.tipo === 'ban' ? 'bans' : 'picks'
  return {
    ...e,
    passo: e.passo + 1,
    [lista]: { ...e[lista], [acao.lado]: [...e[lista][acao.lado], campeaoId] },
  }
}

export const jogaNaPosicao = (c: Campeao, p: Posicao) => c.posicao === p || c.posicao2 === p

/** Coloca cada campeão em uma posição: primeiro as naturais, depois a maior maestria. Aceita draft incompleto. */
export function distribuirParcial(
  picks: Campeao[],
  escalacao: Escalacao,
): Partial<Record<Posicao, string>> {
  let melhor: { nota: number; lugares: Posicao[] } = { nota: -Infinity, lugares: [] }
  const testar = (i: number, usadas: Posicao[], nota: number) => {
    if (i === picks.length) {
      if (nota > melhor.nota) melhor = { nota, lugares: usadas }
      return
    }
    const c = picks[i]!
    for (const p of POSICOES) {
      if (usadas.includes(p)) continue
      const maestria = (escalacao.jogadores[p].maestrias[c.id] ?? 0) / 100
      testar(i + 1, [...usadas, p], nota + maestria + (jogaNaPosicao(c, p) ? 0 : -10) + (c.posicao === p ? 0.01 : 0))
    }
  }
  testar(0, [], 0)
  return Object.fromEntries(melhor.lugares.map((p, i) => [p, picks[i]!.id]))
}

export function distribuirPosicoes(picks: string[], escalacao: Escalacao, campeoes: Campeao[]): Record<Posicao, string> {
  if (picks.length !== POSICOES.length) throw new Error('São necessários cinco campeões.')
  const indice = indexar({ campeoes })
  return distribuirParcial(picks.map((id) => obterCampeao(indice, id)), escalacao) as Record<Posicao, string>
}
