import { describe, expect, it } from 'vitest'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { encerrarLote, lancarProduto, motivoParaNaoLancar, previsaoDoLote, venderNaSemana, type Pedido } from '../../src/mundo/produtos'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { packComTorneio } from '../pack/packTeste'
import { dinheiroConfere, passarDias } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const nova = (semente = 'produtos') => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 't16', semente })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
const camisa = (quantidade = 300, preco = 150): Pedido => ({ produto: 'camisa', quantidade, preco })
/** Só as vendas de cada domingo, sem jogos. */
const semanas = (c: Carreira, n: number) => { for (let i = 1; i <= n; i++) c = venderNaSemana({ ...c, dia: c.dia + 7 }); return c }

describe('lotes', () => {
  it('o total vendido e a renda caem na faixa mostrada, se a torcida não muda', () => {
    for (let i = 0; i < 200; i++) {
      const c = nova(`p${i}`)
      const p = camisa(i % 2 === 0 ? 230 : 2_000, 100 + i)
      const { custo, vendidos, renda } = previsaoDoLote(c, p)
      const fim = semanas(lancarProduto(c, p), 12)
      const lote = fim.financas!.lotes.at(-1)!
      expect(lote.sobra).toBe(p.quantidade - lote.vendidos)
      expect(lote.vendidos).toBeGreaterThanOrEqual(vendidos.de)
      expect(lote.vendidos).toBeLessThanOrEqual(vendidos.ate)
      const ganho = fim.financas!.extrato.produtos + custo
      expect(ganho).toBeGreaterThanOrEqual(renda.de)
      expect(ganho).toBeLessThanOrEqual(renda.ate)
      dinheiroConfere(fim)
    }
  })

  it('nunca vende mais do que foi feito, e acabar antes encerra sem sobra', () => {
    const c = semanas(lancarProduto(nova(), camisa(10)), 3)
    expect(c.financas!.lotes[0]).toMatchObject({ vendidos: 10, sobra: 0 })
  })

  it('o melhor preço com aprovação 80 é maior do que com 30', () => {
    const melhor = (aprovacao: number) => {
      const c = com(nova(), { aprovacao })
      const lucro = (preco: number) => { const { custo, renda } = previsaoDoLote(c, { produto: 'mousepad', quantidade: 5_000, preco }); return renda.de + renda.ate - 2 * custo }
      return Array.from({ length: 200 }, (_, i) => 36 + i).reduce((m, x) => (lucro(x) > lucro(m) ? x : m))
    }
    expect(melhor(80)).toBeGreaterThan(melhor(30))
  })

  it('a sobra rende 20% do custo, uma vez só', () => {
    const c = lancarProduto(nova(), camisa(100))
    const fechado = encerrarLote(c, c.financas!.lotes[0]!.id)
    expect(fechado.financas!.extrato.produtos).toBe(-6_000 + 1_200)
    expect(() => encerrarLote(fechado, c.financas!.lotes[0]!.id)).toThrow()
    expect(semanas(fechado, 12).financas!.extrato.produtos).toBe(-4_800)
  })

  it('o segundo lote igual em 24 semanas vende menos', () => {
    const c = nova()
    const depois = semanas(lancarProduto(c, camisa(10)), 12)
    const procura = (x: Carreira) => previsaoDoLote(x, camisa(100_000)).vendidos.ate
    expect(procura(depois) / procura(c)).toBeCloseTo(0.85, 1)
    expect(procura({ ...depois, dia: 24 * 7 })).toBe(procura(c))
  })

  it('o que não dá para fazer tem um motivo', () => {
    const c = nova()
    const motivo = (p: Partial<Pedido>, x = c) => motivoParaNaoLancar(x, { ...camisa(), ...p })
    expect(motivo({})).toBeNull()
    for (const quantidade of [0, 9, 10.5, NaN, 1e9]) expect(motivo({ quantidade })).not.toBeNull()
    for (const preco of [0, 59, 451, NaN]) expect(motivo({ preco })).not.toBeNull()
    expect(motivo({ produto: 'colecao', preco: 240 })).toMatch(/Escolha/)
    expect(motivo({ produto: 'colecao', preco: 240, jogadorId: 't1-topo' })).toMatch(/Escolha/)
    expect(motivo({}, lancarProduto(c, camisa()))).toMatch(/à venda/)
    expect(motivo({ produto: 'mousepad', preco: 90 }, lancarProduto(c, camisa()))).toBeNull()
  })

  it('a coleção de um ídolo vende o dobro', () => {
    const p: Pedido = { produto: 'colecao', jogadorId: 't16-topo', quantidade: 100_000, preco: 240 }
    const v = (idolos: string[]) => previsaoDoLote(com(nova(), { idolos }), p).vendidos.ate
    expect(v(['t16-topo']) / v([])).toBeCloseTo(2, 1)
  })

  it('o jogador que sai do time ou se aposenta encerra a coleção no domingo, e o nick continua', () => {
    const c = lancarProduto(nova(), { produto: 'colecao', jogadorId: 't16-topo', quantidade: 50, preco: 240 })
    for (const jogadores of [c.mundo.jogadores.filter((j) => j.id !== 't16-topo'), c.mundo.jogadores.map((j) => (j.id === 't16-topo' ? { ...j, timeId: 't1' } : j))]) {
      const depois = semanas({ ...c, mundo: { ...c.mundo, jogadores } }, 1)
      expect(depois.financas!.lotes[0]).toMatchObject({ jogador: { id: 't16-topo', nick: 'Nick t16 topo' }, vendidos: 0, sobra: 50 })
      dinheiroConfere(depois)
    }
  })

  it('um lote atravessa a virada do ano e vende 12 semanas ao todo', () => {
    let c = passarDias(nova(), diasDoAno(mundo) - 14)
    c = lancarProduto(c, camisa(2_000))
    c = virarAno(passarDias(c, diasDoAno(mundo)))
    const antes = c.financas!.lotes.at(-1)!
    expect(antes.sobra).toBeUndefined()
    expect(antes.vendidos).toBeGreaterThan(0)
    c = passarDias(c, 9 * 7)
    expect(c.financas!.lotes.at(-1)!.sobra).toBeUndefined()
    c = passarDias(c, 10 * 7)
    expect(c.financas!.lotes.at(-1)!.sobra).toBeGreaterThan(0)
    dinheiroConfere(c)
  })
})
