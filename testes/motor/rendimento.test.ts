import { describe, expect, it } from 'vitest'
import {
  chanceDisputa, faseDoMinuto, forcaTime, rendimento, sortearVariacao, type ContextoRendimento,
} from '../../src/motor/rendimento'
import { criarRng } from '../../src/motor/rng'
import type { Campeao, Jogador } from '../../src/tipos'
import { atributosIguais, criarCampeao, criarJogador } from '../fabricas'

const neutro = { forma: 0, moral: 0, energia: 0 }
const base: ContextoRendimento = { minuto: 20, patch: {}, decisivo: false, variacao: 0, diferencaOuro: 0 }
const campeao = criarCampeao()
const jogador = (over: number, maestria: number, p: Partial<Jogador> = {}) =>
  criarJogador({ atributos: atributosIguais(over), maestrias: { c1: maestria }, ...p })
const calc = (j: Jogador, ctx: Partial<ContextoRendimento> = {}, c: Campeao = campeao, estado = neutro) =>
  rendimento(j, c, 'meio', estado, { ...base, ...ctx })

describe('rendimento', () => {
  it.each([[0, 'inicio'], [13, 'inicio'], [14, 'meio'], [25, 'meio'], [26, 'fim'], [50, 'fim']])(
    'minuto %i é %s', (m, f) => expect(faseDoMinuto(m)).toBe(f),
  )

  it('jogador 85 improvisado rende menos que um 78 no main', () => {
    expect(calc(jogador(85, 10))).toBeLessThan(calc(jogador(78, 95)))
  })

  it('confortável com patch +4% supera main com -4%', () => {
    expect(calc(jogador(85, 80), { patch: { c1: 0.04 } })).toBeGreaterThan(calc(jogador(85, 95), { patch: { c1: -0.04 } }))
  })

  it('maestria não altera a parte coletiva', () => {
    const coletivo = (m: number) => calc(jogador(1, m, { atributos: { ...atributosIguais(1), macro: 99, comunicacao: 99 } }))
    // A parte individual vale 0,5 x 1; só ela pode mudar.
    expect(coletivo(95) - coletivo(10)).toBeLessThan(0.2)
  })

  it('usa os atributos da fase', () => {
    const rota = jogador(70, 95, { atributos: { ...atributosIguais(70), rota: 99 } })
    expect(calc(rota, { minuto: 5 })).toBeGreaterThan(calc(jogador(70, 95), { minuto: 5 }))
    expect(calc(rota, { minuto: 30 })).toBe(calc(jogador(70, 95), { minuto: 30 }))
  })

  it('campeão rende conforme a força na fase', () => {
    const tardio = criarCampeao({ forca: { inicio: 1, meio: 5, fim: 10 } })
    const j = jogador(80, 95)
    expect(calc(j, { minuto: 5 }, tardio)).toBeCloseTo(80 * 0.92, 5)
    expect(calc(j, { minuto: 30 }, tardio)).toBeCloseTo(80 * 1.08, 5)
  })

  it('pressão só conta em jogo decisivo', () => {
    const frio = jogador(80, 95, { atributos: { ...atributosIguais(80), pressao: 99 } })
    const nervoso = jogador(80, 95, { atributos: { ...atributosIguais(80), pressao: 1 } })
    expect(calc(frio)).toBe(calc(nervoso))
    expect(calc(frio, { decisivo: true }) / calc(nervoso, { decisivo: true })).toBeCloseTo(1.04 / 0.96, 5)
  })

  it('forma, moral, energia e variação somam', () => {
    const j = jogador(80, 95)
    expect(calc(j, {}, campeao, { forma: 0.03, moral: 0.03, energia: -0.02 }) / calc(j)).toBeCloseTo(1.04, 5)
    expect(calc(j, { variacao: -0.05 }) / calc(j)).toBeCloseTo(0.95, 5)
  })

  it('fora da posição do campeão rende menos', () => {
    const j = jogador(80, 95)
    expect(rendimento(j, campeao, 'topo', neutro, base)).toBeLessThan(rendimento(j, campeao, 'meio', neutro, base))
  })

  it.each([
    ['bolaDeNeve', { diferencaOuro: 5000 }, { diferencaOuro: -5000 }],
    ['escala', { minuto: 35 }, { minuto: 27 }],
    ['invasor', { minuto: 9 }, { minuto: 10 }],
  ] as const)('traço %s muda o rendimento', (traco, forte, fraco) => {
    const c = criarCampeao({ traco })
    const j = jogador(80, 95)
    expect(calc(j, forte, c)).toBeGreaterThan(calc(j, fraco, c))
  })
})

describe('variação', () => {
  it('jogador consistente oscila menos', () => {
    const desvio = (consistencia: number) => {
      const r = criarRng('v')
      const j = criarJogador({ atributos: { ...atributosIguais(80), consistencia } })
      const v = Array.from({ length: 3000 }, () => sortearVariacao(j, r))
      return Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length)
    }
    expect(desvio(95)).toBeCloseTo(0.013, 2)
    expect(desvio(30)).toBeGreaterThan(desvio(95) * 2)
  })
})

describe('disputa', () => {
  it('ouro e draft aumentam a força do time', () => {
    const r = [80, 80, 80, 80, 80]
    expect(forcaTime(r, 0.05, 0)).toBeGreaterThan(forcaTime(r, 0, 0))
    expect(forcaTime(r, 0, 5000)).toBeGreaterThan(forcaTime(r, 0, 0))
    const ganho = (o: number) => forcaTime(r, 0, o + 1000) - forcaTime(r, 0, o)
    expect(ganho(0)).toBeGreaterThan(ganho(10_000))
  })

  it('forças iguais dão 0,5, e as chances dos dois lados somam 1', () => {
    expect(chanceDisputa(80, 80)).toBe(0.5)
    expect(chanceDisputa(85, 80) + chanceDisputa(80, 85)).toBeCloseTo(1, 10)
    expect(chanceDisputa(85, 80)).toBeGreaterThan(0.5)
  })

  it('fica entre 0,02 e 0,98, sem NaN', () => {
    expect(chanceDisputa(99, 1)).toBe(0.98)
    expect(chanceDisputa(1, 99)).toBe(0.02)
    expect(chanceDisputa(0, 0)).toBe(0.5)
  })
})
