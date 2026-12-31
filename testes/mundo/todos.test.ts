import { describe, expect, it } from 'vitest'
import { diaDaSerie, distribuirDias } from '../../src/mundo/agenda'
import { montarTabela } from '../../src/mundo/classificacao'
import { FORMATOS, type Serie } from '../../src/mundo/formatos/formato'
import { fase, jogada, jogarFase, nomes } from './apoio'

const TODOS = FORMATOS.todos_contra_todos
const par = (s: Pick<Serie, 'a' | 'b'>) => [s.a, s.b].sort().join(' x ')
const ordem = (times: string[], series: Serie[], semente = 'x') => montarTabela(times, series, semente).map((l) => l.timeId)

describe('todos contra todos', () => {
  it.each([[7, 7], [8, 7], [10, 9]])('com %i times são %i rodadas, cada par se enfrenta uma vez e ninguém joga duas vezes na rodada', (n, rodadas) => {
    const times = nomes(n)
    expect(TODOS.rodadas(times, fase())).toBe(rodadas)
    const series = TODOS.proximas(times, [], fase())
    expect(series).toHaveLength((n * (n - 1)) / 2)
    expect(new Set(series.map(par)).size).toBe(series.length)
    expect(new Set(series.map((s) => s.id)).size).toBe(series.length)
    for (let r = 1; r <= rodadas; r++) {
      const naRodada = series.filter((s) => s.rodada === r).flatMap((s) => [s.a, s.b])
      expect(naRodada).toHaveLength(2 * Math.floor(n / 2))
      expect(new Set(naRodada).size).toBe(naRodada.length)
    }
  })

  it('14 times em 2 grupos: 7 rodadas, uma folga por time e nenhum jogo entre grupos', () => {
    const c = fase({ grupos: 2 })
    const times = nomes(14)
    expect(TODOS.rodadas(times, c)).toBe(7)
    const series = TODOS.proximas(times, [], c)
    for (const t of times) expect(series.filter((s) => s.a === t || s.b === t)).toHaveLength(6)
    // Serpentina: 1, 4, 5, 8, 9, 12, 13 e 2, 3, 6, 7, 10, 11, 14.
    const doGrupo = (g: number) => [...new Set(series.filter((s) => s.grupo === g).flatMap((s) => [s.a, s.b]))].sort()
    expect(doGrupo(0)).toEqual(['t1', 't4', 't5', 't8', 't9', 't12', 't13'].sort())
    expect(doGrupo(1)).toHaveLength(7)
  })

  it('o calendário sai inteiro de uma vez, e depois não há mais séries', () => {
    const series = jogarFase(TODOS, nomes(8), fase())
    expect(series).toHaveLength(28)
    expect(TODOS.proximas(nomes(8), series, fase())).toEqual([])
  })

  it('a semente muda a ordem dos confrontos', () => {
    const de = (semente: string) => TODOS.proximas(nomes(8), [], fase({ semente })).map(par)
    expect(de('x')).toEqual(de('x'))
    expect(de('x')).not.toEqual(de('y'))
  })

  it('classificados de dois grupos saem 1A, 1B, 2A, 2B', () => {
    const c = fase({ grupos: 2 })
    const times = nomes(8)
    const series = jogarFase(TODOS, times, c, (s) => (times.indexOf(s.a) < times.indexOf(s.b) ? 'a' : 'b'))
    // Grupos 1, 4, 5, 8 e 2, 3, 6, 7, sempre com o menor número vencendo.
    expect(TODOS.classificar(times, series, c)).toEqual(['t1', 't2', 't4', 't3', 't5', 't6', 't8', 't7'])
  })
})

