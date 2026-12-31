import { describe, expect, it } from 'vitest'
import { politicaIA, politicaOtima } from '../../src/motor/decisoesIA'
import { avancar, criarPartida, decidir, simularPartida, type EstadoPartida } from '../../src/motor/partida'
import type { Lado } from '../../src/tipos'
import { criarConfig, criarMundoTeste, funcoesIguais } from '../fabricas'

const media = politicaIA('medio', 50)
const ia = { azul: media, vermelho: media }
const mundo = criarMundoTeste()
const jogar = (s: string, a = 75, v = 75) => simularPartida(criarConfig(s, a, v, mundo), ia)
const semConfig = ({ config: _, ...resto }: EstadoPartida) => resto

function semNaN(x: unknown, caminho = 'estado'): void {
  if (typeof x === 'number') expect(Number.isFinite(x), caminho).toBe(true)
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) semNaN(v, `${caminho}.${k}`)
}

/** Joga parando em cada decisão, com uma função opcional aplicada ao estado no caminho. */
function passoAPasso(s: string, transformar = (e: EstadoPartida) => e): EstadoPartida {
  let e = avancar(criarPartida(criarConfig(s, 75, 75, mundo)))
  while (e.pendente) {
    e = transformar(e)
    const d = e.pendente!
    e = avancar(decidir(e, { azul: media(d, 'azul', e), vermelho: media(d, 'vermelho', e) }))
  }
  return e
}

describe('partida', () => {
  it('mesma configuração e decisões, mesmo resultado', () => {
    expect(semConfig(jogar('a'))).toEqual(semConfig(jogar('a')))
    expect(semConfig(jogar('a'))).not.toEqual(semConfig(jogar('b')))
  })

  it('jogar decisão por decisão é igual a simular com as mesmas escolhas', () => {
    for (const s of ['a', 'b', 'c']) expect(semConfig(passoAPasso(s))).toEqual(semConfig(jogar(s)))
  })

  it('continua igual depois de JSON no meio do jogo', () => {
    expect(semConfig(passoAPasso('a', (e) => JSON.parse(JSON.stringify(e))))).toEqual(semConfig(jogar('a')))
  })

  it('avancar e decidir não alteram o estado recebido', () => {
    const e = avancar(criarPartida(criarConfig('a', 75, 75, mundo)))
    const antes = JSON.stringify(semConfig(e))
    const d = e.pendente!
    avancar(decidir(e, { azul: d.opcoes.azul[0]!.id, vermelho: d.opcoes.vermelho[0]!.id }))
    expect(JSON.stringify(semConfig(e))).toBe(antes)
  })

  it('sempre termina com vencedor em até 60 minutos, e a maioria tem de 6 a 10 decisões', () => {
    let dentro = 0
    for (let i = 0; i < 300; i++) {
      const e = jogar(`t${i}`)
      expect(e.vencedor).not.toBeNull()
      expect(e.minuto).toBeLessThanOrEqual(60)
      const n = e.eventos.filter((x) => x.tipo === 'decisao').length / 2
      expect(n).toBeLessThanOrEqual(10)
      if (n >= 6) dentro++

      // O Núcleo só cai com três torres de uma rota no chão.
      const perdedor: Lado = e.vencedor === 'azul' ? 'vermelho' : 'azul'
      expect(Math.min(...Object.values(e.torres[perdedor]))).toBe(0)
      for (const t of Object.values(e.torres)) for (const n of Object.values(t)) expect(n).toBeGreaterThanOrEqual(0)

      // Abates de um lado são as mortes do outro, e o ouro do time é a soma dos jogadores.
      const soma = (l: Lado, k: 'abates' | 'mortes' | 'ouro') =>
        Object.values(e.config.escalacoes[l].jogadores).reduce((s, j) => s + e.stats.find((x) => x.jogadorId === j.id)![k], 0)
      expect(soma('azul', 'abates')).toBe(soma('vermelho', 'mortes'))
      expect(soma('vermelho', 'abates')).toBe(soma('azul', 'mortes'))
      expect(soma('azul', 'ouro')).toBeCloseTo(e.ouro.azul, 3)
      expect(e.historicoOuro).toHaveLength(e.minuto)
    }
    expect(dentro / 300).toBeGreaterThanOrEqual(0.95)
  })

  it('decisões ficam a pelo menos 2 minutos uma da outra', () => {
    for (let i = 0; i < 50; i++) {
      const m = [...new Set(jogar(`e${i}`).eventos.filter((x) => x.tipo === 'decisao').map((x) => x.minuto))]
      m.slice(1).forEach((x, k) => expect(x - m[k]!).toBeGreaterThanOrEqual(2))
    }
  })

  it('recusa opção inexistente e decidir sem decisão pendente', () => {
    const inicio = criarPartida(criarConfig('a', 75, 75, mundo))
    expect(() => decidir(inicio, { azul: 'x', vermelho: 'x' })).toThrow()
    const e = avancar(inicio)
    expect(() => decidir(e, { azul: 'x', vermelho: e.pendente!.opcoes.vermelho[0]!.id })).toThrow()
  })

  it('avancar com decisão pendente ou jogo encerrado não muda nada', () => {
    const e = avancar(criarPartida(criarConfig('a', 75, 75, mundo)))
    expect(avancar(e)).toEqual(e)
    const fim = jogar('a')
    expect(avancar(fim)).toEqual(fim)
  })

  it('over 99 contra 40 termina entre 15 e 40 minutos, sem NaN', () => {
    let vitorias = 0
    for (let i = 0; i < 100; i++) {
      const e = jogar(`x${i}`, 99, 40)
      semNaN(semConfig(e))
      expect(e.minuto).toBeGreaterThanOrEqual(15)
      expect(e.minuto).toBeLessThanOrEqual(40)
      if (e.vencedor === 'azul') vitorias++
    }
    expect(vitorias).toBeGreaterThanOrEqual(98)
  })

  it('campeões com funções 0 e jogadores sem maestria não geram NaN', () => {
    const vazio = { ...mundo, campeoes: mundo.campeoes.map((c) => ({ ...c, funcoes: funcoesIguais(0) })) }
    const c = criarConfig('z', 1, 1, vazio)
    for (const e of Object.values(c.escalacoes)) for (const j of Object.values(e.jogadores)) j.maestrias = {}
    const e = simularPartida(c, ia)
    semNaN(semConfig(e))
    expect(e.vencedor).not.toBeNull()
  })

  it('a política ótima também joga até o fim', () => {
    expect(simularPartida(criarConfig('o', 75, 75, mundo), { azul: politicaOtima, vermelho: media }).vencedor).not.toBeNull()
  })

  it('um jogo leva até 20 ms em média', () => {
    const inicio = performance.now()
    for (let i = 0; i < 100; i++) jogar(`p${i}`)
    expect((performance.now() - inicio) / 100).toBeLessThan(20)
  })
})
