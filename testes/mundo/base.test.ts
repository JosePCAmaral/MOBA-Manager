import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCategoria, definirFocoDoJovem, descer, dispensar, encerrarCategoria, motivoParaNao, subir, type Jovem } from '../../src/mundo/base'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { acharPessoa } from '../../src/mundo/consultas'
import { gastoAnual } from '../../src/mundo/contratos'
import { virarSemana } from '../../src/mundo/semana'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { custoDaStaff } from '../../src/mundo/receitas'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'
import { atributosIguais } from '../fabricas'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = () => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'base' })
const daBase = (c: Carreira, categoria: Jovem['categoria'], timeId = 'gra') => c.base!.jovens.filter((j) => j.timeId === timeId && j.categoria === categoria)
const mudar = (c: Carreira, id: string, extra: Partial<Jovem>): Carreira => ({ ...c, base: { ...c.base!, jovens: c.base!.jovens.map((j) => (j.id === id ? { ...j, ...extra } : j)) } })
const elenco = (c: Carreira, timeId = 'gra') => c.mundo.jogadores.filter((j) => j.timeId === timeId)
const noFim = (c: Carreira): Carreira => ({
  ...c, dia: diasDoAno(c.mundo),
  temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: [c.timeId] }])) },
})
const time = mundo.times.find((t) => t.id === 'gra')!

describe('a base no começo', () => {
  it('a carreira nova tem 10 jovens em cada time tier 1 e nenhum no tier 2', () => {
    const c = nova()
    for (const t of mundo.times) {
      const tier1 = mundo.ligas.find((l) => l.id === t.ligaId)!.tier === 1
      for (const cat of ['academy', 'trainee'] as const) {
        const jovens = daBase(c, cat, t.id)
        expect(jovens.map((j) => j.posicao), t.nome).toEqual(tier1 ? [...POSICOES] : [])
        const [min, max] = cat === 'academy' ? [17, 21] : [16, 18]
        for (const j of jovens) { expect(j.idade).toBeGreaterThanOrEqual(min); expect(j.idade).toBeLessThanOrEqual(max) }
      }
    }
    expect(acharPessoa(c, daBase(c, 'academy')[0]!.id)).toMatchObject({ timeId: 'gra' })
  })

  it('manter a base entra no gasto do ano', () => {
    const c = nova()
    const salarios = elenco(c).reduce((n, j) => n + c.mercado.contratos[j.id]!.salario, 0)
    expect(gastoAnual(c, 'gra') - salarios - custoDaStaff(c)).toBe(0.045 * time.orcamento)
  })
})

