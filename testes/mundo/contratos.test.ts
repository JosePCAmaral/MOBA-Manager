import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import type { ConfigSerie } from '../../src/motor/serie'
import { avancarDia, criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { acharPessoa } from '../../src/mundo/consultas'
import { criarMercado, gastoAnual, pagarSemana, podePagar, salarioDeReferencia, salarioNaLiga, valorDeMercado } from '../../src/mundo/contratos'
import { diasDoAno, semanasDoAno } from '../../src/mundo/temporada'
import { lerPack } from '../../src/pack/lerPack'
import type { Mundo } from '../../src/tipos'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { criarJogador } from '../fabricas'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const rapido = (c: ConfigSerie) => placar((c.melhorDe + 1) / 2, 0)
const nova = (m: Mundo = mundo, timeId = m.times[0]!.id) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'contratos' })
const time = (c: Carreira, id = c.timeId) => c.mundo.times.find((t) => t.id === id)!
const com = (c: Carreira, mercado: Partial<Carreira['mercado']>): Carreira => ({ ...c, mercado: { ...c.mercado, ...mercado } })
const semPagar = (c: Carreira): Carreira => ({ ...com(c, { contratos: {} }), base: null })

describe('salários', () => {
  it('over 60 em liga de riqueza 1 custa 120 mil por ano, e 66 custa o dobro', () => {
    expect([54, 60, 66, 72].map(salarioDeReferencia)).toEqual([60_000, 120_000, 240_000, 480_000])
    const m = { ...nova().mercado, riqueza: { l1: 1, l2: 2.5 } }
    expect([salarioNaLiga(m, 60, 'l1'), salarioNaLiga(m, 66, 'l1'), salarioNaLiga(m, 60, 'l2')]).toEqual([120_000, 240_000, 300_000])
  })

  it('os salários de cada liga somam 60% dos orçamentos dela', () => {
    const c = nova(real)
    for (const l of real.ligas) {
      const times = real.times.filter((t) => t.ligaId === l.id)
      const folha = times.reduce((s, t) => s + gastoAnual({ ...c, base: null, mundo: { ...real, staff: [] } }, t.id), 0)
      expect(folha / times.reduce((s, t) => s + t.orcamento, 0), l.nome).toBeCloseTo(0.6, 3)
    }
  })

  it('nenhum time do pack base começa acima de 90% do orçamento', () => {
    const c = nova(real)
    for (const t of real.times) expect(gastoAnual(c, t.id) / t.orcamento, t.nome).toBeLessThan(0.9)
  })

  it('um terço dos contratos termina em cada um dos três primeiros anos', () => {
    const { contratos } = nova(real).mercado
    const fins = Object.values(contratos).map((x) => x.fim)
    expect(fins).toHaveLength(real.jogadores.length)
    for (const ano of [1, 2, 3]) expect(Math.abs(fins.filter((f) => f === ano).length - fins.length / 3), `ano ${ano}`).toBeLessThan(1)
    // Nenhum time perde o elenco inteiro de uma vez.
    for (const t of real.times) {
      const doTime = real.jogadores.filter((j) => j.timeId === t.id).map((j) => contratos[j.id]!.fim)
      for (const ano of [1, 2, 3]) expect(doTime.filter((f) => f === ano).length, t.nome).toBeLessThanOrEqual(3)
    }
  })

  it('a semente decide quando cada contrato acaba, e jogador sem time não tem contrato', () => {
    expect(criarMercado(mundo, 'a', 1)).toEqual(criarMercado(mundo, 'a', 1))
    expect(criarMercado(mundo, 'a', 1).contratos).not.toEqual(criarMercado(mundo, 'b', 1).contratos)
    expect(criarMercado(mundo, 'a', 4).contratos['t1-topo']!.fim).toBeGreaterThanOrEqual(4)
    const livre = criarJogador({ id: 'livre', timeId: '' })
    expect(criarMercado({ ...mundo, jogadores: [...mundo.jogadores, livre] }, 'a', 1).contratos).toEqual(criarMercado(mundo, 'a', 1).contratos)
  })

  it('a multa não entrega o potencial verdadeiro', () => {
    // No mesmo over, a multa cresce com a estimativa, e não é a conta exata de quem conhece o potencial.
    const c = nova()
    const exatas = c.mundo.jogadores.filter((j) => j.timeId !== '').filter((j) => c.mercado.contratos[j.id]!.multa === 2 * valorDeMercado(c, j, j.potencial))
    expect(exatas.length).toBeLessThan(c.mundo.jogadores.length / 2)
  })
})

describe('valor de mercado', () => {
  const c = { ...com(nova(), { riqueza: { l1: 1, l2: 1 } }) }
  const j = (idade: number, over = 60) => ({ ...criarJogador({ id: 't1-meio', idade }), atributos: Object.fromEntries(Object.keys(criarJogador().atributos).map((a) => [a, over])) as never })
  const ate = (x: Carreira, fim: number) => com(x, { contratos: { 't1-meio': { salario: 1, fim, multa: 0, titularidade: false } } })

  it('cai com a idade e cresce com o potencial estimado', () => {
    const v = (idade: number, potencial = 60) => valorDeMercado(ate(c, 2), j(idade), potencial)
    expect([20, 24, 26, 28, 29].map((i) => v(i))).toEqual([360_000, 300_000, 240_000, 168_000, 96_000])
    expect(v(26, 70)).toBe(360_000)
  })

  it('cai com o contrato perto do fim, e quem está livre não custa nada ao clube', () => {
    const v = (x: Carreira) => valorDeMercado(x, j(26), 60)
    expect([1, 2, 3].map((fim) => v(ate(c, fim)))).toEqual([192_000, 240_000, 276_000])
    const tarde = { ...c, mundo: real, dia: 24 * 7 }
    const noTime = { ...j(26), timeId: real.times[0]!.id }
    const riqueza = Object.fromEntries(real.ligas.map((l) => [l.id, 1]))
    expect(valorDeMercado(com(ate(tarde, 1), { riqueza }), noTime, 60)).toBe(120_000)
    expect(valorDeMercado(com(ate({ ...tarde, dia: 24 * 7 - 1 }, 1), { riqueza }), noTime, 60)).toBe(192_000)
    expect(valorDeMercado(c, { ...j(26), timeId: '' }, 60)).toBe(0)
  })
})

