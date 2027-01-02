import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { comMovimento } from '../../src/mundo/contratos'
import { dispensarDoTime, transferir } from '../../src/mundo/negociar'
import { fasIniciais, idolosDe, seguirTorcida, somarFas } from '../../src/mundo/torcida'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import type { Mundo } from '../../src/tipos'
import { packComTorneio } from '../pack/packTeste'
import { jogada, passarDias } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const nova = (m: Mundo = mundo, timeId = m.times[0]!.id) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'torcida' })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
/** O fim da primeira semana, com estas séries e nada mais. */
const semana = (c: Carreira, ...series: ReturnType<typeof jogada>[]): Carreira => {
  const [id, ...outras] = Object.keys(c.temporada.competicoes)
  const vazia = (x: string) => ({ ...c.temporada.competicoes[x]!, fases: [], classificacao: null })
  return {
    ...c, dia: 7, temporada: {
      ...c.temporada, competicoes: {
        ...Object.fromEntries(outras.map((x) => [x, vazia(x)])),
        [id!]: { ...vazia(id!), fases: [{ faseId: 'f', times: [], series, classificacao: null }] },
      },
    },
  }
}
const mudou = (c: Carreira) => seguirTorcida(c).financas!.aprovacao - c.financas!.aprovacao

describe('aprovação', () => {
  it('vencer um time mais forte sobe mais do que vencer um mais fraco', () => {
    // t1 é o mais fraco, e t8, o mais forte da liga.
    const c = nova(mundo, 't4')
    const [forte, fraco] = [mudou(semana(c, jogada('t4', 't8', 2, 0))), mudou(semana(c, jogada('t1', 't4', 0, 2)))]
    expect(forte).toBeGreaterThan(fraco)
    expect(fraco).toBeGreaterThan(0)
  })

  it('perder para um time bem mais forte tira menos de 1 ponto', () => {
    const c = nova(mundo, 't1')
    const d = mudou(semana(c, jogada('t1', 't16', 0, 2)))
    expect(d).toBeLessThan(0)
    expect(d).toBeGreaterThan(-1)
  })

  it('sem jogos, a aprovação volta em direção a 50', () => {
    expect(mudou(semana(com(nova(), { aprovacao: 90 })))).toBeCloseTo(-2, 5)
    expect(mudou(semana(com(nova(), { aprovacao: 10 })))).toBeCloseTo(2, 5)
    expect(mudou(semana(nova()))).toBe(0)
  })

  it('os motivos dizem o que mudou, do maior ao menor', () => {
    const c = seguirTorcida(semana(com(nova(mundo, 't4'), { aprovacao: 80 }), jogada('t4', 't8', 2, 0), jogada('t5', 't4', 2, 0)))
    expect(c.financas!.motivos.map((m) => m.tipo).sort()).toEqual(['derrotas', 'tempo', 'vitorias'])
    const tamanhos = c.financas!.motivos.map((m) => Math.abs(m.aprovacao))
    expect(tamanhos).toEqual([...tamanhos].sort((a, b) => b - a))
  })
})

