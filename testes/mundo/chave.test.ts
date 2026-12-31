import { describe, expect, it } from 'vitest'
import { desenharChave } from '../../src/mundo/formatos/chave'
import { FORMATOS, type Serie } from '../../src/mundo/formatos/formato'
import { fase, jogarFase, nomes } from './apoio'

const DUPLA = FORMATOS.eliminacao_dupla
const SIMPLES = FORMATOS.eliminacao
const dupla = (avancam: number, semente = 'x', grupos = 1) => fase({ tipo: 'eliminacao_dupla', avancam, semente, grupos })
const simples = (semente = 'x') => fase({ tipo: 'eliminacao', semente })
const derrotas = (t: string, series: Serie[]) => series.filter((s) => (s.resultado!.vencedor === 'a' ? s.b : s.a) === t).length
const par = (s: Pick<Serie, 'a' | 'b'>) => [s.a, s.b].sort().join(' x ')
/** Vence sempre o cabeça de chave melhor. */
const favorito = (s: Serie) => (Number(s.a.slice(1)) < Number(s.b.slice(1)) ? 'a' : 'b')

describe('eliminação dupla', () => {
  it.each([[8, 1, 14, 6], [6, 1, 8, 5], [4, 1, 6, 4], [4, 2, 5, 3]])('com %i times e %i vaga(s) tem %i séries em %i rodadas', (n, avancam, total, rodadas) => {
    const series = jogarFase(DUPLA, nomes(n), dupla(avancam))
    expect(series).toHaveLength(total)
    expect(DUPLA.rodadas(nomes(n), dupla(avancam))).toBe(rodadas)
    expect(Math.max(...series.map((s) => s.rodada))).toBe(rodadas)
    expect(new Set(series.map((s) => s.id)).size).toBe(total)
  })

  it('só sai quem perdeu duas vezes, menos o vice, que pode perder só a final', () => {
    for (let i = 0; i < 200; i++) {
      const n = [4, 6, 8][i % 3]!
      const c = dupla(1, `chave${i}`)
      const series = jogarFase(DUPLA, nomes(n), c)
      const [campeao, vice, ...resto] = DUPLA.classificar(nomes(n), series, c)
      expect(derrotas(campeao!, series)).toBeLessThanOrEqual(1)
      expect(derrotas(vice!, series)).toBeGreaterThanOrEqual(1)
      // Com 6 times, o 5º e o 6º já começam na inferior e caem na primeira derrota.
      for (const t of resto) expect(derrotas(t, series)).toBe(n === 6 && ['t5', 't6'].includes(t) ? 1 : 2)
    }
  })

  it('ninguém joga duas vezes na mesma rodada', () => {
    for (let i = 0; i < 60; i++) {
      const series = jogarFase(DUPLA, nomes([4, 6, 8][i % 3]!), dupla(1, `r${i}`))
      for (const r of new Set(series.map((s) => s.rodada))) {
        const times = series.filter((s) => s.rodada === r).flatMap((s) => [s.a, s.b])
        expect(new Set(times).size).toBe(times.length)
      }
    }
  })

  it('com 6 times, o 5º e o 6º começam na inferior', () => {
    const primeira = DUPLA.proximas(nomes(6), [], dupla(1))
    expect(primeira.map(par)).toEqual(['t1 x t4', 't2 x t3'])
    const series = jogarFase(DUPLA, nomes(6), dupla(1), favorito)
    expect(series.filter((s) => s.rodada === 2).map(par)).toEqual(['t1 x t2', 't4 x t5', 't3 x t6'])
  })

  it('com 8 times, quem cai na segunda rodada pega alguém da outra metade', () => {
    for (let i = 0; i < 100; i++) {
      const series = jogarFase(DUPLA, nomes(8), dupla(1, `m${i}`))
      const antes = new Set(series.filter((s) => s.rodada < 3).map(par))
      for (const s of series.filter((x) => x.rodada === 3)) expect(antes.has(par(s))).toBe(false)
    }
  })

  it('com os favoritos sempre vencendo, a classificação segue a ordem de entrada', () => {
    for (const n of [4, 6, 8]) {
      expect(DUPLA.classificar(nomes(n), jogarFase(DUPLA, nomes(n), dupla(1), favorito), dupla(1))).toEqual(nomes(n))
    }
  })

  it('dois grupos de 4 com duas vagas cada: 1A, 1B, 2A, 2B', () => {
    const c = dupla(4, 'x', 2)
    const series = jogarFase(DUPLA, nomes(8), c, favorito)
    expect(series).toHaveLength(10)
    expect(series.filter((s) => s.rodada === 1).map(par)).toEqual(['t1 x t8', 't4 x t5', 't2 x t7', 't3 x t6'])
    expect(DUPLA.classificar(nomes(8), series, c).slice(0, 4)).toEqual(['t1', 't2', 't4', 't3'])
  })

  it('quem veio da superior tem a preferência na final', () => {
    for (let i = 0; i < 40; i++) {
      const series = jogarFase(DUPLA, nomes(8), dupla(1, `f${i}`))
      const final = series.at(-1)!
      expect(derrotas(final.a, series.slice(0, -1))).toBe(0)
      expect(derrotas(final.b, series.slice(0, -1))).toBe(1)
    }
  })
})

