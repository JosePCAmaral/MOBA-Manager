import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import type { ConfigSerie } from '../../src/motor/serie'
import { criarCategoria, encerrarCategoria } from '../../src/mundo/base'
import { avancarDia, criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { lancar, orcamentoDe } from '../../src/mundo/financas'
import { folgaNaFolha } from '../../src/mundo/contratos'
import { dispensarDoTime, transferir } from '../../src/mundo/negociar'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { lerCarreira, MIGRACOES } from '../../src/save/formato'
import type { Mundo } from '../../src/tipos'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { packComTorneio } from '../pack/packTeste'
import { dinheiroConfere, passarDias, placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const rapido = (c: ConfigSerie) => placar((c.melhorDe + 1) / 2, 0)
const nova = (m: Mundo = mundo, timeId = m.times[0]!.id) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'financas' })
const caixaDe = (c: Carreira) => c.mercado.caixa[c.timeId]!
const passar = passarDias
const contrato = (c: Carreira, id: string) => c.mercado.contratos[id]!

describe('livro-caixa', () => {
  it('lançar muda o caixa e o extrato juntos', () => {
    const c = lancar(lancar(nova(), 'vendas', 500), 'base', -200)
    expect(caixaDe(c)).toBe(caixaDe(nova()) + 300)
    expect(c.financas!.extrato).toMatchObject({ vendas: 500, base: -200, salarios: 0 })
    dinheiroConfere(c)
  })

  it('compra, venda, dispensa e academy nova ficam no extrato, com o sinal certo', () => {
    let c = nova(real, 'din')
    c = transferir(c, { jogadorId: real.jogadores.find((j) => j.timeId === 'gra')!.id, para: 'din', valor: 1_000_000, contrato: { salario: 100_000, fim: 3, multa: 1, titularidade: false } })
    dinheiroConfere(c)
    const meu = c.mundo.jogadores.find((j) => j.timeId === 'din' && c.mundo.jogadores.some((x) => x !== j && x.timeId === 'din' && x.posicao === j.posicao))!
    c = dispensarDoTime(c, meu.id)
    dinheiroConfere(c)
    const outro = c.mundo.jogadores.find((j) => j.timeId === 'din')!
    c = transferir(c, { jogadorId: outro.id, para: 'gra', valor: 700_000, contrato: contrato(c, outro.id) })
    c = { ...c, base: { ...c.base!, times: { ...c.base!.times, din: { academy: false, trainee: false } } } }
    c = criarCategoria(c, 'academy')
    dinheiroConfere(c)
    const { extrato } = c.financas!
    expect([extrato.contratacoes, extrato.vendas]).toEqual([-1_000_000, 700_000])
    expect(extrato.dispensas).toBeLessThan(0)
    expect(extrato.base).toBeLessThan(0)
    expect(encerrarCategoria).toBeTypeOf('function')
  })

  it('o caixa bate com o extrato em todos os domingos de dois anos', () => {
    let c = nova(mundo, 't16')
    for (let ano = 0; ano < 2; ano++) {
      for (let dia = 7; dia <= diasDoAno(mundo); dia += 7) { c = passar(c, dia); dinheiroConfere(c) }
      expect(c.financas!.saldos).toHaveLength(diasDoAno(mundo) / 7)
      c = virarAno(c)
      dinheiroConfere(c)
    }
  })

  it('depois da virada, o extrato do ano fica em anterior, com a sobra recolhida, e o novo começa do zero', () => {
    let c = passar(nova(mundo, 't16'), diasDoAno(mundo))
    c = lancar(c, 'vendas', 50_000_000)
    c = virarAno(c)
    expect(c.financas!.anterior!.organizacao).toBeLessThan(-40_000_000)
    expect(c.financas!.saldoInicial).toBe(caixaDe(c))
    expect(new Set(Object.values(c.financas!.extrato))).toEqual(new Set([0]))
    expect(c.financas!.saldos).toEqual([])
    expect(caixaDe(c)).toBeLessThanOrEqual(orcamentoDe(c, 't16'))
  })

  it('o limite de salários do meu time segue o orçamento da org, e o dos outros, o da planilha', () => {
    const c = nova()
    const rico = { ...c, financas: { ...c.financas!, crescimento: 2 } }
    expect(folgaNaFolha(rico, 't1') - folgaNaFolha(c, 't1')).toBeCloseTo(0.9 * 1_000_000, 0)
    expect(folgaNaFolha(rico, 't2')).toBe(folgaNaFolha(c, 't2'))
  })
})

describe('guardar e passar dias', () => {
  const antiga = (c: Carreira) => {
    const { financas: _, mundo: { patrocinadores: __, ...resto }, ...x } = c
    const { sessoesFeitas: ___, ...vestiario } = c.vestiario
    return JSON.parse(JSON.stringify({ ...x, versao: 4, mundo: resto, vestiario: { ...vestiario, planoTreinos: { quantidade: 'tecnico', rivalId: null } } })) as unknown
  }

  it('carreira da versão 4, no meio do ano, abre com o caixa de hoje e o extrato zerado', () => {
    const c = passar(nova(mundo, 't16'), 21)
    const lida = lerCarreira(antiga(c), MIGRACOES)
    expect(lida.versao).toBe(6)
    expect(lida.financas!.saldoInicial).toBe(caixaDe(c))
    expect(lida.temporada).toEqual(c.temporada)
    expect(lida.mundo.jogadores).toEqual(c.mundo.jogadores)
    dinheiroConfere(lida)
  })

  it('abrir a mesma carreira antiga duas vezes cria as mesmas finanças', () => {
    const velha = antiga(passar(nova(), 21))
    expect(lerCarreira(velha, MIGRACOES)).toEqual(lerCarreira(velha, MIGRACOES))
  })

  it('o passo leva as finanças, e a tela chega ao mesmo estado do worker', () => {
    const c = passar(nova(mundo, 't16'), 6)
    const { carreira, parada } = avancarDia(c, rapido)
    if (parada?.tipo === 'minhaSerie' && carreira === c) return
    const passo = montarPasso(c, carreira, parada)
    expect(passo.financas).toBe(carreira.financas)
    expect(aplicarPasso(c, JSON.parse(JSON.stringify(passo)))).toEqual(carreira)
    expect(montarPasso(c, { ...c, dia: 1 }, null)).not.toHaveProperty('financas')
  })
})
