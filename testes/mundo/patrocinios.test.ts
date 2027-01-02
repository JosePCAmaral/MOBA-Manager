import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { FINANCAS } from '../../src/motor/constantes'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { assinarPatrocinio, metaCumprida, ofertasPara, progressoDaMeta, prazoDoEspaco, type Patrocinio } from '../../src/mundo/patrocinios'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import type { Mundo } from '../../src/tipos'
import { packComTorneio } from '../pack/packTeste'
import { dinheiroConfere, passarDias } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const nova = (m: Mundo = mundo, timeId = m.times[0]!.id) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'patrocinios' })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
/** O segundo ano, com o espaço de apoio vazio. */
const segundoAno = (m: Mundo = mundo, timeId = 't16') => virarAno(passarDias(nova(m, timeId), diasDoAno(m)))
const marcas = (c: Carreira) => [...c.financas!.patrocinios, ...c.financas!.ofertas].map((p) => p.marca)

describe('patrocínios', () => {
  it('a carreira começa com três, que somam perto de 23% do orçamento por ano', () => {
    for (const t of real.times) {
      const { patrocinios, ofertas } = nova(real, t.id).financas!
      expect(patrocinios.map((p) => p.espaco)).toEqual([0, 1, 2])
      expect(patrocinios.map((p) => p.fim)).toEqual([2, 2, 1])
      expect(ofertas).toEqual([])
      expect(patrocinios.reduce((s, p) => s + p.fixo + p.bonus / 2, 0) / t.orcamento).toBeCloseTo(0.23, 3)
    }
  })

  it('o contrato que acaba abre o espaço com três ofertas, e nenhuma marca se repete', () => {
    const c = segundoAno()
    expect(c.financas!.patrocinios.map((p) => p.espaco)).toEqual([0, 1])
    expect(c.financas!.ofertas).toHaveLength(3)
    expect(new Set(marcas(c)).size).toBe(5)
    expect(prazoDoEspaco(c, 2)).toBe(3)
    // Mais fixo, menos bônus: as três valem o mesmo se a meta sai metade das vezes.
    const valores = c.financas!.ofertas.map((o) => o.fixo + o.bonus / 2)
    for (const v of valores) expect(Math.abs(v - valores[0]!)).toBeLessThan(3)
  })

  it('a oferta assinada ocupa o espaço, as outras somem, e ela paga por semana', () => {
    const antes = segundoAno()
    const oferta = antes.financas!.ofertas[2]!
    const c = assinarPatrocinio(antes, oferta.id)
    expect(c.financas!.patrocinios.find((p) => p.espaco === 2)).toMatchObject({ marca: oferta.marca, fixo: oferta.fixo })
    expect(c.financas!.ofertas).toEqual([])
    expect(() => assinarPatrocinio(c, oferta.id)).toThrow()
    const depois = passarDias(c, 7)
    dinheiroConfere(depois)
    const porAno = c.financas!.patrocinios.reduce((s, p) => s + p.fixo, 0)
    expect(Math.abs(depois.financas!.extrato.patrocinios - porAno / (diasDoAno(mundo) / 7))).toBeLessThan(3)
  })

  it('sem escolha, a direção assina a segura no terceiro domingo', () => {
    const c = segundoAno()
    const segura = [...c.financas!.ofertas].sort((a, b) => b.fixo - a.fixo)[0]!
    expect(passarDias(c, 14).financas!.ofertas).toHaveLength(3)
    const depois = passarDias(c, 21)
    expect(depois.financas!.ofertas).toEqual([])
    expect(depois.financas!.patrocinios.find((p) => p.espaco === 2)!.marca).toBe(segura.marca)
  })

  it('com o dobro dos fãs, a oferta é cerca de 41% maior', () => {
    const c = nova(real, 'din')
    const dobro = com(c, { fas: c.financas!.fas * 2 })
    expect(ofertasPara(dobro, 0)[0]!.fixo / ofertasPara(c, 0)[0]!.fixo).toBeCloseTo(Math.SQRT2, 2)
  })

  it('nenhuma meta de posição se cumpre ficando em último', () => {
    for (const t of real.times) {
      const c = nova(real, t.id)
      const naLiga = real.times.filter((x) => x.ligaId === t.ligaId).length
      for (const espaco of [0, 1, 2] as const) for (const { meta } of ofertasPara(c, espaco)) if (meta.tipo === 'posicao') {
        expect(meta.ate, t.id).toBeGreaterThanOrEqual(1)
        expect(meta.ate, t.id).toBeLessThanOrEqual(naLiga * 0.75)
      }
    }
  })

  it('pack sem patrocinadores.csv usa marcas genéricas', () => {
    expect(mundo.patrocinadores).toEqual([])
    const c = segundoAno()
    for (const m of marcas(c)) expect(m).toMatch(/^Marca [A-Z]$/)
    expect(new Set(marcas(c)).size).toBe(5)
  })

  it('as marcas do pack aparecem na região delas', () => {
    expect(real.patrocinadores.length).toBeGreaterThanOrEqual(40)
    for (const t of ['gra', 'din']) {
      const regiao = real.ligas.find((l) => l.id === real.times.find((x) => x.id === t)!.ligaId)!.regiaoId
      for (const m of marcas(nova(real, t))) {
        const marca = real.patrocinadores.find((p) => p.nome === m)!
        expect([undefined, regiao]).toContain(marca.regiaoId)
      }
    }
  })
})

