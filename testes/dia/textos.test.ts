import { describe, expect, it } from 'vitest'
import { apresentar, desfecho } from '../../src/dia/textos'
import { politicaIA, type Estilo } from '../../src/motor/decisoesIA'
import type { Decisao } from '../../src/motor/decisoes'
import { avancar, criarPartida, decidir, type EstadoPartida } from '../../src/motor/partida'
import { POSICOES, type Lado } from '../../src/tipos'
import { criarConfig, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const LADOS: Lado[] = ['azul', 'vermelho']
const ESTILOS: Estilo[] = ['agressivo', 'medio', 'passivo']

/** Cada partida como a sequência de estados: um por decisão e o final. */
const jogos = Array.from({ length: 120 }, (_, i) => {
  const ia = (n: number) => politicaIA(ESTILOS[n % 3]!, 50)
  let e = avancar(criarPartida(criarConfig(`textos${i}`, 75, 70 + (i % 4) * 4, mundo)))
  const lista = [e]
  while (e.pendente) {
    e = avancar(decidir(e, { azul: ia(i)(e.pendente, 'azul', e), vermelho: ia(i + 1)(e.pendente, 'vermelho', e) }))
    lista.push(e)
  }
  return lista
})
const momentos = jogos.flat().filter((e) => e.pendente).flatMap((e) => LADOS.map((lado) => ({ e, d: e.pendente!, lado })))
const comOpcoes = (d: Decisao, muda: Partial<Decisao['opcoes']['azul'][number]>): Decisao => ({
  ...d,
  opcoes: { azul: d.opcoes.azul.map((o) => ({ ...o, ...muda })), vermelho: d.opcoes.vermelho.map((o) => ({ ...o, ...muda })) },
})

describe('apresentar', () => {
  it('todo tipo de decisão tem título e fala, vistos dos dois lados', () => {
    const vistos = new Set<string>()
    for (const { e, d, lado } of momentos) {
      vistos.add(`${d.tipo}:${lado === d.iniciativa}`)
      for (const risco of ['alto', 'medio', 'baixo'] as const) {
        const { titulo, fala } = apresentar(comOpcoes(d, { risco }), e, lado)
        for (const texto of [titulo, fala.texto]) {
          expect(texto).not.toMatch(/undefined|NaN|[{}]/)
          expect(texto.length).toBeGreaterThan(8)
          expect(texto.length).toBeLessThanOrEqual(62)
        }
      }
    }
    expect(vistos.size).toBe(20)
  })

  it('quem fala é do meu time e participa da jogada', () => {
    for (const { e, d, lado } of momentos) {
      const { fala } = apresentar(d, e, lado)
      const posicao = POSICOES.find((p) => e.config.escalacoes[lado].jogadores[p].id === fala.jogadorId)!
      expect(d.opcoes[lado].some((o) => o.postura === 'disputar' && o.posicoes.includes(posicao))).toBe(true)
    }
  })

  it('o número do dragão no título é o verdadeiro', () => {
    let vistos = 0
    for (const { e, d, lado } of momentos) {
      const rival = lado === 'azul' ? 'vermelho' : 'azul'
      const n = /Seria o (\d)º (deles|de vocês)/.exec(apresentar(d, e, lado).titulo)
      if (!n) continue
      vistos++
      expect(Number(n[1])).toBe(e.dragoes[n[2] === 'deles' ? rival : lado] + 1)
    }
    expect(vistos).toBeGreaterThan(20)
  })

  it('mudar só a chance, sem mudar o risco, não muda a fala', () => {
    for (const { e, d, lado } of momentos) {
      expect(apresentar(comOpcoes(d, { chance: 0.01 }), e, lado)).toEqual(apresentar(d, e, lado))
    }
  })

  it('mudar o risco muda a fala', () => {
    for (const { e, d, lado } of momentos) {
      const fala = (risco: 'alto' | 'baixo') => apresentar(comOpcoes(d, { risco }), e, lado).fala.texto
      expect(fala('alto')).not.toBe(fala('baixo'))
    }
  })

  it('o mesmo tipo de decisão não repete o título da vez anterior', () => {
    let pares = 0
    for (const jogo of jogos) {
      const anterior = new Map<string, string>()
      for (const e of jogo.filter((x) => x.pendente)) {
        const { titulo } = apresentar(e.pendente!, e, 'azul')
        const antes = anterior.get(e.pendente!.tipo)
        if (antes) { pares++; expect(titulo).not.toBe(antes) }
        anterior.set(e.pendente!.tipo, titulo)
      }
    }
    expect(pares).toBeGreaterThan(20)
  })
})

describe('desfecho', () => {
  const passos = jogos.flatMap((j) => j.slice(1).map((depois, i) => ({ antes: j[i]!, depois })))

  it('o ouro da decisão é o que cada lado ganhou nela', () => {
    for (const { antes } of passos.slice(0, 200)) {
      const d = antes.pendente!
      const depois: EstadoPartida = decidir(antes, { azul: d.opcoes.azul[0]!.id, vermelho: d.opcoes.vermelho[0]!.id })
      for (const l of LADOS) expect(depois.decisoes.at(-1)!.ouro[l]).toBe(Math.round(depois.ouro[l] - antes.ouro[l]))
    }
  })

  it('conta só o que aconteceu por causa da decisão', () => {
    for (const { antes, depois } of passos) {
      const minuto = antes.pendente!.minuto
      const novos = depois.eventos.slice(antes.eventos.length).filter((x) => x.minuto === minuto)
      const texto = desfecho(depois, antes.totalDecisoes)
      for (const l of LADOS) {
        if (texto[l] === 'Núcleo destruído') { expect(depois.vencedor).toBe(l); continue }
        const abates = novos.filter((x) => x.tipo === 'abate' && x.lado === l).length
        expect(Number(/(\d+) abates?/.exec(texto[l])?.[1] ?? 0)).toBe(abates)
        expect(texto[l].includes('dragão')).toBe(novos.some((x) => x.tipo === 'dragao' && x.lado === l))
      }
    }
  })
})