describe('eliminação simples', () => {
  it.each([[2, 1], [4, 2], [8, 3], [16, 4]])('com %i times são %i rodadas, e cada derrota elimina', (n, rodadas) => {
    const series = jogarFase(SIMPLES, nomes(n), simples())
    expect(series).toHaveLength(n - 1)
    expect(SIMPLES.rodadas(nomes(n), simples())).toBe(rodadas)
    const [campeao, ...resto] = SIMPLES.classificar(nomes(n), series, simples())
    expect(derrotas(campeao!, series)).toBe(0)
    for (const t of resto) expect(derrotas(t, series)).toBe(1)
    expect(new Set([campeao, ...resto]).size).toBe(n)
  })

  it('com 8 times: 1 x 8, 4 x 5, 2 x 7, 3 x 6, e o 1 só cruza com o 2 na final', () => {
    const series = jogarFase(SIMPLES, nomes(8), simples(), favorito)
    expect(series.slice(0, 4).map(par)).toEqual(['t1 x t8', 't4 x t5', 't2 x t7', 't3 x t6'])
    expect(par(series.at(-1)!)).toBe('t1 x t2')
    expect(SIMPLES.classificar(nomes(8), series, simples())).toEqual(nomes(8))
  })
})

describe('chaves em geral', () => {
  it('tamanho que o formato não aceita lança erro com a causa', () => {
    expect(() => DUPLA.proximas(nomes(5), [], dupla(1))).toThrow('A eliminação dupla aceita 4, 6 ou 8 times por grupo, e há 5.')
    expect(() => SIMPLES.proximas(nomes(6), [], simples())).toThrow('A eliminação simples aceita 2, 4, 8 ou 16 times por grupo, e há 6.')
  })

  it('o desenho tem todas as casas desde o começo e recebe os times conforme os resultados', () => {
    const c = dupla(1)
    const vazia = desenharChave(nomes(8), [], c)
    expect(vazia).toHaveLength(14)
    expect(vazia.filter((x) => x.a && x.b)).toHaveLength(4)
    expect(vazia.filter((x) => x.chave === 'final')).toEqual([expect.objectContaining({ a: null, b: null })])
    expect(new Set(vazia.map((x) => `${x.chave} ${x.coluna} ${x.linha}`)).size).toBe(14)
    const series = jogarFase(DUPLA, nomes(8), c)
    for (const casa of desenharChave(nomes(8), series, c)) {
      const s = series.find((x) => x.id === casa.id)!
      expect([casa.a, casa.b]).toEqual([s.a, s.b])
    }
  })

  it('o número da série na rodada vai de 0 ao total, mesmo criada em momentos diferentes', () => {
    const series = jogarFase(DUPLA, nomes(8), dupla(4, 'x', 2))
    for (const r of [1, 2, 3]) {
      const lugares = series.filter((s) => s.rodada === r).map((s) => s.lugar)
      expect(lugares.map((l) => l.numero).sort()).toEqual(lugares.map((_, i) => i))
      expect(new Set(lugares.map((l) => l.total))).toEqual(new Set([lugares.length]))
    }
  })
})