describe('subir e descer', () => {
  it('subir tira da base e põe no elenco, com contrato de 2 anos', () => {
    const c = nova()
    const j = daBase(c, 'academy')[0]!
    const d = subir(c, j.id, 'principal')
    expect(d.base!.jovens.some((x) => x.id === j.id)).toBe(false)
    expect(d.mundo.jogadores.at(-1)).toMatchObject({ id: j.id, nick: j.nick, timeId: 'gra' })
    expect(d.mundo.jogadores.at(-1)).not.toHaveProperty('categoria')
    expect(d.mercado.contratos[j.id]).toMatchObject({ fim: 2 })
    expect(d.vestiario.jogadores[j.id]).toMatchObject({ energia: 0 })
    const t = daBase(c, 'trainee')[0]!
    expect(daBase(subir(c, t.id, 'academy'), 'academy').map((x) => x.id)).toContain(t.id)
  })

  it('com 10 no elenco, com menos de 17 anos ou com a folha cheia, subir diz por que não dá', () => {
    const c = nova()
    const j = daBase(c, 'academy')[0]!
    const motivo = (x: Carreira, id = j.id) => motivoParaNao(x, { tipo: 'subir', id, para: 'principal' })
    expect(motivo(c)).toBeNull()
    expect(motivo(mudar(c, j.id, { idade: 16 }))).toMatch(/17 anos/)
    const cheio = { ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, ...[1, 2, 3].map((n) => ({ ...elenco(c)[0]!, id: `x${n}` }))] } }
    expect(motivo(cheio)).toMatch(/10 jogadores/)
    const pobre = { ...c, mercado: { ...c.mercado, contratos: { ...c.mercado.contratos, [elenco(c)[0]!.id]: { salario: time.orcamento, fim: 1, multa: 0, titularidade: false } } } }
    expect(motivo(pobre)).toMatch(/orçamento/)
    expect(() => subir(pobre, j.id, 'principal')).toThrow()
    // Jovem de outro time não é meu para subir.
    expect(motivo(c, daBase(c, 'academy', 'pan')[0]!.id)).toMatch(/não está na sua base/)
    const t = daBase(c, 'trainee')[0]!
    const lotada = { ...c, base: { ...c.base!, jovens: [...c.base!.jovens, { ...j, id: 'y1' }, { ...j, id: 'y2' }] } }
    expect(motivoParaNao(lotada, { tipo: 'subir', id: t.id, para: 'academy' })).toMatch(/7/)
  })

  it('o único jogador da posição não pode descer', () => {
    const c = nova()
    const novo = (x: Carreira, id: string) => ({ ...x, mundo: { ...x.mundo, jogadores: x.mundo.jogadores.map((j) => (j.id === id ? { ...j, idade: 20 } : j)) } })
    const sozinho = elenco(c).find((j) => elenco(c).filter((x) => x.posicao === j.posicao).length === 1)!
    const reserva = elenco(c).find((j) => elenco(c).filter((x) => x.posicao === j.posicao).length === 2)!
    expect(motivoParaNao(novo(c, sozinho.id), { tipo: 'descer', id: sozinho.id })).toMatch(/posição/)
    expect(motivoParaNao({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === reserva.id ? { ...j, idade: 23 } : j)) } }, { tipo: 'descer', id: reserva.id })).toMatch(/22 anos/)
    const d = descer(novo(c, reserva.id), reserva.id)
    expect(elenco(d).some((j) => j.id === reserva.id)).toBe(false)
    expect(daBase(d, 'academy').at(-1)).toMatchObject({ id: reserva.id, observado: 1 })
    // O contrato continua, e pesa igual.
    expect(d.mercado.contratos[reserva.id]).toEqual(c.mercado.contratos[reserva.id])
    expect(gastoAnual(d, 'gra')).toBe(gastoAnual(c, 'gra'))
    expect(motivoParaNao(d, { tipo: 'dispensar', id: reserva.id })).toMatch(/contrato/)
    const volta = subir(d, reserva.id, 'principal')
    expect(volta.mercado.contratos[reserva.id]).toEqual(c.mercado.contratos[reserva.id])
    expect(gastoAnual(volta, 'gra')).toBe(gastoAnual(c, 'gra'))
  })

  it('ir à academy e voltar não apaga cansaço, moral nem a conversa de renovação, e quem acertou a saída não desce', () => {
    const inicio = nova()
    const r = elenco(inicio).find((j) => elenco(inicio).filter((x) => x.posicao === j.posicao).length === 2)!
    const conversa = { rodadas: 3, pedido: 0, acordo: null, encerrada: true }
    const c: Carreira = {
      ...inicio, mundo: { ...inicio.mundo, jogadores: inicio.mundo.jogadores.map((j) => (j.id === r.id ? { ...j, idade: 20 } : j)) },
      vestiario: { ...inicio.vestiario, jogadores: { ...inicio.vestiario.jogadores, [r.id]: { ...inicio.vestiario.jogadores[r.id]!, energia: -0.05, moral: -0.02, forma: -0.01 } } },
      mercado: { ...inicio.mercado, conversas: { [r.id]: conversa } },
    }
    const volta = subir(descer(c, r.id), r.id, 'principal')
    expect(volta.vestiario.jogadores[r.id]).toMatchObject({ energia: -0.05, moral: -0.02, forma: -0.01 })
    expect(volta.mercado.conversas[r.id]).toEqual(conversa)
    // Cada semana fora descansa como um domingo sem jogos.
    const depois = descer(c, r.id)
    expect(subir({ ...depois, dia: depois.dia + 7 }, r.id, 'principal').vestiario.jogadores[r.id]!.energia).toBeCloseTo(-0.01)
    const acertou = { ...c, mercado: { ...c.mercado, preContratos: { [r.id]: { timeId: 'pan', contrato: c.mercado.contratos[r.id]! } } } }
    expect(motivoParaNao(acertou, { tipo: 'descer', id: r.id })).toMatch(/já acertou/)
    const proposta = { id: 'p', jogadorId: r.id, timeId: 'pan', valor: 0, tipo: 'preContrato' as const, ate: 9 }
    expect(motivoParaNao({ ...c, mercado: { ...c.mercado, propostas: [proposta] } }, { tipo: 'descer', id: r.id })).toMatch(/proposta/)
  })

  it('dispensar manda para a soloQ da região', () => {
    const c = nova()
    const j = daBase(c, 'trainee')[2]!
    expect(dispensar(c, j.id).base!.jovens.find((x) => x.id === j.id)).toMatchObject({ categoria: 'soloq', timeId: '', regiaoId: 'brasil' })
  })
})

describe('criar e encerrar', () => {
  it('encerrar a academy corta o custo na semana seguinte', () => {
    const c = nova()
    const d = encerrarCategoria(c, 'academy')
    expect(gastoAnual(c, 'gra') - gastoAnual(d, 'gra')).toBe(0.03 * time.orcamento)
    expect(daBase(d, 'academy')).toEqual([])
    expect(daBase(d, 'trainee')).toHaveLength(5)
    expect(motivoParaNao(d, { tipo: 'subir', id: daBase(d, 'trainee')[0]!.id, para: 'academy' })).toMatch(/academy/i)
  })

  it('criar custa uma parte do orçamento e deixa a categoria aberta e vazia', () => {
    const d = encerrarCategoria(nova(), 'academy')
    const e = criarCategoria(d, 'academy')
    expect(d.mercado.caixa['gra']! - e.mercado.caixa['gra']!).toBe(0.02 * time.orcamento)
    expect(e.base!.times['gra']).toEqual({ academy: true, trainee: true })
    expect(motivoParaNao(e, { tipo: 'criar', categoria: 'academy' })).toMatch(/já/)
    expect(motivoParaNao({ ...d, mercado: { ...d.mercado, caixa: { ...d.mercado.caixa, gra: 1 } } }, { tipo: 'criar', categoria: 'academy' })).toMatch(/caixa/)
  })
})

