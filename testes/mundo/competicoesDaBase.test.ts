import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import type { ConfigSerie } from '../../src/motor/serie'
import { dispensar, encerrarCategoria, motivoParaNao } from '../../src/mundo/base'
import { avancarDia, criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { jogarDiaDaBase, mundoDaBase, numerosDoJovem, simularPorFormula } from '../../src/mundo/competicoesDaBase'
import { configDaSerie, diasDoAno, seriesDoDia } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { criarEscalacao } from '../fabricas'
import { packComTorneio } from '../pack/packTeste'
import { avancarSemParar, placar } from './apoio'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = (m = mundo, timeId = 'gra') => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'ligas' })
/** Só os dias da base, sem os jogos principais. */
const ate = (c: Carreira, dia: number) => {
  while (c.dia < dia) c = { ...jogarDiaDaBase(c), dia: c.dia + 1 }
  return c
}
const CATEGORIAS = ['academy', 'trainee'] as const

describe('ligas academy e copas trainee', () => {
  const fim = ate(nova(), diasDoAno(mundo))

  it('a temporada da base termina com um campeão em cada competição', () => {
    for (const comp of mundo.competicoesDaBase) {
      const estado = fim.base!.temporadas[comp.categoria].competicoes[comp.id]!
      const times = mundo.times.filter((t) => t.ligaId === comp.ligaId).map((t) => t.id)
      expect([...estado.classificacao!].sort(), comp.id).toEqual([...times].sort())
    }
  })

  it('os números de cada jovem somam o que ele jogou no ano, e zeram na virada', () => {
    const meu = fim.base!.jovens.find((j) => j.timeId === 'gra' && j.categoria === 'academy')!
    const n = numerosDoJovem(fim, meu.id)!
    // Oito times, três etapas: pelo menos 7 jogos em cada.
    expect(n.jogos).toBeGreaterThanOrEqual(21)
    expect(n.vitorias).toBeLessThanOrEqual(n.jogos)
    const classificacoes = Object.fromEntries(Object.entries(fim.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['gra'] }]))
    const seguinte = virarAno({ ...fim, temporada: { ...fim.temporada, competicoes: classificacoes } })
    expect(numerosDoJovem(seguinte, meu.id)).toBeNull()
    expect(seguinte.base!.temporadas.academy.numero).toBe(2)
    expect(seriesDoDia(seguinte.base!.temporadas.academy, 0).length + seriesDoDia(seguinte.base!.temporadas.academy, 1).length).toBeGreaterThan(0)
  })

  it('com a minha academy encerrada, a liga segue com um time a menos', () => {
    const c = ate(encerrarCategoria(nova(), 'academy'), diasDoAno(mundo))
    for (const e of [1, 2, 3]) {
      const { classificacao } = c.base!.temporadas.academy.competicoes[`brasil-academy-${e}`]!
      expect(classificacao).toHaveLength(7)
      expect(classificacao).not.toContain('gra')
      expect(c.base!.temporadas.trainee.competicoes[`brasil-trainee-${e}`]!.classificacao).toContain('gra')
    }
  })

  it('no meio da competição, encerrar diz em que semana dá; entre duas, a seguinte já vem sem o time', () => {
    const meio = ate(nova(), 21)
    expect(motivoParaNao(meio, { tipo: 'encerrar', categoria: 'academy' })).toMatch(/semana 8/)
    expect(() => encerrarCategoria(meio, 'academy')).toThrow()
    const entre = ate(nova(), 9 * 7)
    expect(motivoParaNao(entre, { tipo: 'encerrar', categoria: 'academy' })).toBeNull()
    const c = ate(encerrarCategoria(entre, 'academy'), diasDoAno(mundo))
    expect(c.base!.temporadas.academy.competicoes['brasil-academy-1']!.classificacao).toContain('gra')
    expect(c.base!.temporadas.academy.competicoes['brasil-academy-2']!.classificacao).toHaveLength(7)
  })

  it('com um jovem só, o time joga com quatro convidados, fora das estatísticas', () => {
    let c = nova()
    const meus = c.base!.jovens.filter((j) => j.timeId === 'gra' && j.categoria === 'academy')
    for (const j of meus.slice(1)) c = dispensar(c, j.id)
    expect(mundoDaBase(c, 'academy').jogadores.filter((j) => j.timeId === 'gra')).toHaveLength(5)
    c = ate(c, 8 * 7)
    const { jogadores } = c.base!.temporadas.academy.competicoes['brasil-academy-1']!.estatisticas
    const conhecidos = new Set(c.base!.jovens.map((j) => j.id))
    expect(Object.keys(jogadores).filter((id) => !conhecidos.has(id))).toEqual([])
    expect(jogadores[meus[0]!.id]!.jogos).toBeGreaterThanOrEqual(7)
  })

  it('os jogos do time principal são idênticos com e sem competições da base', () => {
    const jogar = (x: ConfigSerie) => placar(x.semente.length % 2 === 0 ? (x.melhorDe + 1) / 2 : 0, x.semente.length % 2 === 0 ? 0 : (x.melhorDe + 1) / 2)
    let [a, b] = [nova(), nova({ ...mundo, competicoesDaBase: [] })]
    for (let d = 0; d < 14; d++) [a, b] = [avancarSemParar(a, jogar), avancarSemParar(b, jogar)]
    expect(a.temporada).toEqual(b.temporada)
    expect(a.mundo.jogadores).toEqual(b.mundo.jogadores)
  })

  it('pack sem competições da base avança o ano inteiro', () => {
    const m = lerPack(packComTorneio()).mundo!
    const c = ate(nova(m, 't1'), diasDoAno(m))
    for (const cat of CATEGORIAS) expect(c.base!.temporadas[cat].competicoes).toEqual({})
  })

  it('o passo leva só os jovens e o pedaço da base que mudaram', () => {
    const c = nova()
    const depois = avancarDia(c, (x) => placar((x.melhorDe + 1) / 2, 0)).carreira
    const passo = montarPasso(c, depois, null)
    expect(passo.base!.jovens!.length).toBeGreaterThan(0)
    expect(passo.base!.jovens!.length).toBeLessThan(c.base!.jovens.length)
    expect(aplicarPasso(c, JSON.parse(JSON.stringify(passo)))).toEqual(depois)
    expect(montarPasso(depois, { ...depois, dia: 2 }, null)).not.toHaveProperty('base')
  })
})

