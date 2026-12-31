import { describe, expect, it } from 'vitest'
import { politicaIA } from '../../src/motor/decisoesIA'
import { simularPartida } from '../../src/motor/partida'
import { criarConfig, criarMundoTeste } from '../fabricas'
import fixos from './resultadosFixos.json'

const mundo = criarMundoTeste()
const ia = politicaIA('medio', 50)
const jogos = Array.from({ length: 30 }, (_, i) =>
  simularPartida(criarConfig(`fixo${i}`, 75, 75 + (i % 3) * 4, mundo), { azul: ia, vermelho: ia }),
)
const LOCAIS = ['topo', 'meio', 'baixo', 'dragao', 'batedor', 'colosso', 'baseAzul', 'baseVermelho']

describe('o que o motor conta', () => {
  it('os 30 jogos gravados continuam iguais', () => {
    const atual = jogos.map((e) => ({
      vencedor: e.vencedor, minuto: e.minuto, ouro: e.ouro,
      stats: e.stats.map((s) => [s.abates, s.mortes, s.assistencias, s.farm, Math.round(s.ouro)]),
    }))
    expect(atual).toEqual(fixos.partidas)
  })

  it('todo abate tem autor, vítima do outro time e local', () => {
    for (const e of jogos) {
      const time = (id?: string) => Object.values(e.config.escalacoes.azul.jogadores).some((j) => j.id === id) ? 'azul' : 'vermelho'
      for (const x of e.eventos.filter((x) => x.tipo === 'abate')) {
        expect(time(x.jogadorId)).toBe(x.lado)
        expect(x.vitimaId).toBeDefined()
        expect(time(x.vitimaId)).not.toBe(x.lado)
        expect(LOCAIS).toContain(x.local)
      }
    }
  })

  it('vítimas e ajudantes dos eventos batem com as estatísticas', () => {
    for (const e of jogos) {
      for (const s of e.stats) {
        expect(e.eventos.filter((x) => x.vitimaId === s.jogadorId)).toHaveLength(s.mortes)
        expect(e.eventos.filter((x) => x.ajudantesIds?.includes(s.jogadorId))).toHaveLength(s.assistencias)
      }
    }
  })

  it('objetivos, torres, lutas e o fim têm local', () => {
    for (const e of jogos) {
      for (const x of e.eventos.filter((x) => x.tipo !== 'decisao' && x.tipo !== 'execucao')) expect(LOCAIS, x.texto).toContain(x.local)
      expect(e.eventos.at(-1)!.local).toBe(e.vencedor === 'azul' ? 'baseVermelho' : 'baseAzul')
    }
  })

  it('o ouro de cada time por minuto acompanha a diferença e termina no total', () => {
    for (const e of jogos) {
      const { azul, vermelho } = e.ouroPorMinuto
      expect(azul).toHaveLength(e.minuto)
      expect(vermelho).toHaveLength(e.minuto)
      azul.forEach((v, i) => expect(Math.abs(v - vermelho[i]! - e.historicoOuro[i]!)).toBeLessThanOrEqual(1))
      expect(azul.at(-1)).toBe(Math.round(e.ouro.azul))
      expect(vermelho.at(-1)).toBe(Math.round(e.ouro.vermelho))
    }
  })
})
