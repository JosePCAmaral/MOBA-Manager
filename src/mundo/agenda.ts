export const DIAS_DA_SEMANA = 7

/**
 * Os dias de cada rodada. As rodadas se repartem pelas semanas, e as primeiras recebem as que sobram.
 * `semana` começa em 1, e em `dias` 0 é segunda-feira.
 */
export function distribuirDias(rodadas: number, semana: number, semanas: number, dias: number[]): number[][] {
  const cabem = semanas * dias.length
  if (rodadas > cabem) throw new Error(`${rodadas} rodadas não cabem em ${cabem} dias de jogo.`)
  const blocos: number[][] = []
  for (let w = 0; w < semanas; w++) {
    const naSemana = Math.floor(rodadas / semanas) + (w < rodadas % semanas ? 1 : 0)
    const primeiro = (semana - 1 + w) * DIAS_DA_SEMANA
    for (let r = 0; r < naSemana; r++) {
      const [de, ate] = [r, r + 1].map((x) => Math.floor((x * dias.length) / naSemana))
      blocos.push(dias.slice(de, ate).map((d) => primeiro + d))
    }
  }
  return blocos
}

/** O dia da série de número `i` entre as `total` da rodada. Com dias sobrando, usa os últimos: a final fecha a semana. */
export function diaDaSerie(bloco: number[], i: number, total: number): number {
  return bloco[total <= bloco.length ? bloco.length - total + i : Math.floor((i * bloco.length) / total)]!
}