describe('tabela', () => {
  it('soma séries, jogos e o tempo das vitórias', () => {
    const [t1, t2] = montarTabela(['t1', 't2'], [jogada('t1', 't2', 2, 1, 32)], 'x')
    expect(t1).toEqual({ timeId: 't1', vitorias: 1, derrotas: 0, jogosGanhos: 2, jogosPerdidos: 1, minutosPorVitoria: 32 })
    expect(t2).toEqual({ timeId: 't2', vitorias: 0, derrotas: 1, jogosGanhos: 1, jogosPerdidos: 2, minutosPorVitoria: 32 })
    expect(montarTabela(['t1'], [], 'x')[0]!.minutosPorVitoria).toBeNull()
  })

  it('série ainda sem resultado não conta', () => {
    const { resultado: _, ...futura } = jogada('t1', 't2', 2, 0)
    expect(montarTabela(['t1', 't2'], [futura], 'x').every((l) => l.vitorias + l.derrotas === 0)).toBe(true)
  })

  it('empate de dois times: vale o confronto direto, mesmo com saldo pior', () => {
    const series = [jogada('t1', 't2', 2, 1), jogada('t3', 't1', 2, 0), jogada('t2', 't3', 2, 0), jogada('t2', 't4', 2, 0), jogada('t1', 't4', 2, 1), jogada('t4', 't3', 2, 0)]
    // t1 e t2 têm 2 vitórias; o saldo de t2 é maior, mas t1 venceu o confronto.
    expect(ordem(['t2', 't1', 't3', 't4'], series).slice(0, 2)).toEqual(['t1', 't2'])
  })

  it('empate triplo circular: decide o saldo de jogos', () => {
    const series = [jogada('t1', 't2', 2, 0), jogada('t2', 't3', 2, 1), jogada('t3', 't1', 2, 1)]
    // Saldos: t1 +1, t3 0, t2 -1.
    expect(ordem(['t3', 't2', 't1'], series)).toEqual(['t1', 't3', 't2'])
  })

  it('separado um dos empatados, os outros voltam ao confronto direto', () => {
    // Circular entre t1, t2 e t3. Contra t4, t1 perde saldo: sobram t2 e t3 iguais em saldo, e t2 venceu t3.
    const series = [
      jogada('t1', 't2', 2, 1), jogada('t2', 't3', 2, 1), jogada('t3', 't1', 2, 1),
      jogada('t1', 't4', 2, 1), jogada('t2', 't4', 2, 0), jogada('t3', 't4', 2, 0),
    ]
    expect(ordem(['t1', 't3', 't2', 't4'], series)).toEqual(['t2', 't3', 't1', 't4'])
  })

  it('tudo igual menos o tempo: quem vence mais rápido fica à frente', () => {
    const series = [jogada('t1', 't2', 2, 0, 35), jogada('t2', 't3', 2, 0, 25), jogada('t3', 't1', 2, 0, 30)]
    expect(ordem(['t1', 't2', 't3'], series)).toEqual(['t2', 't3', 't1'])
  })

  it('empate total: o sorteio com semente dá sempre a mesma ordem, em qualquer ordem de entrada', () => {
    const series = [jogada('t1', 't2', 2, 0), jogada('t2', 't3', 2, 0), jogada('t3', 't1', 2, 0)]
    const sorteios = Array.from({ length: 20 }, (_, i) => `s${i}`).map((s) => {
      expect(ordem(['t1', 't2', 't3'], series, s)).toEqual(ordem(['t3', 't1', 't2'], series, s))
      return ordem(['t1', 't2', 't3'], series, s).join()
    })
    expect(new Set(sorteios).size).toBeGreaterThan(2)
  })
})

describe('agenda', () => {
  const QUI_A_DOM = [3, 4, 5, 6]
  it('9 rodadas em 5 semanas de quinta a domingo: no máximo 2 por semana, sem dividir dia', () => {
    const blocos = distribuirDias(9, 1, 5, QUI_A_DOM)
    expect(blocos).toHaveLength(9)
    const semanas = blocos.map((b) => new Set(b.map((d) => Math.floor(d / 7))))
    for (const s of semanas) expect(s.size).toBe(1)
    const porSemana = [0, 1, 2, 3, 4].map((w) => semanas.filter((s) => s.has(w)).length)
    expect(porSemana).toEqual([2, 2, 2, 2, 1])
    const dias = blocos.flat()
    expect(dias).toEqual([...dias].sort((a, b) => a - b))
    expect(new Set(dias).size).toBe(dias.length)
    expect(blocos[0]).toEqual([3, 4])
  })

  it('a semana 12 começa no dia 77', () => {
    expect(distribuirDias(1, 12, 1, [0])).toEqual([[77]])
  })

  it('as séries ocupam o fim do bloco, e as que sobram dividem os dias', () => {
    expect([0].map((i) => diaDaSerie([3, 4, 5, 6], i, 1))).toEqual([6])
    expect([0, 1].map((i) => diaDaSerie([3, 4, 5, 6], i, 2))).toEqual([5, 6])
    expect([0, 1, 2, 3, 4].map((i) => diaDaSerie([3, 4], i, 5))).toEqual([3, 3, 3, 4, 4])
  })

  it('rodadas demais para os dias disponíveis lança erro com o nome da causa', () => {
    expect(() => distribuirDias(9, 1, 2, QUI_A_DOM)).toThrow('9 rodadas não cabem em 8 dias de jogo.')
  })
})
