import { describe, expect, it } from 'vitest'
import { simularSerie } from '../../src/mundo/simularSerie'
import type { ConfigSerie } from '../../src/motor/serie'
import { POSICOES } from '../../src/tipos'
import { criarEscalacao, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const config = (extra: Partial<ConfigSerie> = {}): ConfigSerie => ({
  semente: 's', mundo, escalacoes: { a: criarEscalacao(75, 't1'), b: criarEscalacao(75, 't2') },
  melhorDe: 5, patch: {}, decisivo: false, escolheNoPrimeiro: 'a', ...extra,
})
const sementes = Array.from({ length: 12 }, (_, i) => `s${i}`)

describe('série entre times da IA', () => {
  it.each([[1, 1], [3, 2], [5, 3]] as const)('MD%i acaba quando alguém tem %i vitória(s)', (melhorDe, precisa) => {
    for (const semente of sementes) {
      const s = simularSerie(config({ melhorDe, semente }))
      expect(s.placar[s.vencedor]).toBe(precisa)
      expect(s.placar[s.vencedor === 'a' ? 'b' : 'a']).toBeLessThan(precisa)
      expect(s.jogos).toHaveLength(s.placar.a + s.placar.b)
      expect(s.jogos.filter((j) => j.vencedor === 'a')).toHaveLength(s.placar.a)
      expect(s.jogos.at(-1)!.vencedor).toBe(s.vencedor)
    }
  })

  it('com Fearless, nenhum campeão escolhido se repete, e sem ele a escolha é livre', () => {
    const escolhas = (fearless: boolean) => sementes.map((semente) =>
      simularSerie(config({ semente, mundo: { ...mundo, regras: { ...mundo.regras, fearless } } }))
        .jogos.flatMap((j) => [...POSICOES.map((p) => j.campeoes.a[p]), ...POSICOES.map((p) => j.campeoes.b[p])]))
    for (const usados of escolhas(true)) expect(new Set(usados).size).toBe(usados.length)
    expect(escolhas(false).some((usados) => new Set(usados).size < usados.length)).toBe(true)
  })

  it('a mesma semente dá a mesma série, e outra semente dá outra', () => {
    expect(simularSerie(config())).toEqual(simularSerie(config()))
    expect(simularSerie(config({ semente: 'outra' }))).not.toEqual(simularSerie(config()))
  })

  it('os números de cada jogo batem entre si', () => {
    for (const j of simularSerie(config()).jogos) {
      expect(j.bans).toHaveLength(10)
      expect(j.stats).toHaveLength(10)
      expect(j.stats.map((s) => s.jogadorId.slice(0, 2))).toEqual([...Array(5).fill('t1'), ...Array(5).fill('t2')])
      const soma = (time: string, k: 'abates' | 'mortes') => j.stats.filter((s) => s.jogadorId.startsWith(time)).reduce((n, s) => n + s[k], 0)
      expect(j.abates).toEqual({ a: soma('t1', 'abates'), b: soma('t2', 'abates') })
      expect(soma('t1', 'mortes')).toBe(j.abates.b)
      expect(soma('t2', 'mortes')).toBe(j.abates.a)
    }
  })

  it('o time muito mais forte vence, seja ele a ou b', () => {
    const forte = criarEscalacao(95, 't1')
    const fraco = criarEscalacao(55, 't2')
    for (const semente of sementes) {
      expect(simularSerie(config({ semente, escalacoes: { a: forte, b: fraco } })).vencedor).toBe('a')
      expect(simularSerie(config({ semente, escalacoes: { a: fraco, b: forte } })).vencedor).toBe('b')
    }
  })

  it('o resultado é só dados', () => {
    const s = simularSerie(config())
    expect(JSON.parse(JSON.stringify(s))).toEqual(s)
  })
})