describe('metas', () => {
  const p = (meta: Patrocinio['meta']): Patrocinio => ({ id: 'x', marca: 'X', espaco: 0, fixo: 0, bonus: 1_000, meta, fim: 9, desde: 1 })
  const so = (c: Carreira, ...lista: Patrocinio[]) => com(c, { patrocinios: lista, ofertas: [] })

  it('o bônus de posição é pago uma vez por temporada, e de novo na seguinte', () => {
    let c = passarDias(so(nova(mundo, 't16'), p({ tipo: 'posicao', ate: 8 })), diasDoAno(mundo))
    expect(c.financas!.extrato.patrocinios).toBe(1_000)
    dinheiroConfere(c)
    c = virarAno(c)
    c = passarDias(com(c, { ofertas: [] }), diasDoAno(mundo))
    expect(c.financas!.extrato.patrocinios).toBe(1_000)
  })

  it('vitórias e fãs são conferidos só no fim da temporada', () => {
    const c = so(nova(mundo, 't16'), p({ tipo: 'vitorias', porcento: 50 }), { ...p({ tipo: 'fas', quantos: 1 }), id: 'y', espaco: 1 })
    expect(passarDias(c, diasDoAno(mundo) - 7).financas!.extrato.patrocinios).toBe(0)
    expect(passarDias(c, diasDoAno(mundo)).financas!.extrato.patrocinios).toBe(2_000)
    expect(passarDias(c, diasDoAno(mundo), () => false).financas!.extrato.patrocinios).toBe(1_000)
  })

  it('uma etapa que já tinha acabado antes de assinar não conta', () => {
    const fim = passarDias(nova(mundo, 't16'), diasDoAno(mundo))
    const meta = { tipo: 'posicao', ate: 8 } as const
    expect(metaCumprida(fim, p(meta))).toBe(true)
    expect(metaCumprida(fim, { ...p(meta), desde: 99 })).toBe(false)
  })

  it('o progresso mostra onde estou', () => {
    const c = passarDias(nova(mundo, 't16'), 14)
    expect(progressoDaMeta(c, p({ tipo: 'vitorias', porcento: 60 }))).toEqual({ agora: 100, alvo: 60 })
    expect(progressoDaMeta(c, p({ tipo: 'fas', quantos: 5 }))).toEqual({ agora: c.financas!.fas, alvo: 5 })
    expect(progressoDaMeta(nova(), p({ tipo: 'vitorias', porcento: 60 }))).toBeNull()
  })

  it('time em liga sem etapas só recebe metas de fãs, e vira o ano', () => {
    const t = real.times.find((x) => !real.competicoes.some((k) => k.ligaId === x.ligaId))!
    const c = nova(real, t.id)
    for (const espaco of [0, 1, 2] as const) for (const o of ofertasPara(c, espaco)) expect(o.meta.tipo).toBe('fas')
    expect(FINANCAS.patrocinios.espacos).toHaveLength(3)
  })
})
