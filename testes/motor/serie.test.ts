import { describe, expect, it } from 'vitest'
import {
  bloqueados, criarSerie, definirLados, escalacoesDoJogo, escolhaIA, jogoDecisivo, quemEscolhe, registrarJogo, registrarPedido,
  sementeDoJogo, trocarTitular, vencedorDaSerie, type ConfigSerie, type Equipe, type EscolhaInicial, type EstadoSerie, type JogoDaSerie,
} from '../../src/motor/serie'
import { POSICOES, type Lado, type Posicao } from '../../src/tipos'
import { criarEscalacao, criarJogador, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const serie = (melhorDe: 1 | 3 | 5, extra: Partial<ConfigSerie> = {}) =>
  criarSerie({
    semente: 's', mundo, melhorDe, patch: {}, decisivo: false, escolheNoPrimeiro: 'a',
    escalacoes: { a: criarEscalacao(75, 't1', mundo.campeoes), b: criarEscalacao(75, 't2', mundo.campeoes) },
    ...extra,
  })
/** Um jogo com dez campeões ainda não usados. */
function jogo(s: EstadoSerie, vencedor: Equipe): JogoDaSerie {
  const livres = (p: Posicao) => mundo.campeoes.filter((c) => c.posicao === p)
  const n = s.jogos.length * 2
  const time = (k: number) => Object.fromEntries(POSICOES.map((p) => [p, livres(p)[n + k]!.id])) as Record<Posicao, string>
  return {
    lados: { azul: 'a', primeiro: 'azul' }, campeoes: { azul: time(0), vermelho: time(1) }, vencedor, minutos: 30, abates: { a: 10, b: 8 },
  }
}
const jogar = (s: EstadoSerie, ...vencedores: Equipe[]) => vencedores.reduce((x, v) => registrarJogo(x, jogo(x, v)), s)

describe('série', () => {
  it.each([[1, 1], [3, 2], [5, 3]] as const)('MD%i acaba com %i vitórias', (md, n) => {
    let s = serie(md)
    for (let i = 0; i < n; i++) {
      expect(vencedorDaSerie(s)).toBeNull()
      s = jogar(s, 'b')
    }
    expect(vencedorDaSerie(s)).toBe('b')
    expect(s.placar).toEqual({ a: 0, b: n })
    expect(() => jogar(s, 'a')).toThrow('já terminou')
  })

  it('do segundo jogo em diante, o perdedor escolhe', () => {
    const s = serie(5)
    expect(quemEscolhe(s)).toBe('a')
    expect(quemEscolhe(jogar(s, 'a'))).toBe('b')
    expect(quemEscolhe(jogar(s, 'a', 'b'))).toBe('a')
  })

  const lados: Lado[] = ['azul', 'vermelho']
  const ordens = ['primeiro', 'segundo'] as const
  it.each(lados.flatMap((lado) => ordens.map((ordem) => [lado, ordem] as const)))(
    'lado %s e ordem %s, em qualquer sequência',
    (lado, ordem) => {
      // Quem escolhe o lado é "a"; "b" responde a ordem.
      const x = definirLados('a', { tipo: 'lado', lado }, { tipo: 'ordem', ordem })
      expect(x.azul).toBe(lado === 'azul' ? 'a' : 'b')
      const ladoB: Lado = lado === 'azul' ? 'vermelho' : 'azul'
      expect(x.primeiro).toBe(ordem === 'primeiro' ? ladoB : lado)
      // "b" escolhe a ordem e "a" responde o lado: a mesma situação.
      expect(definirLados('b', { tipo: 'ordem', ordem }, { tipo: 'lado', lado })).toEqual(x)
    },
  )

  it('escolher e responder a mesma coisa lança erro', () => {
    expect(() => definirLados('a', { tipo: 'lado', lado: 'azul' }, { tipo: 'lado', lado: 'azul' })).toThrow()
  })

  it('a IA responde só o que sobrou, e sempre igual', () => {
    const s = serie(3)
    expect(escolhaIA(s)).toEqual(escolhaIA(s))
    expect(escolhaIA(s, { tipo: 'lado', lado: 'azul' }).tipo).toBe('ordem')
    expect(escolhaIA(s, { tipo: 'ordem', ordem: 'primeiro' }).tipo).toBe('lado')
    const vistas = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(escolhaIA(serie(3, { semente: `x${i}` })) satisfies EscolhaInicial)))
    expect(vistas.size).toBe(4)
  })

  it('Fearless soma os dez campeões de cada jogo: 40 no quinto', () => {
    const s = jogar(serie(5), 'a', 'b', 'a', 'b')
    expect(new Set(bloqueados(s)).size).toBe(40)
  })

  it('sem Fearless na regra, nada fica bloqueado', () => {
    const s = serie(3, { mundo: { ...mundo, regras: { ...mundo.regras, fearless: false } } })
    expect(bloqueados(jogar(s, 'a'))).toEqual([])
    expect(bloqueados(serie(1))).toEqual([])
  })

  it('dois pedidos negados seguidos e derrota tiram moral nos jogos seguintes', () => {
    let s = registrarPedido(registrarPedido(serie(5), 't1-meio', false), 't1-meio', false)
    s = jogar(s, 'b')
    const moral = (x: EstadoSerie) => escalacoesDoJogo(x, { azul: 'b', primeiro: 'azul' }).vermelho.estados['t1-meio']?.moral ?? 0
    expect(moral(s)).toBeCloseTo(-0.01)
    expect(moral(jogar(s, 'b'))).toBeCloseTo(-0.01)
  })

  it('com vitória, ou com um pedido aceito no meio, a moral não muda', () => {
    const moral = (x: EstadoSerie) => escalacoesDoJogo(x, { azul: 'a', primeiro: 'azul' }).azul.estados['t1-meio']?.moral ?? 0
    const negar = (x: EstadoSerie) => registrarPedido(x, 't1-meio', false)
    expect(moral(jogar(negar(negar(serie(3))), 'a'))).toBe(0)
    expect(moral(jogar(negar(registrarPedido(negar(serie(3)), 't1-meio', true)), 'b'))).toBe(0)
  })

  it('a moral nunca passa de -0,03', () => {
    const e = criarEscalacao(75, 't1', mundo.campeoes)
    e.estados = { 't1-meio': { forma: 0.01, moral: -0.03, energia: 0 } }
    let s = serie(3, { escalacoes: { a: e, b: criarEscalacao(75, 't2', mundo.campeoes) } })
    s = jogar(registrarPedido(registrarPedido(s, 't1-meio', false), 't1-meio', false), 'b')
    expect(escalacoesDoJogo(s, { azul: 'a', primeiro: 'azul' }).azul.estados['t1-meio']).toEqual({ forma: 0.01, moral: -0.03, energia: 0 })
  })

  describe('troca entre os jogos', () => {
    const reserva = criarJogador({ id: 'reserva', timeId: 't1', posicao: 'meio' })
    const outro = criarJogador({ id: 'outro', timeId: 't1', posicao: 'topo' })
    const comReservas = () => jogar(serie(3, {
      escalacoes: { a: { ...criarEscalacao(75, 't1', mundo.campeoes), reservas: [reserva, outro] }, b: criarEscalacao(75, 't2', mundo.campeoes) },
    }), 'a')

    it('o reserva entra na posição dele, e o titular pode voltar no jogo seguinte', () => {
      const antes = comReservas()
      const copia = structuredClone(antes)
      const s = trocarTitular(antes, 'a', 'reserva')
      expect(antes).toEqual(copia)
      const { jogadores, reservas } = s.config.escalacoes.a
      expect(jogadores).toEqual({ ...antes.config.escalacoes.a.jogadores, meio: reserva })
      expect(reservas.map((j) => j.id)).toEqual(['t1-meio', 'outro'])
      expect(s.config.escalacoes.b).toBe(antes.config.escalacoes.b)
      expect(escalacoesDoJogo(s, { azul: 'b', primeiro: 'azul' }).vermelho.jogadores.meio.id).toBe('reserva')
      expect(trocarTitular(s, 'a', 't1-meio')).toEqual(antes)
    })

    it('só entra quem está na reserva do time, e só com a série em aberto', () => {
      const s = comReservas()
      for (const id of ['t1-meio', 't2-meio', 'ninguem']) expect(() => trocarTitular(s, 'a', id)).toThrow('reserva')
      expect(() => trocarTitular(s, 'b', 'reserva')).toThrow('reserva')
      expect(() => trocarTitular(jogar(s, 'a'), 'a', 'reserva')).toThrow('já terminou')
    })
  })

  it('só o último jogo possível é decisivo, ou todos em uma série decisiva', () => {
    expect(jogoDecisivo(jogar(serie(5), 'a', 'b', 'a', 'b'))).toBe(true)
    expect(jogoDecisivo(jogar(serie(3), 'a', 'b'))).toBe(true)
    expect(jogoDecisivo(jogar(serie(3), 'a'))).toBe(false)
    expect(jogoDecisivo(serie(1))).toBe(false)
    expect(jogoDecisivo(serie(1, { decisivo: true }))).toBe(true)
  })

  it('cada jogo tem sua semente, e a série sobrevive a JSON', () => {
    const s = jogar(serie(3), 'a')
    expect(sementeDoJogo(s)).not.toBe(sementeDoJogo(serie(3)))
    const copia = JSON.parse(JSON.stringify(s)) as EstadoSerie
    expect(jogar(copia, 'b')).toEqual(JSON.parse(JSON.stringify(jogar(s, 'b'))))
  })
})
