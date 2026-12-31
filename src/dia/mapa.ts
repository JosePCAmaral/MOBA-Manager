import type { Rota } from '../motor/estado'
import type { Lado } from '../tipos'

/** O mapa tem 400 x 400, com a base azul embaixo à esquerda. O lado vermelho é o azul girado meia volta. */
export const TAMANHO_MAPA = 400
export type Ponto = readonly [x: number, y: number]
export const girar = ([x, y]: Ponto): Ponto => [TAMANHO_MAPA - x, TAMANHO_MAPA - y]

/** Cada rota, da base azul até a vermelha. */
export const CAMINHOS: Record<Rota, Ponto[]> = {
  topo: [[34, 330], [30, 200], [32, 92], [44, 52], [92, 32], [200, 30], [330, 34]],
  meio: [[72, 328], [200, 200], [328, 72]],
  baixo: [[70, 366], [200, 370], [308, 368], [348, 356], [368, 308], [370, 200], [366, 70]],
}
export const BASES: Record<Lado, Ponto> = { azul: [36, 364], vermelho: [364, 36] }
/** Acampamentos do lado azul. */
export const ACAMPAMENTOS: Ponto[] = [[62, 170], [104, 184], [102, 230], [186, 256], [212, 294], [230, 332]]
/** O Batedor e, mais tarde, o Colosso. */
export const COVIL_BATEDOR: Ponto = [142, 108]
export const COVIL_DRAGAO: Ponto = [258, 292]

const TORRES_AZUIS: Record<Rota, Ponto[]> = {
  topo: [[32, 284], [31, 215], [33, 120]],
  meio: [[92, 310], [130, 274], [168, 234]],
  baixo: [[118, 370], [190, 372], [285, 370]],
}
const giradas = (torres: Ponto[]) => torres.map(girar)
/** O pé de cada torre, da mais perto da base até a de fora, que cai primeiro. */
export const TORRES: Record<Lado, Record<Rota, Ponto[]>> = {
  azul: TORRES_AZUIS,
  // Girar o mapa troca o topo pelo baixo.
  vermelho: { topo: giradas(TORRES_AZUIS.baixo), meio: giradas(TORRES_AZUIS.meio), baixo: giradas(TORRES_AZUIS.topo) },
}

/** Ponto do caminho a uma fração do comprimento: 0 é a base azul, e 1, a vermelha. */
export function pontoDaRota(rota: Rota, fracao: number): Ponto {
  const p = CAMINHOS[rota]
  const trechos = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i]![0], b[1] - p[i]![1]))
  let resto = Math.min(1, Math.max(0, fracao)) * trechos.reduce((s, t) => s + t, 0)
  for (const [i, tamanho] of trechos.entries()) {
    if (resto <= tamanho || i === trechos.length - 1) return entre(p[i]!, p[i + 1]!, Math.min(1, resto / tamanho))
    resto -= tamanho
  }
  return p[0]!
}
export const entre = (a: Ponto, b: Ponto, f: number): Ponto => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
