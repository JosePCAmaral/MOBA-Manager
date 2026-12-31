import { describe, expect, it } from 'vitest'
import { criarRng, escolherPeso, sortear, sortearEntre, sortearNormal } from '../../src/motor/rng'

describe('rng', () => {
  it('mesma semente, mesma sequência', () => {
    const a = criarRng('x')
    const b = criarRng('x')
    expect([sortear(a), sortear(a)]).toEqual([sortear(b), sortear(b)])
  })

  it('sementes diferentes, sequências diferentes', () => {
    expect(sortear(criarRng('x'))).not.toBe(sortear(criarRng('y')))
  })

  it('continua igual depois de serializar', () => {
    const a = criarRng('x')
    sortear(a)
    const b = JSON.parse(JSON.stringify(a))
    expect(sortear(a)).toBe(sortear(b))
  })

  it('é uniforme', () => {
    const r = criarRng('uniforme')
    const valores = Array.from({ length: 10_000 }, () => sortear(r))
    const media = valores.reduce((s, v) => s + v, 0) / valores.length
    expect(media).toBeGreaterThan(0.49)
    expect(media).toBeLessThan(0.51)
    expect(Math.min(...valores)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...valores)).toBeLessThan(1)
  })

  it('sortearEntre respeita os limites', () => {
    const r = criarRng('entre')
    for (let i = 0; i < 1000; i++) {
      const v = sortearEntre(r, 250, 450)
      expect(v).toBeGreaterThanOrEqual(250)
      expect(v).toBeLessThan(450)
    }
  })

  it('sortearNormal tem a média e o desvio pedidos', () => {
    const r = criarRng('normal')
    const v = Array.from({ length: 20_000 }, () => sortearNormal(r, 10, 2))
    const media = v.reduce((s, x) => s + x, 0) / v.length
    const desvio = Math.sqrt(v.reduce((s, x) => s + (x - media) ** 2, 0) / v.length)
    expect(media).toBeCloseTo(10, 1)
    expect(desvio).toBeCloseTo(2, 1)
  })

  it('escolherPeso segue os pesos', () => {
    const r = criarRng('peso')
    let a = 0
    for (let i = 0; i < 10_000; i++) if (escolherPeso(r, ['a', 'b'], (t) => (t === 'a' ? 3 : 1)) === 'a') a++
    expect(a / 10_000).toBeGreaterThan(0.73)
    expect(a / 10_000).toBeLessThan(0.77)
  })

  it('todos os pesos zero ainda devolve um item', () => {
    expect(['a', 'b']).toContain(escolherPeso(criarRng('x'), ['a', 'b'], () => 0))
  })
})
