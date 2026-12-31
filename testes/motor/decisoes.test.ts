import { describe, expect, it } from 'vitest'
import { classificarRisco, montarDecisao, resolverPosturas, type Postura, type TipoDecisao } from '../../src/motor/decisoes'
import { criarPartida } from '../../src/motor/partida'
import { criarConfig, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const TIPOS: Exclude<TipoDecisao, 'defesa'>[] = [
  'planoInicial', 'emboscada', 'dragao', 'batedor', 'mergulho', 'colosso', 'pressaoLateral', 'cerco', 'lutaDecisiva', 'aposLuta',
]

describe('pontos de ação', () => {
  it.each(TIPOS)('%s tem de 2 a 4 opções por lado, com pelo menos duas posturas e textos', (tipo) => {
    const d = montarDecisao(criarPartida(criarConfig('a', 75, 75, mundo)), tipo, 'azul')
    for (const opcoes of Object.values(d.opcoes)) {
      expect(opcoes.length).toBeGreaterThanOrEqual(2)
      expect(opcoes.length).toBeLessThanOrEqual(4)
      expect(new Set(opcoes.map((o) => o.postura)).size).toBeGreaterThanOrEqual(2)
      expect(new Set(opcoes.map((o) => o.id)).size).toBe(opcoes.length)
      for (const o of opcoes) {
        expect(o.texto.length).toBeGreaterThan(3)
        expect(o.dica.length).toBeGreaterThan(3)
        expect(o.chance).toBeGreaterThan(0)
        expect(o.chance).toBeLessThan(1)
      }
    }
  })

  it('no cerco, quem defende vê a decisão como defesa, com textos próprios', () => {
    const d = montarDecisao(criarPartida(criarConfig('a', 75, 75, mundo)), 'cerco', 'azul')
    expect(d.visao).toEqual({ azul: 'cerco', vermelho: 'defesa' })
    expect(d.opcoes.azul.map((o) => o.texto)).not.toEqual(d.opcoes.vermelho.map((o) => o.texto))
  })

  it.each([
    ['disputar', 'disputar', { luta: true, premio: null, compensa: [], ouro: [] }],
    ['disputar', 'trocar', { luta: false, premio: 'azul', compensa: ['vermelho'], ouro: [] }],
    ['disputar', 'ceder', { luta: false, premio: 'azul', compensa: [], ouro: ['vermelho'] }],
    ['trocar', 'disputar', { luta: false, premio: 'vermelho', compensa: ['azul'], ouro: [] }],
    ['trocar', 'trocar', { luta: false, premio: null, compensa: ['azul', 'vermelho'], ouro: [] }],
    ['trocar', 'ceder', { luta: false, premio: null, compensa: ['azul'], ouro: ['vermelho'] }],
    ['ceder', 'disputar', { luta: false, premio: 'vermelho', compensa: [], ouro: ['azul'] }],
    ['ceder', 'trocar', { luta: false, premio: null, compensa: ['vermelho'], ouro: ['azul'] }],
    ['ceder', 'ceder', { luta: false, premio: null, compensa: [], ouro: ['azul', 'vermelho'] }],
  ] as [Postura, Postura, object][])('azul %s, vermelho %s', (azul, vermelho, esperado) => {
    expect(resolverPosturas({ azul, vermelho })).toEqual(esperado)
  })

  it('luta decisiva com a base aberta: o prêmio é o Núcleo e quem pode perder é avisado', () => {
    const e = criarPartida(criarConfig('a', 75, 75, mundo))
    e.torres.azul.topo = 0
    const d = montarDecisao(e, 'lutaDecisiva', 'azul')
    expect(d.valores.vermelho.premio).toBe(6000)
    expect(d.valores.azul.premio).toBe(1500)
    const dicas = (l: 'azul' | 'vermelho') => d.opcoes[l].filter((o) => o.postura !== 'disputar').map((o) => o.dica)
    for (const dica of dicas('azul')) expect(dica).toContain('sua base está aberta')
    for (const dica of dicas('vermelho')) expect(dica).not.toContain('sua base está aberta')
  })

  it('a situação muda de uma decisão para outra e favorece os dois lados por igual', () => {
    const chances = Array.from({ length: 400 }, (_, i) =>
      montarDecisao(criarPartida(criarConfig(`s${i}`, 75, 75, mundo)), 'dragao', 'azul').opcoes.azul[0]!.chance)
    const media = chances.reduce((s, c) => s + c, 0) / chances.length
    expect(media).toBeGreaterThan(0.45)
    expect(media).toBeLessThan(0.55)
    expect(chances.filter((c) => c < 0.42).length).toBeGreaterThan(40)
    expect(chances.filter((c) => c > 0.58).length).toBeGreaterThan(40)
  })

  it.each([[0.44, 'alto'], [0.45, 'medio'], [0.65, 'medio'], [0.66, 'baixo']])('chance %f é risco %s', (c, r) => {
    expect(classificarRisco(c)).toBe(r)
  })

  it('analista 99 erra menos o risco que analista 1', () => {
    const erros = (analista: number) => {
      let n = 0
      for (let i = 0; i < 300; i++) {
        const c = criarConfig(`r${i}`, 75, 75 + (i % 9) - 4, mundo)
        c.escalacoes.azul.analista = analista
        for (const o of montarDecisao(criarPartida(c), 'dragao', 'azul').opcoes.azul) {
          if (o.risco !== classificarRisco(o.chance)) n++
        }
      }
      return n
    }
    expect(erros(99)).toBeLessThan(erros(1) / 3)
  })
})