describe('evolução e virada do ano', () => {
  const umAno = (c: Carreira) => {
    for (let s = 1; s <= 48; s++) c = virarSemana({ ...c, dia: s * 7 })
    return c
  }

  it('jovem com potencial alto ganha de 3 a 6 pontos em um ano, e o foco vale', () => {
    let c = nova()
    const [a, b] = daBase(c, 'trainee')
    for (const j of [a!, b!]) c = mudar(c, j.id, { idade: 17, potencial: 92, atributos: atributosIguais(65) })
    c = definirFocoDoJovem(c, b!.id, { tipo: 'atributo', atributo: 'macro' })
    const fim = umAno(c)
    const achar = (id: string) => fim.base!.jovens.find((j) => j.id === id)!
    for (const j of [a!, b!]) {
      expect(calcularOver(achar(j.id)) - 65).toBeGreaterThanOrEqual(3)
      expect(calcularOver(achar(j.id)) - 65).toBeLessThanOrEqual(6)
    }
    expect(achar(b!.id).atributos.macro).toBeGreaterThan(achar(b!.id).atributos.farm + 4)
    expect(() => definirFocoDoJovem(c, daBase(c, 'academy', 'pan')[0]!.id, { tipo: 'descanso' })).toThrow()
  })

  it('na virada, quem passou da idade sobe ou sai, e o relatório diz quem', () => {
    let c = nova()
    for (const j of c.base!.jovens.filter((x) => x.timeId === 'gra')) c = mudar(c, j.id, { idade: 17 })
    const [t] = daBase(c, 'trainee')
    const [a1, a2] = daBase(c, 'academy')
    c = mudar(mudar(mudar(c, t!.id, { idade: 18 }), a1!.id, { idade: 22 }), a2!.id, { idade: 22 })
    // Só cabe mais um no elenco.
    c = { ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores.map((j) => (j.timeId === 'gra' ? { ...j, idade: 21 } : j)), ...[1, 2].map((n) => ({ ...elenco(c)[0]!, idade: 21, id: `x${n}` }))] } }
    c = { ...c, vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, x1: c.vestiario.jogadores[elenco(c)[0]!.id]!, x2: c.vestiario.jogadores[elenco(c)[0]!.id]! } } }
    const d = virarAno(noFim(c))
    expect(daBase(d, 'academy').map((j) => j.id)).toContain(t!.id)
    const subiu = [a1!, a2!].filter((x) => elenco(d).some((j) => j.id === x.id))
    expect(subiu).toHaveLength(1)
    const texto = new Map(d.base!.relatorio.map((r) => [r.jovemId, r.texto]))
    expect([a1!, a2!].map((x) => texto.get(x.id)).sort()).toEqual(['saiu', 'subiu'])
    expect(texto.get(t!.id)).toBe('subiu')
  })

  it('as vagas da minha base são completadas se eu não mexi nela, e ficam abertas se mexi', () => {
    const c = nova()
    const sem = (x: Carreira) => daBase(virarAno(noFim(x)), 'academy').length
    expect(sem(c)).toBeGreaterThanOrEqual(5)
    let mexida = c
    for (const j of daBase(c, 'academy').filter((x) => x.idade < 22).slice(0, 4)) mexida = dispensar(mexida, j.id)
    expect(sem(mexida)).toBeLessThan(5)
  })

  it('os outros times sobem quem supera o reserva, com no máximo 10 no elenco e a base completa', () => {
    let c = nova()
    const craque = daBase(c, 'academy', 'pan').find((j) => j.idade < 22)!
    const daPosicao = elenco(c, 'pan').filter((j) => j.posicao === craque.posicao).map(calcularOver)
    c = mudar(c, craque.id, { atributos: atributosIguais(Math.max(...daPosicao) + 1), potencial: 95 })
    const d = virarAno(noFim(c))
    expect(elenco(d, 'pan').some((j) => j.id === craque.id)).toBe(true)
    for (const t of Object.keys(d.base!.times).filter((x) => x !== 'gra')) {
      expect(elenco(d, t).length).toBeLessThanOrEqual(10)
      for (const cat of ['academy', 'trainee'] as const) {
        const idades = daBase(d, cat, t).map((j) => j.idade)
        expect(idades.length, t).toBeGreaterThanOrEqual(5)
        expect(idades.length, t).toBeLessThanOrEqual(cat === 'academy' ? 7 : 5)
        expect(Math.max(...idades)).toBeLessThanOrEqual(cat === 'academy' ? 22 : 18)
      }
    }
  })
})
