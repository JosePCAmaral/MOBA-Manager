import { describe, expect, it } from 'vitest'
import { ajustarOver, calcularOver, multiplicadorMaestria } from '../../src/motor/jogador'
import { POSICOES } from '../../src/tipos'
import { atributosIguais, criarJogador } from '../fabricas'

const perfil = { rota: 78, farm: 70, mecanica: 80, teamfight: 76, macro: 88, comunicacao: 82, consistencia: 65, pressao: 74 }

describe('over', () => {
  it.each(POSICOES)('todos os atributos em 80 dão over 80: %s', (posicao) => {
    expect(calcularOver(criarJogador({ posicao, atributos: atributosIguais(80) }))).toBe(80)
  })

  it('macro pesa mais para o caçador que para o atirador', () => {
    const atributos = { ...atributosIguais(70), macro: 95 }
    expect(calcularOver(criarJogador({ posicao: 'cacador', atributos }))).toBeGreaterThan(
      calcularOver(criarJogador({ posicao: 'atirador', atributos })),
    )
  })

  it('ajustarOver chega ao alvo e mantém a ordem dos atributos', () => {
    const j = ajustarOver(criarJogador({ atributos: perfil }), 85)
    expect(calcularOver(j)).toBe(85)
    expect(j.atributos.macro).toBeGreaterThan(j.atributos.farm)
  })

  it('ajustarOver também reduz e não altera o original', () => {
    const original = criarJogador({ atributos: perfil })
    expect(calcularOver(ajustarOver(original, 60))).toBe(60)
    expect(original.atributos).toEqual(perfil)
  })

  it.each([1, 99])('ajustarOver para %i respeita os limites', (alvo) => {
    const j = ajustarOver(criarJogador({ atributos: perfil }), alvo)
    expect(calcularOver(j)).toBe(alvo)
    for (const v of Object.values(j.atributos)) {
      expect(v).toBeGreaterThanOrEqual(1)
      expect(v).toBeLessThanOrEqual(99)
    }
  })

  it('alvo fora de 1 a 99 vai para o limite', () => {
    expect(calcularOver(ajustarOver(criarJogador(), 150))).toBe(99)
  })
})

describe('maestria', () => {
  it.each([[100, 1], [90, 1], [89, 0.95], [70, 0.95], [69, 0.88], [40, 0.88], [39, 0.75], [0, 0.75]])(
    'maestria %i vale %f',
    (m, v) => expect(multiplicadorMaestria(m)).toBe(v),
  )
})
