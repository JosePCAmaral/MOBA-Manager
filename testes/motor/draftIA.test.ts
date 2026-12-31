import { describe, expect, it } from 'vitest'
import { distribuirPosicoes, iniciarDraft, type ContextoDraft } from '../../src/motor/draft'
import { completarDraft } from '../../src/motor/draftIA'
import { criarRng } from '../../src/motor/rng'
import { POSICOES, type Lado } from '../../src/tipos'
import { criarEscalacao, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const porId = new Map(mundo.campeoes.map((c) => [c.id, c]))

function contexto(qualidade = 50): ContextoDraft {
  const r = criarRng('maestrias')
  const escalacoes = { azul: criarEscalacao(75, 't1'), vermelho: criarEscalacao(75, 't2') }
  for (const e of Object.values(escalacoes)) {
    e.tecnico = e.analista = qualidade
    for (const j of Object.values(e.jogadores)) {
      mundo.campeoes.forEach((c) => (j.maestrias[c.id] = ((criarRng(`${j.id}${c.id}`).estado + r.estado) % 101)))
    }
  }
  return { mundo, escalacoes, patch: {} }
}

const natural = (id: string, p: string) => porId.get(id)!.posicao === p || porId.get(id)!.posicao2 === p

function conferir(ctx: ContextoDraft, bloqueados: string[], semente: string) {
  const e = completarDraft(iniciarDraft('azul', bloqueados), ctx, criarRng(semente))
  const usados = [...e.picks.azul, ...e.picks.vermelho, ...e.bans.azul, ...e.bans.vermelho]
  expect(new Set(usados).size).toBe(20)
  for (const id of usados) expect(bloqueados).not.toContain(id)
  for (const lado of ['azul', 'vermelho'] as Lado[]) {
    const d = distribuirPosicoes(e.picks[lado], ctx.escalacoes[lado], mundo.campeoes)
    for (const p of POSICOES) expect(natural(d[p], p), `${d[p]} no ${p}`).toBe(true)
  }
  return e
}

describe('IA do draft', () => {
  it('nunca deixa um time sem alguém para uma posição', () => {
    const ctx = contexto(1)
    for (let i = 0; i < 500; i++) conferir(ctx, [], `d${i}`)
  }, 30_000)

  it('mesma semente, mesmo draft', () => {
    const ctx = contexto()
    expect(conferir(ctx, [], 'x')).toEqual(conferir(ctx, [], 'x'))
  })

  it('quinto jogo com 40 bloqueados e pool vazia termina com 10 escolhas válidas', () => {
    const ctx = contexto()
    for (const e of Object.values(ctx.escalacoes)) for (const j of Object.values(e.jogadores)) j.maestrias = {}
    const bloqueados = POSICOES.flatMap((p) => mundo.campeoes.filter((c) => c.posicao === p).slice(0, 8).map((c) => c.id))
    expect(bloqueados).toHaveLength(40)
    conferir(ctx, bloqueados, 'md5')
  })

  it('termina mesmo quando não há mais campeões para uma posição', () => {
    const topos = mundo.campeoes.filter((c) => c.posicao === 'topo' || c.posicao2 === 'topo').map((c) => c.id)
    const e = completarDraft(iniciarDraft('azul', topos), contexto(), criarRng('z'))
    expect(e.picks.azul.length + e.picks.vermelho.length).toBe(10)
  })

  it('técnico 99 escolhe maestria média maior que técnico 1', () => {
    const media = (q: number) => {
      const ctx = contexto(q)
      let soma = 0
      for (let i = 0; i < 100; i++) {
        const e = completarDraft(iniciarDraft('azul', []), ctx, criarRng(`q${i}`))
        const d = distribuirPosicoes(e.picks.azul, ctx.escalacoes.azul, mundo.campeoes)
        for (const p of POSICOES) soma += ctx.escalacoes.azul.jogadores[p].maestrias[d[p]] ?? 0
      }
      return soma / 500
    }
    expect(media(99)).toBeGreaterThan(media(1) + 5)
  }, 30_000)
})
