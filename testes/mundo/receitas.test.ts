import { FINANCAS } from '../../src/motor/constantes'
import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { MERCADO } from '../../src/motor/constantes'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { ligaTemJogos } from '../../src/mundo/consultas'
import { gastoAnual, pagarSemana } from '../../src/mundo/contratos'
import { cotaAnual, premiosDa, salarioDaStaff } from '../../src/mundo/receitas'
import { contratar, motivoDaStaff } from '../../src/mundo/staff'
import { diasDoAno, semanasDoAno } from '../../src/mundo/temporada'
import { lerPack } from '../../src/pack/lerPack'
import { lerCarreira, MIGRACOES } from '../../src/save/formato'
import type { Competicao, Mundo } from '../../src/tipos'
import { packComTorneio } from '../pack/packTeste'
import { dinheiroConfere, passarDias } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const nova = (m: Mundo = mundo, timeId = m.times[0]!.id) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'receitas' })
const soma = (v: number[]) => v.reduce((a, b) => a + b, 0)
const etapa = (m: Mundo, liga: string) => m.competicoes.find((x) => x.ligaId === liga)!
const orcamentos = (m: Mundo, liga: string) => soma(m.times.filter((t) => t.ligaId === liga).map((t) => t.orcamento))

describe('prêmios', () => {
  it('a soma dos prêmios de uma etapa é a bolsa dela, com mais ou com menos times do que pontos', () => {
    const liga = real.ligas[0]!.id
    const comp = etapa(real, liga)
    const bolsa = (FINANCAS.bolsaDasEtapas * orcamentos(real, liga)) / real.competicoes.filter((x) => x.ligaId === liga).length
    for (const pontos of [[5, 3, 2], comp.pontos, Array.from({ length: 30 }, () => 1)]) {
      const premios = premiosDa(real, { ...comp, pontos }, 10)
      expect(premios).toHaveLength(10)
      expect(Math.abs(soma(premios) - bolsa)).toBeLessThan(10)
    }
    expect(premiosDa(real, { ...comp, pontos: [0, 0] }, 10)).toEqual(Array.from({ length: 10 }, () => 0))
  })

  it('o torneio que vale mais pontos paga mais, e a planilha pode dizer os valores', () => {
    const torneios = real.competicoes.filter((x) => !x.ligaId).sort((a, b) => b.pontos[0]! - a.pontos[0]!)
    const campeao = torneios.map((x) => premiosDa(real, x, 16)[0]!)
    expect(campeao[0]).toBeGreaterThan(campeao.at(-1)!)
    expect(premiosDa(real, { ...torneios[0]!, premios: [900, 100] } as Competicao, 3)).toEqual([900, 100, 0])
  })

  it('o prêmio da etapa é pago uma vez, no domingo em que ela termina', () => {
    let c = nova(mundo, 't16')
    const comp = etapa(mundo, 'l2')
    let pagamentos = 0
    for (let dia = 7; dia <= diasDoAno(mundo); dia += 7) {
      const antes = c.financas!.extrato.premios
      const acabou = c.temporada.competicoes[comp.id]!.classificacao
      c = passarDias(c, dia)
      dinheiroConfere(c)
      if (c.financas!.extrato.premios === antes) continue
      pagamentos++
      if (pagamentos > 1) continue
      expect(acabou).toBeNull()
      expect(c.financas!.extrato.premios).toBe(premiosDa(mundo, comp, 8)[c.temporada.competicoes[comp.id]!.classificacao!.indexOf('t16')])
    }
    expect(pagamentos).toBeGreaterThanOrEqual(1)
    expect(pagamentos).toBeLessThanOrEqual(mundo.competicoes.length)
  })

  it('carreira antiga aberta depois do fim de uma etapa não recebe o prêmio dela', () => {
    const comp = etapa(mundo, 'l2')
    let c = nova(mundo, 't16')
    while (!c.temporada.competicoes[comp.id]!.classificacao || c.dia % 7 !== 0) c = passarDias(c, c.dia + 1)
    const { financas: _, ...resto } = c
    const lida = lerCarreira(JSON.parse(JSON.stringify({ ...resto, versao: 4 })), MIGRACOES)
    expect(lida.financas!.extrato.premios).toBe(0)
    // Só o que ainda vai terminar.
    expect(passarDias(lida, c.dia + 7).financas!.extrato.premios).toBe(passarDias(c, c.dia + 7).financas!.extrato.premios - c.financas!.extrato.premios)
  })
})

describe('cota e staff', () => {
  it('a cota é 70% do orçamento, e 80% na liga sem etapas', () => {
    const tier2 = real.times.find((t) => !ligaTemJogos(real, t.ligaId))!
    for (const [t, parte] of [[real.times[0]!, 0.7], [tier2, 0.8]] as const) {
      let c: Carreira = nova(real, t.id)
      expect(cotaAnual(c)).toBe(Math.round(parte * t.orcamento))
      for (let s = 1; s <= semanasDoAno(real); s++) c = pagarSemana({ ...c, dia: s * 7 })
      expect(c.financas!.extrato.cota).toBe(cotaAnual(c))
      dinheiroConfere(c)
    }
  })

  it('staff de qualidade 75 custa o dobro da de 60, e mais na liga mais rica', () => {
    const s = (qualidade: number, liga = 'china') => salarioDaStaff(real, qualidade, liga)
    expect(s(75) / s(60)).toBeCloseTo(2, 3)
    expect(s(60)).toBeGreaterThan(s(60, 'brasil'))
  })

  it('a staff entra no gasto do meu time, e só no dele', () => {
    const c = nova(real, 'din')
    const semStaff = { ...c, mundo: { ...c.mundo, staff: [] } }
    expect(gastoAnual(c, 'din')).toBeGreaterThan(gastoAnual(semStaff, 'din'))
    expect(gastoAnual(c, 'gra')).toBe(gastoAnual(semStaff, 'gra'))
  })

  it('nenhum time do pack base começa com salários, staff e base acima de 90%', () => {
    for (const t of real.times) expect(gastoAnual(nova(real, t.id), t.id) / t.orcamento, t.nome).toBeLessThan(MERCADO.folhaMaxima)
  })

  it('a staff que não cabe no limite é recusada com o motivo', () => {
    const livre = { id: 'caro', nome: 'Caro', timeId: '', funcao: 'tecnico' as const, qualidade: 50 }
    const c = nova({ ...real, staff: [livre], calendario: real.calendario.map((p) => ({ ...p, janela: true })) }, 'din')
    expect(motivoDaStaff(c, 'caro')).toBeNull()
    const cheia = { ...c, mercado: { ...c.mercado, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, salario: x.salario * 5 }])) } }
    expect(motivoDaStaff(cheia, 'caro')).toMatch(/90% do orçamento/)
    expect(() => contratar(cheia, 'caro')).toThrow(/90%/)
  })
})
