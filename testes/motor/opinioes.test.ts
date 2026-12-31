import { describe, expect, it } from 'vitest'
import { aplicarAcao, distribuirParcial, iniciarDraft, opcoesValidas, proximaAcao, type ContextoDraft, type EstadoDraft } from '../../src/motor/draft'
import { completarDraft, escolherIA, pontuarOpcoes } from '../../src/motor/draftIA'
import { indexar, obterCampeao } from '../../src/motor/indice'
import { gerarOpinioes } from '../../src/motor/opinioes'
import { criarRng } from '../../src/motor/rng'
import { POSICOES } from '../../src/tipos'
import { atributosIguais, criarEscalacao, criarMundoTeste } from '../fabricas'
import fixos from './resultadosFixos.json'

const mundo = criarMundoTeste()
const indice = indexar(mundo)
const contexto = (): ContextoDraft => ({
  mundo, patch: {},
  escalacoes: { azul: criarEscalacao(75, 't1', mundo.campeoes), vermelho: criarEscalacao(75, 't2', mundo.campeoes) },
})
/** Estados de drafts diferentes, em todos os passos. */
function estados(ctx: ContextoDraft, quantos: number): EstadoDraft[] {
  return Array.from({ length: quantos }, (_, i) => {
    const lista: EstadoDraft[] = []
    let e = iniciarDraft('azul', [])
    const r = criarRng(`op${i}`)
    while (proximaAcao(e, mundo.regras)) {
      lista.push(e)
      e = aplicarAcao(e, escolherIA(e, ctx, r), ctx)
    }
    return lista
  }).flat()
}

describe('opiniões no draft', () => {
  it('a IA continua fazendo as mesmas escolhas', () => {
    const ctx = contexto()
    const drafts = fixos.drafts.map((_, i) => {
      const d = completarDraft(iniciarDraft(i % 2 ? 'azul' : 'vermelho', []), ctx, criarRng(`fixo${i}`))
      return { picks: d.picks, bans: d.bans }
    })
    expect(drafts).toEqual(fixos.drafts)
  })

  it('no máximo duas opiniões, de autores diferentes, sobre campeões válidos; nos bans, só o analista', () => {
    const ctx = contexto()
    let falas = 0
    estados(ctx, 5).forEach((e, i) => {
      const o = gerarOpinioes(e, ctx, `x${i}`)
      falas += o.length
      expect(o.length).toBeLessThanOrEqual(2)
      expect(new Set(o.map((x) => x.autor.tipo)).size).toBe(o.length)
      const validos = opcoesValidas(e, ctx)
      for (const x of o) {
        expect(validos).toContain(x.campeaoId)
        expect(x.texto).toContain(obterCampeao(indice, x.campeaoId).nome)
      }
      if (proximaAcao(e, mundo.regras)!.tipo === 'ban') expect(o.every((x) => x.autor.tipo === 'analista')).toBe(true)
    })
    expect(falas).toBeGreaterThan(100)
  })

  it('o jogador só pede campeão que treinou, para uma posição ainda aberta', () => {
    const ctx = contexto()
    for (const l of ['azul', 'vermelho'] as const) {
      for (const j of Object.values(ctx.escalacoes[l].jogadores)) {
        mundo.campeoes.forEach((c, i) => { j.maestrias[c.id] = i % 4 === 0 ? 80 : 20 })
      }
    }
    let pedidos = 0
    estados(ctx, 6).forEach((e, i) => {
      const lado = proximaAcao(e, mundo.regras)!.lado
      const ocupadas = distribuirParcial(e.picks[lado].map((id) => obterCampeao(indice, id)), ctx.escalacoes[lado])
      for (const o of gerarOpinioes(e, ctx, `x${i}`)) {
        if (o.autor.tipo !== 'jogador') continue
        pedidos++
        const id = o.autor.jogadorId
        const j = Object.values(ctx.escalacoes[lado].jogadores).find((x) => x.id === id)!
        const c = obterCampeao(indice, o.campeaoId)
        expect(ocupadas[j.posicao]).toBeUndefined()
        expect([c.posicao, c.posicao2]).toContain(j.posicao)
        expect(j.maestrias[c.id]).toBeGreaterThanOrEqual(40)
      }
    })
    expect(pedidos).toBeGreaterThan(20)
  })

  it.each([[99, 0.85, 0.95], [1, 0.25, 0.35]])('nota %i aconselha bem na proporção esperada', (nota, min, max) => {
    const ctx = contexto()
    for (const j of Object.values(ctx.escalacoes.azul.jogadores)) j.atributos = { ...atributosIguais(75), macro: nota }
    ctx.escalacoes.azul.analista = nota
    let e = iniciarDraft('azul', [])
    while (proximaAcao(e, mundo.regras)!.tipo === 'ban') e = aplicarAcao(e, escolherIA(e, ctx, criarRng(`b${e.passo}`)), ctx)
    const ranking = pontuarOpcoes(e, ctx).map((x) => x.id)
    const conta = { jogador: [0, 0], analista: [0, 0] }
    for (let i = 0; i < 1000; i++) {
      for (const o of gerarOpinioes(e, ctx, `n${i}`)) {
        const autor = o.autor
        const posicao = autor.tipo === 'jogador' ? POSICOES.find((p) => ctx.escalacoes.azul.jogadores[p].id === autor.jogadorId)! : null
        const lista = posicao
          ? ranking.filter((id) => { const c = obterCampeao(indice, id); return c.posicao === posicao || c.posicao2 === posicao })
          : ranking
        conta[autor.tipo][1]!++
        if (lista.slice(0, 3).includes(o.campeaoId)) conta[autor.tipo][0]!++
      }
    }
    for (const [bons, total] of Object.values(conta)) {
      expect(total).toBeGreaterThan(900)
      expect(bons! / total!).toBeGreaterThan(min)
      expect(bons! / total!).toBeLessThan(max)
    }
  })

  it('o motivo do analista é verdadeiro', () => {
    const ctx = contexto()
    let danos = 0
    estados(ctx, 25).forEach((e, i) => {
      const { lado, tipo } = proximaAcao(e, mundo.regras)!
      if (tipo === 'ban') return
      const meus = e.picks[lado].map((id) => obterCampeao(indice, id))
      for (const o of gerarOpinioes(e, ctx, `x${i}`)) {
        const c = obterCampeao(indice, o.campeaoId)
        const dano = /Falta dano (mágico|físico)/.exec(o.texto)?.[1]
        if (dano) {
          danos++
          const tipoDano = dano === 'mágico' ? 'magico' : 'fisico'
          expect(c.dano).toBe(tipoDano)
          expect(meus.some((m) => m.dano === tipoDano || m.dano === 'misto')).toBe(false)
        }
        if (o.texto.includes('linha de frente')) expect(Math.max(...meus.map((m) => m.funcoes.resistencia))).toBeLessThan(6)
      }
    })
    expect(danos).toBeGreaterThan(0)
  })

  it('mesma semente, mesmas opiniões', () => {
    const ctx = contexto()
    const e = estados(ctx, 1)[8]!
    expect(gerarOpinioes(e, ctx, 'a')).toEqual(gerarOpinioes(e, ctx, 'a'))
  })
})
