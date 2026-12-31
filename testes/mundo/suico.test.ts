import { describe, expect, it } from 'vitest'
import { FORMATOS, type Serie } from '../../src/mundo/formatos/formato'
import { fase, jogarFase, nomes } from './apoio'

const SUICO = FORMATOS.suico
/** Quatro regiões com quatro times cada, na ordem das vagas: r1, r2, r3, r4, r1... */
const regioes = Object.fromEntries(nomes(16).map((t, i) => [t, `r${i % 4}`]))
const config = (semente = 'x', extra = {}) => fase({ tipo: 'suico', avancam: 8, semente, regioes, ...extra })
const par = (s: Pick<Serie, 'a' | 'b'>) => [s.a, s.b].sort().join(' x ')
function campanha(t: string, series: Serie[]) {
  const dele = series.filter((s) => s.a === t || s.b === t)
  const vitorias = dele.filter((s) => (s.resultado!.vencedor === 'a' ? s.a : s.b) === t).length
  return `${vitorias}-${dele.length - vitorias}`
}
/** Todas as formas de juntar os times dois a dois. */
function combinacoes(times: string[]): string[][] {
  if (times.length === 0) return [[]]
  const [x, ...resto] = times
  return resto.flatMap((y) => combinacoes(resto.filter((z) => z !== y)).map((c) => [par({ a: x!, b: y }), ...c]))
}

describe('fase suíça', () => {
  it('com 16 times: 5 rodadas, 33 séries, 8 classificados com 3 vitórias e 8 eliminados com 3 derrotas', () => {
    expect(SUICO.rodadas(nomes(16), config())).toBe(5)
    for (let i = 0; i < 50; i++) {
      const c = config(`s${i}`)
      const series = jogarFase(SUICO, nomes(16), c)
      expect(series).toHaveLength(33)
      const ordem = SUICO.classificar(nomes(16), series, c)
      expect(new Set(ordem).size).toBe(16)
      const finais = ordem.map((t) => campanha(t, series))
      expect(finais).toEqual(['3-0', '3-0', '3-1', '3-1', '3-1', '3-2', '3-2', '3-2', '2-3', '2-3', '2-3', '1-3', '1-3', '1-3', '0-3', '0-3'])
    }
  })

  it('só se enfrentam times de mesma campanha', () => {
    const series = jogarFase(SUICO, nomes(16), config())
    for (const s of series) {
      const antes = series.filter((x) => x.rodada < s.rodada)
      expect(campanha(s.a, antes)).toBe(campanha(s.b, antes))
    }
  })

  it('nenhum confronto se repete quando há outra combinação', () => {
    for (let i = 0; i < 500; i++) {
      const series = jogarFase(SUICO, nomes(16), config(`rep${i}`))
      for (const s of series) {
        const antes = series.filter((x) => x.rodada < s.rodada)
        const feitos = new Set(antes.map(par))
        if (!feitos.has(par(s))) continue
        const iguais = nomes(16).filter((t) => campanha(t, antes) === campanha(s.a, antes))
        expect(combinacoes(iguais).every((c) => c.some((p) => feitos.has(p)))).toBe(true)
      }
    }
  })

  it('a primeira rodada junta os mais fortes com os mais fracos, sem times da mesma região', () => {
    for (let i = 0; i < 100; i++) {
      const primeira = SUICO.proximas(nomes(16), [], config(`p${i}`))
      expect(primeira).toHaveLength(8)
      for (const s of primeira) {
        expect(regioes[s.a]).not.toBe(regioes[s.b])
        const potes = [s.a, s.b].map((t) => Math.floor(nomes(16).indexOf(t) / 4)).sort()
        expect(potes[0]! + potes[1]!).toBe(3)
      }
    }
  })

  it('se for impossível separar as regiões, a rodada acontece mesmo assim', () => {
    const iguais = Object.fromEntries(nomes(16).map((t) => [t, 'r1']))
    expect(SUICO.proximas(nomes(16), [], config('x', { regioes: iguais }))).toHaveLength(8)
  })

  it('só é decisiva a série que pode classificar ou eliminar', () => {
    const series = jogarFase(SUICO, nomes(16), config())
    expect(series.filter((s) => s.decisiva)).toHaveLength(13)
    for (const s of series) {
      const campanhaAntes = campanha(s.a, series.filter((x) => x.rodada < s.rodada))
      expect(s.decisiva).toBe(!['0-0', '1-0', '0-1', '1-1'].includes(campanhaAntes))
    }
  })

  it('a rodada seguinte só sai com a anterior completa', () => {
    const primeira = SUICO.proximas(nomes(16), [], config()).map((s) => ({ ...s, dia: 0 }))
    expect(SUICO.proximas(nomes(16), primeira, config())).toEqual([])
  })

  it('no mata-mata, quem fez 3 a 0 pega quem fez 3 a 2, em metades opostas', () => {
    const c = config()
    const series = jogarFase(SUICO, nomes(16), c)
    const oito = SUICO.classificar(nomes(16), series, c).slice(0, 8)
    const quartas = FORMATOS.eliminacao.proximas(oito, [], fase({ tipo: 'eliminacao' }))
    const de30 = quartas.map((s, i) => ({ i, ...s })).filter((s) => campanha(s.a, series) === '3-0')
    expect(de30.map((s) => Math.floor(s.i / 2))).toEqual([0, 1])
    for (const s of de30) expect(campanha(s.b, series)).toBe('3-2')
  })

  it('com 8 times: 2 vitórias classificam', () => {
    const c = config('x', { avancam: 4 })
    const series = jogarFase(SUICO, nomes(8), c)
    expect(SUICO.rodadas(nomes(8), c)).toBe(3)
    expect(SUICO.classificar(nomes(8), series, c).slice(0, 4).map((t) => campanha(t, series)[0])).toEqual(['2', '2', '2', '2'])
  })

  it('número de times que não fecha lança erro com a causa', () => {
    expect(() => SUICO.proximas(nomes(12), [], config())).toThrow('A fase suíça aceita 8 ou 16 times, e há 12.')
  })
})
