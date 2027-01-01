import { calcularOver } from '../motor/jogador'
import type { Competicao, Mundo, Posicao } from '../tipos'
import { ligaTemJogos } from './consultas'
import type { Temporada } from './temporada'

export interface PontosRanking {
  /** ligaId -> pontos em torneios */
  ligas: Record<string, number>
  /** timeId -> pontos em ligas e torneios */
  times: Record<string, number>
}
export interface Posto { id: string; pontos: number }

/** Quanto vale cada ano: o atual, o passado e o retrasado. */
const PESOS = [3, 2, 1] as const
/** Quanto um ponto em torneio vale a mais para o time. */
const PESO_TORNEIO = 3

function somar(mundo: Mundo, t: Temporada, peso: number, total: PontosRanking) {
  const ligaDe = new Map(mundo.times.map((x) => [x.id, x.ligaId]))
  for (const c of mundo.competicoes) {
    const torneio = c.ligaId === undefined
    t.competicoes[c.id]?.classificacao?.forEach((time, i) => {
      const pontos = (c.pontos[i] ?? 0) * peso
      const liga = ligaDe.get(time)
      if (pontos === 0 || liga === undefined) return
      total.times[time] = (total.times[time] ?? 0) + pontos * (torneio ? PESO_TORNEIO : 1)
      if (torneio) total.ligas[liga] = (total.ligas[liga] ?? 0) + pontos
    })
  }
}

/** O que os dois últimos anos valem neste. `anteriores` vai do mais antigo ao mais recente. */
export function pontosAnteriores(mundo: Mundo, anteriores: Temporada[]): PontosRanking {
  const total: PontosRanking = { ligas: {}, times: {} }
  anteriores.slice(-2).reverse().forEach((t, i) => somar(mundo, t, PESOS[i + 1]!, total))
  return total
}

/** Do melhor ao pior, com os torneios já encerrados do ano. Empate segue o over médio dos melhores de cada posição. Só ligas com jogos. */
export function calcularRanking(mundo: Mundo, t: Temporada): { ligas: Posto[]; times: Posto[] } {
  const total: PontosRanking = { ligas: { ...t.pontosAnteriores.ligas }, times: { ...t.pontosAnteriores.times } }
  somar(mundo, t, PESOS[0], total)
  const comJogos = new Set(mundo.ligas.filter((l) => ligaTemJogos(mundo, l.id)).map((l) => l.id))
  const melhores = new Map<string, Partial<Record<Posicao, number>>>()
  for (const j of mundo.jogadores) {
    const doTime = melhores.get(j.timeId) ?? {}
    doTime[j.posicao] = Math.max(doTime[j.posicao] ?? 0, calcularOver(j))
    melhores.set(j.timeId, doTime)
  }
  const overs = (timeId: string) => Object.values(melhores.get(timeId) ?? {})
  const media = (v: number[]) => (v.length > 0 ? v.reduce((s, x) => s + x, 0) / v.length : 0)
  const overDaLiga = (id: string) => media(mundo.times.filter((x) => x.ligaId === id).flatMap((x) => overs(x.id)))
  const ordenar = (ids: string[], pontos: Record<string, number>, over: (id: string) => number) =>
    ids.map((id) => ({ id, pontos: pontos[id] ?? 0, over: over(id) }))
      .sort((x, y) => y.pontos - x.pontos || y.over - x.over || (x.id < y.id ? -1 : 1))
      .map(({ id, pontos }): Posto => ({ id, pontos }))
  return {
    ligas: ordenar([...comJogos], total.ligas, overDaLiga),
    times: ordenar(mundo.times.filter((x) => comJogos.has(x.ligaId)).map((x) => x.id), total.times, (id) => media(overs(id))),
  }
}

/** As etapas da liga, da mais recente à primeira, só as encerradas. */
export function etapasEncerradas(mundo: Mundo, t: Temporada, ligaId: string): Competicao[] {
  return mundo.competicoes.filter((c) => c.ligaId === ligaId && t.competicoes[c.id]?.classificacao).sort((x, y) => y.etapa! - x.etapa!)
}

/** Os times da liga pelos pontos das etapas do ano. Empate segue a etapa mais recente e, sem ela, o ranking. */
export function pontosDoAno(mundo: Mundo, t: Temporada, ligaId: string): { timeId: string; pontos: number }[] {
  const etapas = etapasEncerradas(mundo, t, ligaId)
  const ranking = calcularRanking(mundo, t).times.map((x) => x.id)
  const lugar = (lista: string[], id: string) => (lista.includes(id) ? lista.indexOf(id) : Infinity)
  const recente = etapas[0] ? t.competicoes[etapas[0].id]!.classificacao! : []
  return mundo.times.filter((x) => x.ligaId === ligaId)
    .map(({ id }) => ({ timeId: id, pontos: etapas.reduce((n, c) => n + (c.pontos[lugar(t.competicoes[c.id]!.classificacao!, id)] ?? 0), 0) }))
    .sort((x, y) => {
      if (x.pontos !== y.pontos) return y.pontos - x.pontos
      const [lx, ly] = [lugar(recente, x.timeId), lugar(recente, y.timeId)]
      return lx !== ly ? (lx < ly ? -1 : 1) : ranking.indexOf(x.timeId) - ranking.indexOf(y.timeId)
    })
}
