import type { ConfigFase, Formato, Serie } from '../../src/mundo/formatos/formato'
import type { ResumoSerie } from '../../src/mundo/simularSerie'
import { criarRng, sortear } from '../../src/motor/rng'

export const nomes = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`)
export const fase = (extra: Partial<ConfigFase> = {}): ConfigFase => ({
  tipo: 'todosContraTodos', grupos: 1, avancam: 1, semente: 'fase', regioes: {}, ...extra,
})

/** Um resultado só com o que a tabela usa. `minutos` vale para todos os jogos. */
export function placar(a: number, b: number, minutos = 30): ResumoSerie {
  const jogo = (vencedor: 'a' | 'b') => ({ vencedor, minutos, abates: { a: 0, b: 0 }, campeoes: { a: {} as never, b: {} as never }, bans: [], stats: [] })
  return {
    placar: { a, b }, vencedor: a > b ? 'a' : 'b',
    jogos: [...Array.from({ length: a }, () => jogo('a')), ...Array.from({ length: b }, () => jogo('b'))],
  }
}

/** Uma série já jogada, para montar tabelas à mão. */
export const jogada = (a: string, b: string, pa: number, pb: number, minutos?: number): Serie =>
  ({ id: `${a}-${b}`, rodada: 1, grupo: 0, a, b, decisiva: false, lugar: { numero: 0, total: 1 }, dia: 0, resultado: placar(pa, pb, minutos) })

/** Joga a fase até o fim com resultados sorteados, ou com quem `vence` disser. */
export function jogarFase(f: Formato, times: string[], c: ConfigFase, vence?: (s: Serie) => 'a' | 'b'): Serie[] {
  const r = criarRng(`resultados:${c.semente}`)
  let feitas: Serie[] = []
  for (let i = 0; i < 100; i++) {
    const novas = f.proximas(times, feitas, c)
    if (novas.length === 0) return feitas
    feitas = [...feitas, ...novas.map((s): Serie => {
      const serie = { ...s, dia: s.rodada }
      const ganhou = vence?.(serie) ?? (sortear(r) < 0.5 ? 'a' : 'b')
      const perdedor = Math.floor(sortear(r) * 2)
      return { ...serie, resultado: ganhou === 'a' ? placar(2, perdedor) : placar(perdedor, 2) }
    })]
  }
  throw new Error('A fase não terminou.')
}
