import { describe, expect, it } from 'vitest'
import { calcularReferencia, efeitoDraft, identificarPlano, type Composicao, type Plano } from '../../src/motor/composicao'
import { POSICOES, type Campeao, type Funcao } from '../../src/tipos'
import { criarCampeao, criarCampeoesTeste, funcoesIguais } from '../fabricas'

const ref = calcularReferencia(criarCampeoesTeste())

/** Time com as funções pedidas. Dano misto e funções 6 evitam penalidades. */
function time(funcoes: Partial<Record<Funcao, number>>, parcial: Partial<Campeao> = {}): Composicao {
  return Object.fromEntries(
    POSICOES.map((p) => [
      p,
      criarCampeao({ id: `x-${p}`, posicao: p, classe: 'suporte', dano: 'misto', funcoes: { ...funcoesIguais(3), ...funcoes }, ...parcial }),
    ]),
  ) as Composicao
}

const PLANOS: Record<Plano, Composicao> = {
  luta: time({ iniciacao: 10, explosao: 5, resistencia: 10 }),
  cerco: time({ alcance: 10, danoContinuo: 10 }),
  protecao: time({ protecao: 10, danoContinuo: 7 }),
  captura: time({ explosao: 10, iniciacao: 7, alcance: 7 }),
  divisao: time({ pressaoLateral: 10, resistencia: 7 }),
}

describe('planos', () => {
  it.each(Object.keys(PLANOS) as Plano[])('identifica o plano %s', (p) => {
    expect(identificarPlano(PLANOS[p], ref)).toBe(p)
  })

  it.each([
    ['luta', 'cerco'],
    ['cerco', 'protecao'],
    ['protecao', 'captura'],
    ['captura', 'divisao'],
    ['divisao', 'luta'],
  ] as [Plano, Plano][])('%s vence %s', (a, b) => {
    expect(efeitoDraft(PLANOS[a], PLANOS[b], [], ref).plano).toBe(0.03)
    expect(efeitoDraft(PLANOS[b], PLANOS[a], [], ref).plano).toBe(-0.03)
  })

  it('planos sem relação e planos iguais não dão vantagem', () => {
    expect(efeitoDraft(PLANOS.luta, PLANOS.captura, [], ref).plano).toBe(0)
    expect(efeitoDraft(PLANOS.luta, PLANOS.luta, [], ref).plano).toBe(0)
  })
})

describe('rotas', () => {
  it('força no início e classe favorecem, e o rival recebe o oposto', () => {
    const forte = time({}, { classe: 'assassino', forca: { inicio: 8, meio: 5, fim: 5 } })
    const fraco = time({}, { classe: 'mago', forca: { inicio: 4, meio: 5, fim: 5 } })
    const a = efeitoDraft(forte, fraco, [], ref).rotas
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThanOrEqual(0.02)
    expect(efeitoDraft(fraco, forte, [], ref).rotas).toBeCloseTo(-a, 10)
  })
})

describe('sinergia e penalidades', () => {
  const neutro = time({ iniciacao: 5, protecao: 5, explosao: 5, danoContinuo: 5, alcance: 5, resistencia: 6, pressaoLateral: 5 })

  it('soma as duplas da planilha em qualquer ordem', () => {
    const base = efeitoDraft(neutro, neutro, [], ref).sinergia
    const com = efeitoDraft(neutro, neutro, [{ campeaoA: 'x-suporte', campeaoB: 'x-topo', bonus: 0.015 }], ref).sinergia
    expect(com - base).toBeCloseTo(0.015, 10)
    expect(efeitoDraft(neutro, neutro, [{ campeaoA: 'x-topo', campeaoB: 'fora', bonus: 0.015 }], ref).sinergia).toBe(base)
  })

  it('funções fortes que combinam dão bônus, até 0,03', () => {
    expect(efeitoDraft(time({ iniciacao: 7, explosao: 7 }), neutro, [], ref).sinergia).toBeCloseTo(0.01, 10)
    const muitas = Array.from({ length: 5 }, () => ({ campeaoA: 'x-topo', campeaoB: 'x-meio', bonus: 0.02 }))
    expect(efeitoDraft(neutro, neutro, muitas, ref).sinergia).toBe(0.03)
  })

  it('penaliza dano único, falta de resistência e falta de iniciação', () => {
    const completo = { iniciacao: 6, resistencia: 6 }
    expect(efeitoDraft(time(completo), neutro, [], ref).penalidade).toBe(0)
    expect(efeitoDraft(time(completo, { dano: 'fisico' }), neutro, [], ref).penalidade).toBeCloseTo(-0.02, 10)
    expect(efeitoDraft(time({ iniciacao: 6 }), neutro, [], ref).penalidade).toBeCloseTo(-0.01, 10)
    expect(efeitoDraft(time({ resistencia: 6 }), neutro, [], ref).penalidade).toBeCloseTo(-0.01, 10)
    expect(efeitoDraft(time({}, { dano: 'magico' }), neutro, [], ref).penalidade).toBeCloseTo(-0.04, 10)
  })
})

describe('total', () => {
  it('é a soma das partes, limitada a 0,08', () => {
    const bom = time({ iniciacao: 10, explosao: 8, resistencia: 10 }, { classe: 'assassino', forca: { inicio: 10, meio: 5, fim: 5 } })
    const ruim = time({ alcance: 10, danoContinuo: 10 }, { classe: 'mago', dano: 'magico', forca: { inicio: 1, meio: 5, fim: 5 } })
    const s = [{ campeaoA: 'x-topo', campeaoB: 'x-meio', bonus: 0.02 }]
    const a = efeitoDraft(bom, ruim, s, ref)
    const b = efeitoDraft(ruim, bom, [], ref)
    expect(a.plano + a.rotas + a.sinergia + a.penalidade).toBeGreaterThanOrEqual(0.08 - 1e-9)
    expect(a.total).toBeCloseTo(0.08, 10)
    expect(b.plano + b.rotas + b.sinergia + b.penalidade).toBeLessThan(-0.07)
    expect(b.total).toBeGreaterThanOrEqual(-0.08)
  })

  it.each([0, 5, 10])('funções todas %i não geram NaN', (v) => {
    const iguais = criarCampeoesTeste().map((c) => ({ ...c, funcoes: funcoesIguais(v) }))
    const r = calcularReferencia(iguais)
    const t = Object.fromEntries(POSICOES.map((p) => [p, iguais.find((c) => c.posicao === p)!])) as Composicao
    for (const x of Object.values(efeitoDraft(t, t, [], r))) expect(Number.isFinite(x)).toBe(true)
  })
})
