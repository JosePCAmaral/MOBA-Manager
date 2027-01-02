import { describe, expect, it } from 'vitest'
import { ESTADO } from '../../src/motor/constantes'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { cancelarEvento, fazerEvento, marcarEvento, motivoParaNaoMarcar, podeCancelar, previsaoDoEvento } from '../../src/mundo/eventos'
import { diasDoAno, semanasDoAno } from '../../src/mundo/temporada'
import { escalarNaCarreira } from '../../src/mundo/vestiario'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { packComTorneio } from '../pack/packTeste'
import { dinheiroConfere, passarDias } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const nova = (semente = 'eventos') => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 't16', semente })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
/** O domingo da semana do evento, sem passar pelos jogos. */
const noDomingo = (c: Carreira, semana: number) => fazerEvento({ ...c, dia: semana * 7 })
const meio = (r: { de: number; ate: number }) => (r.de + r.ate) / 2

describe('eventos', () => {
  it('a renda cai dentro da faixa mostrada, se a torcida não muda', () => {
    const rendas = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const c = nova(`s${i}`)
      const { custo, renda } = previsaoDoEvento(c, 'encontro', 3)
      const feito = noDomingo(marcarEvento(c, 'encontro', 3), 3)
      const e = feito.financas!.eventosFeitos.at(-1)!
      expect(e.renda).toBeGreaterThanOrEqual(renda.de)
      expect(e.renda).toBeLessThanOrEqual(renda.ate)
      expect(feito.financas!.extrato.eventos).toBe(e.renda - custo)
      dinheiroConfere(feito)
      rendas.add(e.renda)
    }
    expect(rendas.size).toBeGreaterThan(50)
  })

  it('com aprovação 20, o meio da faixa fica abaixo do custo, e com 60, acima', () => {
    for (const tipo of ['encontro', 'torneio', 'transmissao'] as const) {
      const p = (aprovacao: number) => previsaoDoEvento(com(nova(), { aprovacao }), tipo, 3)
      expect(meio(p(20).renda)).toBeLessThan(p(20).custo)
      expect(meio(p(60).renda)).toBeGreaterThan(p(60).custo)
    }
  })

  it('o segundo evento igual em 12 semanas rende 70% do primeiro, e outro tipo não perde nada', () => {
    const c = nova()
    const feito = com(c, { eventosFeitos: [{ tipo: 'encontro', semana: 3, custo: 1, renda: 1, fas: 0, aprovacao: 0 }] })
    const valor = (x: Carreira, tipo: 'encontro' | 'torneio', semana: number) => meio(previsaoDoEvento(x, tipo, semana).renda)
    expect(valor(feito, 'encontro', 8) / valor(c, 'encontro', 8)).toBeCloseTo(0.7, 2)
    expect(valor(feito, 'torneio', 8)).toBe(valor(c, 'torneio', 8))
    expect(valor({ ...feito, dia: 70 }, 'encontro', 15)).toBe(valor(c, 'encontro', 15))
  })

  it('só marca um por vez, de 2 a 8 semanas antes, e com caixa', () => {
    const c = nova()
    expect([1, 2, 3, 9, 10, 2.5].map((s) => motivoParaNaoMarcar(c, 'encontro', s) === null)).toEqual([false, false, true, true, false, false])
    const marcado = marcarEvento(c, 'encontro', 3)
    expect(motivoParaNaoMarcar(marcado, 'torneio', 4)).toMatch(/Já há um evento/)
    expect(() => marcarEvento(marcado, 'torneio', 4)).toThrow()
    expect(motivoParaNaoMarcar({ ...c, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, t16: 10 } } }, 'encontro', 3)).toMatch(/caixa/)
  })

  it('cancelar devolve metade, e na semana do evento já não dá', () => {
    const c = nova()
    const marcado = marcarEvento(c, 'encontro', 3)
    const { custo } = marcado.financas!.evento!
    const cancelado = cancelarEvento(marcado)
    expect(cancelado.financas!.evento).toBeNull()
    expect(cancelado.financas!.extrato.eventos).toBe(Math.round(custo / 2) - custo)
    dinheiroConfere(cancelado)
    expect([13, 14].map((dia) => podeCancelar({ ...marcado, dia }))).toEqual([true, false])
    expect(() => cancelarEvento({ ...marcado, dia: 14 })).toThrow()
  })

  it('marcado para depois da virada, acontece no ano seguinte', () => {
    const ultima = semanasDoAno(mundo)
    let c = passarDias(nova(), diasDoAno(mundo) - 7)
    c = marcarEvento(c, 'torneio', ultima + 2)
    c = virarAno(passarDias(c, diasDoAno(mundo)))
    expect(c.financas!.evento).not.toBeNull()
    c = passarDias(c, 14)
    expect(c.financas!.evento).toBeNull()
    expect(c.financas!.extrato.eventos).toBeGreaterThan(0)
    dinheiroConfere(c)
  })

  it('o encontro cansa os titulares sem passar do mínimo, e o torneio amador não cansa', () => {
    const c = nova()
    const ids = Object.values(escalarNaCarreira(c, 't16').jogadores).map((j) => j.id)
    const exausto = { ...c, vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, [ids[0]!]: { ...c.vestiario.jogadores[ids[0]!]!, energia: ESTADO.energiaMinima } } } }
    const depois = noDomingo(marcarEvento(exausto, 'encontro', 3), 3)
    expect(depois.vestiario.jogadores[ids[0]!]!.energia).toBe(ESTADO.energiaMinima)
    expect(depois.vestiario.jogadores[ids[1]!]!.energia).toBeLessThan(c.vestiario.jogadores[ids[1]!]!.energia)
    expect(noDomingo(marcarEvento(c, 'torneio', 3), 3).vestiario).toBe(c.vestiario)
  })
})
