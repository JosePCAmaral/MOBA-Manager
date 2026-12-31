// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Dia } from '../../src/dia/dia'
import { salvar } from '../../src/dia/save'
import { App } from '../../src/ui/App'
import { jogarAte, naPartida, novo } from '../dia/apoio'
import { botao, memoria, mundo, passar, tocar } from './apoio'

/** Abre com a proteção ligada, como no celular. O segundo toque de um toque duplo chega uns 150 ms depois. */
function abrirNaSerie(d: Dia) {
  const g = memoria()
  salvar(g, d)
  render(<App mundo={mundo} guarda={g} preferencias={memoria()} criarSemente={() => 'x'} />)
  passar(500)
  tocar('Continuar série')
  passar(500)
  return () => JSON.parse(g.valor!).acoes.length as number
}
const decisao = () => screen.queryByRole('group', { name: 'Decisão' })
const opcoes = () => within(decisao()!).getAllByRole('button')

beforeEach(() => { vi.useFakeTimers() })

describe('o segundo toque não acerta o botão que acabou de aparecer', () => {
  it('Pular até a decisão: a decisão espera um toque novo', () => {
    const acoes = abrirNaSerie(naPartida())
    const antes = acoes()
    tocar('Pular até a decisão')
    passar(200)
    fireEvent.click(opcoes().at(-1)!)
    expect(acoes()).toBe(antes)
    passar(400)
    fireEvent.click(opcoes().at(-1)!)
    expect(acoes()).toBe(antes + 1)
  })

  it('escolher uma jogada: os controles que voltam não são acionados', () => {
    const acoes = abrirNaSerie(naPartida())
    tocar('Pular até a decisão')
    passar(500)
    fireEvent.click(opcoes()[0]!)
    const antes = acoes()
    passar(200)
    tocar(/^Pular até/)
    tocar('Ir para o resultado')
    expect(decisao()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Simular o resto?' })).toBeNull()
    expect(acoes()).toBe(antes)
  })

  it('escolher um campeão e tocar de novo não arma a simulação do draft', () => {
    abrirNaSerie(jogarAte(novo(), (d) => d.fase === 'draft' && d.draft!.passo > 2))
    tocar('Simular o resto')
    passar(200)
    tocar('Confirmar simulação')
    expect(botao('Confirmar simulação')).toBeTruthy()
    passar(400)
    tocar('Confirmar simulação')
    expect(screen.queryByRole('button', { name: 'Confirmar simulação' })).toBeNull()
  })

  it('Ver resultado: Próximo jogo espera um toque novo', () => {
    const acoes = abrirNaSerie(naPartida())
    tocar('Ir para o resultado')
    passar(500)
    tocar('Simular o resto?')
    const antes = acoes()
    passar(200)
    tocar('Próximo jogo')
    expect(acoes()).toBe(antes)
    passar(400)
    tocar('Próximo jogo')
    expect(acoes()).toBe(antes + 1)
  })
})

it('na partida jogada, ir para o resultado pede confirmação enquanto há decisões', () => {
  const acoes = abrirNaSerie(naPartida())
  const antes = acoes()
  tocar('Ir para o resultado')
  passar(500)
  expect(acoes()).toBe(antes)
  expect(document.querySelector('[data-resultado]')).toBeNull()
  tocar('Simular o resto?')
  expect(acoes()).toBe(antes + 1)
  expect(document.querySelector('[data-resultado]')).toBeTruthy()
})

it('com o celular em pé, a partida e o relógio esperam', () => {
  let emPe = false
  const ouvintes = new Set<() => void>()
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() { return q.includes('portrait') && emPe },
    addEventListener: (_: string, f: () => void) => ouvintes.add(f),
    removeEventListener: (_: string, f: () => void) => ouvintes.delete(f),
  }))
  const virar = (sim: boolean) => { emPe = sim; act(() => ouvintes.forEach((f) => f())) }
  try {
    abrirNaSerie(naPartida({ modoPartida: 'assistida' }))
    const relogio = () => screen.getByRole('timer').textContent
    virar(true)
    const antes = relogio()
    passar(10_000)
    expect(relogio()).toBe(antes)
    virar(false)
    passar(1000)
    expect(relogio()).not.toBe(antes)
  } finally {
    vi.unstubAllGlobals()
  }
})
