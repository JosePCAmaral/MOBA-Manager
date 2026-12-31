import { embaralhar } from '../sorteio'
import { montarTabela } from '../classificacao'
import type { Formato, SerieNova } from './formato'
import { dividirEmGrupos, intercalar } from './grupos'

const rodadasDe = (n: number) => (n % 2 === 0 ? n - 1 : n)

/** Método do círculo: um time fica parado e os outros giram. Com número ímpar, há uma folga por rodada. */
function calendario(times: string[], grupo: number): Omit<SerieNova, 'lugar'>[] {
  const roda: (string | null)[] = times.length % 2 === 0 ? [...times] : [...times, null]
  const series: Omit<SerieNova, 'lugar'>[] = []
  for (let r = 0; r < roda.length - 1; r++) {
    for (let i = 0; i < roda.length / 2; i++) {
      const [x, y] = [roda[i]!, roda[roda.length - 1 - i]!]
      if (x === null || y === null) continue
      // Alterna quem tem a preferência no primeiro jogo da série.
      const [a, b] = (r + i) % 2 === 0 ? [x, y] : [y, x]
      series.push({ id: `g${grupo + 1}r${r + 1}s${i + 1}`, rodada: r + 1, grupo, a, b, decisiva: false })
    }
    roda.splice(1, 0, roda.pop()!)
  }
  return series
}

export const todosContraTodos: Formato = {
  rodadas: (times, c) => Math.max(...dividirEmGrupos(times, c.grupos).map((g) => rodadasDe(g.length))),
  proximas(times, feitas, c) {
    if (feitas.length > 0) return []
    const series = dividirEmGrupos(times, c.grupos).flatMap((g, i) => calendario(embaralhar(g, `${c.semente}:calendario:${i}`), i))
    return Array.from({ length: this.rodadas(times, c) }, (_, r) => series.filter((s) => s.rodada === r + 1))
      .flatMap((daRodada) => daRodada.map((s, i) => ({ ...s, lugar: { numero: i, total: daRodada.length } })))
  },
  classificar: (times, feitas, c) =>
    intercalar(dividirEmGrupos(times, c.grupos).map((g, i) =>
      montarTabela(g, feitas.filter((s) => s.grupo === i), c.semente).map((l) => l.timeId))),
}