describe('caixa', () => {
  it('um ano de orçamento entra inteiro em semanasDoAno pagamentos', () => {
    let c = semPagar(nova(real))
    const antes = c.mercado.caixa
    const semanas = semanasDoAno(real)
    for (let s = 1; s <= semanas; s++) c = pagarSemana({ ...c, dia: s * 7 })
    for (const t of real.times.slice(1)) expect(c.mercado.caixa[t.id]! - antes[t.id]!, t.nome).toBe(t.orcamento)
  })

  it('começa com 40% do orçamento, e toda semana saem os salários', () => {
    const c = nova()
    const t = time(c, 't2')
    expect(c.mercado.caixa[t.id]).toBe(0.4 * t.orcamento)
    const depois = pagarSemana({ ...c, dia: 7 })
    const esperado = (t.orcamento - gastoAnual(c, t.id)) / semanasDoAno(mundo)
    expect(Math.abs(depois.mercado.caixa[t.id]! - c.mercado.caixa[t.id]! - esperado)).toBeLessThanOrEqual(1)
  })

  it('podePagar recusa pelo caixa e pela folha, cada um com o seu motivo', () => {
    const c = nova()
    const t = time(c)
    const caixa = c.mercado.caixa[t.id]!
    const cabe = Math.floor(0.9 * t.orcamento - gastoAnual(c, t.id))
    const pode = (agora: number, porAno: number) => podePagar(c, t.id, { agora, porAno })
    expect([pode(caixa, cabe), pode(caixa + 1, 0), pode(0, cabe + 1)]).toEqual(['sim', 'caixa', 'folha'])
    // Gastar menos por ano é sempre permitido, mesmo com a folha estourada.
    const cheio = com(c, { contratos: { ...c.mercado.contratos, 't1-topo': { salario: t.orcamento, fim: 1, multa: 0, titularidade: false } } })
    expect([podePagar(cheio, t.id, { agora: 0, porAno: -1 }), podePagar(cheio, t.id, { agora: 0, porAno: 1 })]).toEqual(['sim', 'folha'])
  })

  it('os pagamentos acontecem só na virada de domingo, e o ano seguinte não guarda mais que um orçamento', () => {
    let c = nova(mundo, 't16')
    const caixas = [c.mercado]
    for (let i = 0; i < 7; i++) { c = avancarDia(c, rapido).carreira; caixas.push(c.mercado) }
    if (c.dia === 7) {
      expect(new Set(caixas.slice(0, 7)).size).toBe(1)
      expect(caixas[7]).not.toBe(caixas[6])
    }
    const t = time(c)
    const fim: Carreira = { ...com(c, { caixa: { ...c.mercado.caixa, [t.id]: 5 * t.orcamento, t1: 7 } }), dia: diasDoAno(mundo), temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['t1'] }])) } }
    const { caixa } = virarAno(fim).mercado
    expect([caixa[t.id], caixa['t1']]).toEqual([t.orcamento, 7])
  })
})

describe('pessoas e passos', () => {
  it('acharPessoa encontra jogadores e aposentados, e nulo para quem não existe', () => {
    const c: Carreira = { ...nova(), aposentados: [{ jogadorId: 'velho', nick: 'Velho', posicao: 'topo', timeId: 't2', idade: 34, over: 70, temporada: 1 }] }
    expect(acharPessoa(c, 't1-topo')).toEqual({ nick: 'Nick t1 topo', timeId: 't1', posicao: 'topo' })
    expect(acharPessoa(c, 'velho')).toEqual({ nick: 'Velho', timeId: 't2', posicao: 'topo' })
    expect(acharPessoa(c, 'ninguem')).toBeNull()
  })

  it('o passo leva o mercado só no dia em que ele mudou', () => {
    const c = nova()
    expect(montarPasso(c, { ...c, dia: 1 }, null)).not.toHaveProperty('mercado')
    const depois = { ...pagarSemana({ ...c, dia: 7 }) }
    const passo = montarPasso(c, depois, null)
    expect(passo.mercado).toBe(depois.mercado)
    expect(aplicarPasso(c, JSON.parse(JSON.stringify(passo)))).toEqual(depois)
  })

  it('o passo leva jogadores novos, no fim da lista', () => {
    const c = nova()
    const novos = ['g1', 'g2'].map((id) => criarJogador({ id, timeId: 't1' }))
    const mudado = { ...c.mundo.jogadores[2]!, idade: 30 }
    const depois = { ...c, dia: 1, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores.map((j, i) => (i === 2 ? mudado : j)), ...novos] } }
    const passo = montarPasso(c, depois, null)
    expect(passo.jogadores).toEqual([mudado, ...novos])
    expect(aplicarPasso(c, JSON.parse(JSON.stringify(passo)))).toEqual(depois)
  })
})