describe('placar por fórmula', () => {
  const base = nova()
  const t = base.base!.temporadas.academy
  const m = mundoDaBase(base, 'academy')
  const serie = [0, 1].flatMap((d) => seriesDoDia(t, d))[0]!
  const config = (semente: string, a = 70, b = 70, extra: Partial<ConfigSerie> = {}): ConfigSerie =>
    ({ ...configDaSerie(m, t, serie), semente, escalacoes: { a: criarEscalacao(a, 'x', mundo.campeoes), b: criarEscalacao(b, 'y', mundo.campeoes) }, ...extra })

  it('em 2.000 jogos, 5 de over a mais vence de 65% a 75%', () => {
    const vitorias = Array.from({ length: 2000 }, (_, i) => simularPorFormula(config(`s${i}`, 75, 70))).filter((r) => r.vencedor === 'a').length
    expect(vitorias / 2000).toBeGreaterThan(0.65)
    expect(vitorias / 2000).toBeLessThan(0.75)
  })

  it('a soma dos abates dos jogadores é o placar de abates, e a das mortes, o do rival', () => {
    for (let i = 0; i < 50; i++) {
      const r = simularPorFormula(config(`n${i}`, 70, 70, { melhorDe: 3 }))
      expect(Math.max(r.placar.a, r.placar.b)).toBe(2)
      expect(r.jogos).toHaveLength(r.placar.a + r.placar.b)
      for (const jogo of r.jogos) {
        const soma = (de: number, k: 'abates' | 'mortes' | 'assistencias') => jogo.stats.slice(de, de + 5).reduce((n, s) => n + s[k], 0)
        expect([soma(0, 'abates'), soma(5, 'abates')]).toEqual([jogo.abates.a, jogo.abates.b])
        expect([soma(5, 'mortes'), soma(0, 'mortes')]).toEqual([jogo.abates.a, jogo.abates.b])
        for (const s of jogo.stats.slice(0, 5)) expect(s.abates + s.assistencias).toBeLessThanOrEqual(jogo.abates.a)
        const usados = [...Object.values(jogo.campeoes.a), ...Object.values(jogo.campeoes.b)]
        expect(new Set(usados).size).toBe(10)
      }
    }
  })
})
