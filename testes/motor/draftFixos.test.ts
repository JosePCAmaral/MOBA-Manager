import { expect, it } from 'vitest'
import { iniciarDraft } from '../../src/motor/draft'
import { completarDraft } from '../../src/motor/draftIA'
import { criarRng, sortear } from '../../src/motor/rng'
import { criarEscalacao, criarMundoTeste } from '../fabricas'
import fixos from './draftFixos.json'

/** Drafts gravados antes de a avaliação ficar mais rápida: velocidade não pode mudar escolha. */
it('os 40 drafts gravados continuam iguais', () => {
  const mundo = criarMundoTeste()
  const r = criarRng('maestrias-fixas')
  const escalacoes = { azul: criarEscalacao(75, 't1'), vermelho: criarEscalacao(75, 't2') }
  for (const e of Object.values(escalacoes)) {
    for (const j of Object.values(e.jogadores)) for (const c of mundo.campeoes) j.maestrias[c.id] = Math.floor(sortear(r) * 101)
  }
  const drafts = Array.from({ length: 40 }, (_, i) => {
    const patch = Object.fromEntries(mundo.campeoes.map((c, k) => [c.id, (((k * i) % 11) - 5) / 100]))
    const usados = mundo.campeoes.slice(i, i + (i % 5) * 10).map((c) => c.id)
    const { bans, picks } = completarDraft(iniciarDraft(i % 2 ? 'azul' : 'vermelho', usados), { mundo, escalacoes, patch }, criarRng(`fixo${i}`))
    return [bans.azul, bans.vermelho, picks.azul, picks.vermelho].map((l) => l.join(' ')).join(' | ')
  })
  expect(drafts).toEqual(fixos)
})