describe('ídolos', () => {
  const din = nova(real, 'din')
  const idolo = idolosDe(din)[0]!
  const contrato = din.mercado.contratos[idolo]!

  it('são até dois titulares acima da média da liga', () => {
    expect(idolosDe(din).length).toBeGreaterThanOrEqual(1)
    expect(idolosDe(din).length).toBeLessThanOrEqual(2)
    expect(din.financas!.idolos).toEqual(idolosDe(din))
    // Em liga equilibrada, o time mais fraco não tem nenhum.
    expect(idolosDe(nova(mundo, 't1'))).toEqual([])
  })

  it('vender um ídolo tira 8 pontos uma vez só', () => {
    const vendido = transferir(din, { jogadorId: idolo, para: 'gra', valor: 1, contrato })
    const c = seguirTorcida(semana(vendido))
    expect(c.financas!.aprovacao).toBe(42)
    expect(c.financas!.motivos[0]).toMatchObject({ tipo: 'saida', aprovacao: -8, nick: real.jogadores.find((j) => j.id === idolo)!.nick })
    const depois = seguirTorcida({ ...c, dia: 14 })
    expect(depois.financas!.motivos.every((m) => m.tipo === 'tempo')).toBe(true)
  })

  it('dispensar um ídolo também conta', () => {
    const reserva = { ...din.mundo.jogadores.find((j) => j.id === idolo)!, id: 'reserva' }
    const c = { ...din, mundo: { ...din.mundo, jogadores: [...din.mundo.jogadores, reserva] }, vestiario: { ...din.vestiario, jogadores: { ...din.vestiario.jogadores, reserva: din.vestiario.jogadores[idolo]! } } }
    expect(seguirTorcida(semana(dispensarDoTime(c, idolo))).financas!.aprovacao).toBe(42)
  })

  it('quem sai pela multa no próprio domingo conta no domingo seguinte', () => {
    // O mercado dos outros roda depois da torcida, com a semana já virada.
    const domingo = seguirTorcida(semana(din))
    const levado = comMovimento(domingo, { jogadorId: idolo, nick: 'X', de: 'din', para: 'gra', valor: 1, pelaMulta: true })
    expect(levado.mercado.movimentos.at(-1)!.semana).toBe(2)
    expect(seguirTorcida({ ...levado, dia: 14 }).financas!.aprovacao).toBe(42)
  })

  it('contratar alguém do nível de ídolo sobe a aprovação e traz fãs', () => {
    const gra = nova(real, 'gra')
    const craque = real.jogadores.filter((j) => j.timeId === 'din').sort((a, b) => calcularOver(b) - calcularOver(a))[0]!
    const c = seguirTorcida(semana(transferir(gra, { jogadorId: craque.id, para: 'gra', valor: 1, contrato })))
    expect(c.financas!.aprovacao).toBe(54)
    expect(c.financas!.fas).toBeGreaterThan(gra.financas!.fas)
    expect(c.financas!.idolos).toContain(craque.id)
  })
})

describe('fãs', () => {
  it('saem do orçamento, ou da planilha', () => {
    const t = { ...mundo.times[0]!, orcamento: 1_000_000 }
    expect(fasIniciais(t)).toBe(60_000)
    expect(fasIniciais({ ...t, orcamento: 86_400_000 })).toBeGreaterThan(2_000_000)
    expect(fasIniciais({ ...t, fas: 123 })).toBe(123)
  })

  it('o título de um torneio dá mais fãs do que o de uma etapa', () => {
    const c = com(nova(), { fas: 100_000 })
    const ganho = (ligaId?: string) => {
      const comp = mundo.competicoes.find((x) => x.ligaId === ligaId)!
      const x = semana(c)
      const fim = { ...x, temporada: { ...x.temporada, competicoes: { ...x.temporada.competicoes, [comp.id]: { ...x.temporada.competicoes[comp.id]!, classificacao: ['t1'], fases: [{ faseId: 'f', times: ['t1', 't2'], series: [jogada('t2', 't3', 2, 0)], classificacao: ['t1'] }] } } } }
      return seguirTorcida(fim).financas!
    }
    expect(ganho().fas).toBeGreaterThan(ganho('l1').fas)
    expect([ganho().aprovacao, ganho('l1').aprovacao]).toEqual([65, 58])
  })

  it('o ganho perde força, e há um mínimo', () => {
    const inicial = fasIniciais(mundo.times[0]!)
    expect(somarFas(com(nova(), { fas: inicial * 6 }), 0.1)).toBe(inicial * 6)
    expect(somarFas(com(nova(), { fas: Math.round(inicial * 0.3) }), -0.5)).toBe(Math.round(inicial * 0.3))
  })

  it('10 anos só de vitórias ou só de derrotas ficam dentro dos limites', () => {
    for (const ganha of [true, false]) {
      let c = nova(mundo, 't16')
      for (let ano = 0; ano < 10; ano++) {
        c = passarDias(c, diasDoAno(mundo), () => ganha)
        const { aprovacao, fas } = c.financas!
        expect(aprovacao).toBeGreaterThanOrEqual(0)
        expect(aprovacao).toBeLessThanOrEqual(100)
        expect(fas / fasIniciais(mundo.times[15]!)).toBeGreaterThanOrEqual(0.3)
        expect(fas / fasIniciais(mundo.times[15]!)).toBeLessThanOrEqual(6)
        expect(Number.isInteger(fas)).toBe(true)
        c = virarAno(c)
      }
      expect(c.financas!.fas > fasIniciais(mundo.times[15]!)).toBe(ganha)
    }
  })
})
