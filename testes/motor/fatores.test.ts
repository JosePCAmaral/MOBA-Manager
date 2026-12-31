import { describe, expect, it } from 'vitest'
import { politicaIA } from '../../src/motor/decisoesIA'
import { resumirPartida, type Fator } from '../../src/motor/fatores'
import { simularPartida, type ConfigPartida, type EstadoPartida } from '../../src/motor/partida'
import { criarConfig, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const media = politicaIA('medio', 50)
const N = 60

function jogos(ajuste: (c: ConfigPartida) => void, vermelho = 75): EstadoPartida[] {
  return Array.from({ length: N }, (_, i) => {
    const c = criarConfig(`f${i}`, 75, vermelho, mundo)
    c.campeoes.vermelho = { ...c.campeoes.azul } // mesma composição: só muda o que o teste pede
    ajuste(c)
    return simularPartida(c, { azul: media, vermelho: media })
  })
}
/** Fator que mais vezes fica em primeiro. */
function principal(lista: EstadoPartida[]): Fator {
  const n = new Map<Fator, number>()
  for (const e of lista) {
    const f = resumirPartida(e).fatores[0]!.fator
    n.set(f, (n.get(f) ?? 0) + 1)
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]![0]
}

describe('resumo da partida', () => {
  it('times iguais, exceto pela maestria: maestria é o principal fator', () => {
    const lista = jogos((c) => {
      for (const j of Object.values(c.escalacoes.vermelho.jogadores)) for (const id in j.maestrias) j.maestrias[id] = 10
    })
    expect(principal(lista)).toBe('maestria')
  })

  it('times iguais, exceto pelo over: elenco é o principal fator', () => {
    expect(principal(jogos(() => {}, 85))).toBe('elenco')
  })

  it('times iguais, exceto pelo patch: patch é o principal fator', () => {
    const lista = jogos((c) => {
      c.campeoes.vermelho = Object.fromEntries(
        Object.entries(c.campeoes.azul).map(([p, id]) => [p, mundo.campeoes.find((x) => x.posicao === p && x.id !== id)!.id]),
      ) as typeof c.campeoes.azul
      // Cópias dos campeões do azul, com ids diferentes e um patch forte.
      const copias = Object.entries(c.campeoes.vermelho).map(([p, id]) => ({
        ...mundo.campeoes.find((x) => x.id === c.campeoes.azul[p as keyof typeof c.campeoes.azul])!, id,
      }))
      c.mundo = { ...mundo, campeoes: mundo.campeoes.map((x) => copias.find((k) => k.id === x.id) ?? x) }
      c.patch = Object.fromEntries([
        ...Object.values(c.campeoes.azul).map((id) => [id, -0.05]),
        ...copias.map((k) => [k.id, 0.05]),
      ])
    })
    expect(principal(lista)).toBe('patch')
  })

  it('sempre três fatores diferentes, em ordem, com texto', () => {
    for (const e of jogos(() => {})) {
      const { fatores } = resumirPartida(e)
      expect(fatores).toHaveLength(3)
      expect(new Set(fatores.map((f) => f.fator)).size).toBe(3)
      expect(fatores[0]!.peso).toBeGreaterThanOrEqual(fatores[1]!.peso)
      expect(fatores[1]!.peso).toBeGreaterThanOrEqual(fatores[2]!.peso)
      for (const f of fatores) {
        expect(f.texto).toMatch(/\.$/)
        expect(f.texto).toContain(f.favorece === 'azul' ? 'Time AAA' : 'Time BBB')
      }
    }
  })

  it('o destaque é do time vencedor', () => {
    for (const e of jogos(() => {})) {
      const ids = Object.values(e.config.escalacoes[e.vencedor!].jogadores).map((j) => j.id)
      expect(ids).toContain(resumirPartida(e).destaqueId)
    }
  })

  it('avisa quando o vencedor ganhou contra os fatores', () => {
    const e = jogos(() => {})[0]!
    const zerado = Object.fromEntries(Object.keys(e.registro).map((f) => [f, 0])) as typeof e.registro
    const com = (vencedor: 'azul' | 'vermelho') =>
      resumirPartida({ ...e, vencedor, registro: { ...zerado, elenco: 100, draft: -40, estado: -30 } }).zebra
    expect(com('azul')).toBeNull()
    expect(com('vermelho')).toBe('O jogo pendia para Time AAA, mas Time BBB venceu as disputas que decidiram.')
  })

  it('recusa partida em andamento', () => {
    const e = jogos(() => {})[0]!
    expect(() => resumirPartida({ ...e, vencedor: null })).toThrow()
  })
})
