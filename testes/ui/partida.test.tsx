// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { agir, type Dia } from '../../src/dia/dia'
import { salvar } from '../../src/dia/save'
import { naPartida, novo } from '../dia/apoio'
import { abrir, esconder, memoria, passar, tocar } from './apoio'

const MINUTO = 5500
function abrirPartida(d: Dia, g = memoria()) {
  salvar(g, d)
  abrir(g)
  tocar('Continuar série')
  return g
}
const assistida = (extra = {}) => naPartida({ modoPartida: 'assistida', ...extra })
const acoes = (g: { valor: string | null }) => JSON.parse(g.valor!).acoes as { tipo: string; estilo?: string }[]
/** O relógio do jogo, em segundos. */
const relogio = () => {
  const [m, s] = screen.getByRole('timer').textContent!.split(':').map(Number)
  return m! * 60 + s!
}
const marcar = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }))

beforeEach(() => { vi.useFakeTimers() })

describe('partida assistida', () => {
  it('em 1x, um minuto de jogo leva 5,5 s; em 4x, um quarto disso', () => {
    abrirPartida(assistida())
    expect(relogio()).toBe(0)
    passar(4 * MINUTO)
    expect(Math.abs(relogio() - 240)).toBeLessThanOrEqual(4)
    marcar('4x')
    const antes = relogio()
    passar(MINUTO)
    // O teste anda de 100 em 100 ms, e cada decisão pode custar um passo: 4 s de jogo em 4x.
    expect(Math.abs(relogio() - antes - 240)).toBeLessThanOrEqual(12)
  })

  it('pausar ou esconder a tela para o tempo, e voltar não dá salto', () => {
    const g = abrirPartida(assistida())
    passar(3000)
    tocar('Pausar')
    let antes = relogio()
    const decisoes = acoes(g).length
    passar(60_000)
    expect(relogio()).toBe(antes)
    tocar('Continuar')
    passar(200)
    expect(relogio() - antes).toBeLessThanOrEqual(4)
    esconder(true)
    antes = relogio()
    passar(60_000)
    expect(relogio()).toBe(antes)
    expect(acoes(g)).toHaveLength(decisoes)
    esconder(false)
    passar(200)
    expect(relogio() - antes).toBeLessThanOrEqual(4)
  })

  it('mudar o estilo vale a partir da próxima decisão', () => {
    const g = abrirPartida(assistida({ estilo: 'medio' }))
    passar(2 * MINUTO)
    const antes = acoes(g)
    expect(antes.at(-1)).toEqual({ tipo: 'decidirPeloEstilo', estilo: 'medio' })
    marcar('Agressivo')
    expect(acoes(g)).toEqual(antes)
    marcar('4x')
    passar(3 * MINUTO)
    expect(acoes(g).at(-1)).toEqual({ tipo: 'decidirPeloEstilo', estilo: 'agressivo' })
  })

  it('mostra o que cada time escolheu na decisão', () => {
    abrirPartida(assistida())
    expect(screen.queryByLabelText('Escolhas dos times')).toBeNull()
    passar(1.7 * MINUTO)
    expect(within(screen.getByLabelText('Escolhas dos times')).getAllByRole('listitem')).toHaveLength(2)
    passar(MINUTO)
    expect(screen.queryByLabelText('Escolhas dos times')).toBeNull()
  })

  it('Ir para o resultado dá o mesmo final que assistir até o fim', () => {
    const fim = () => document.querySelector('[data-resultado]')!.textContent
    abrirPartida(assistida())
    passar(3 * MINUTO)
    tocar('Ir para o resultado')
    const direto = fim()
    cleanup()

    abrirPartida(assistida())
    marcar('4x')
    passar(60 * MINUTO / 4)
    expect(document.querySelector('[data-resultado]')).toBeNull()
    tocar('Ver resultado')
    expect(fim()).toBe(direto)
  })

  it('o mapa tem descrição em texto e a narração é anunciada', () => {
    abrirPartida(assistida())
    marcar('4x')
    passar(3 * MINUTO)
    expect(screen.getByRole('img', { name: /^Mapa aos \d+ minutos. Torres de pé: azul \d, vermelho \d/ })).toBeTruthy()
    expect(within(screen.getByRole('log', { name: 'Narração' })).getAllByRole('listitem').length).toBeGreaterThan(1)
  })

  it('retomar no meio da partida continua do último trecho, sem repetir desde o começo', () => {
    let d = assistida()
    for (let i = 0; i < 4; i++) d = agir(d, { tipo: 'decidirPeloEstilo', estilo: 'medio' })
    abrirPartida(d)
    expect(relogio()).toBe((d.partida!.ultimaDecisao + 0.5) * 60)
  })
})

describe('partida jogada', () => {
  it('para na decisão até eu escolher, e toque duplo conta uma vez', () => {
    const g = abrirPartida(naPartida())
    const antes = acoes(g).length
    tocar('Pular até a decisão')
    expect(relogio()).toBe(90)
    passar(60_000)
    expect(relogio()).toBe(90)
    expect(acoes(g)).toHaveLength(antes)
    const opcoes = within(screen.getByRole('group', { name: 'Decisão' })).getAllByRole('button')
    expect(opcoes.length).toBeGreaterThanOrEqual(2)
    act(() => { opcoes[0]!.click(); opcoes[0]!.click() })
    expect(acoes(g)).toHaveLength(antes + 1)
    expect(screen.queryByRole('group', { name: 'Decisão' })).toBeNull()
    passar(1000)
    expect(relogio()).toBeGreaterThan(90)
  })

  it('na decisão, mostra o momento, a fala de um jogador e o risco escrito', () => {
    abrirPartida(naPartida())
    tocar('Pular até a decisão')
    const painel = within(screen.getByRole('group', { name: 'Decisão' }))
    expect(painel.getByRole('heading').textContent).toMatch(/plano|base|começar/)
    for (const b of painel.getAllByRole('button')) expect(b.textContent).toMatch(/Risco (alto|médio|baixo)/)
    expect(screen.getByRole('figure', { name: /^Fala de / })).toBeTruthy()
    expect(screen.queryByLabelText('Escolhas dos times')).toBeNull()
  })

  it('depois da escolha, mostra as duas jogadas e o ganho por tempo de leitura, mesmo em 4x', () => {
    abrirPartida(naPartida())
    tocar('Pular até a decisão')
    fireEvent.click(within(screen.getByRole('group', { name: 'Decisão' })).getAllByRole('button')[0]!)
    expect(screen.queryByRole('figure')).toBeNull()
    passar(3000)
    const linhas = within(screen.getByLabelText('Escolhas dos times')).getAllByRole('listitem')
    expect(linhas).toHaveLength(2)
    for (const l of linhas) expect(l.textContent).toMatch(/\+ .+|Não ganhou nada/)
    passar(1500)
    expect(screen.queryByLabelText('Escolhas dos times')).toBeNull()
  })

  it('uma partida jogada inteira chega ao resultado', () => {
    abrirPartida(naPartida())
    for (let i = 0; i < 40 && !screen.queryByRole('button', { name: 'Ver resultado' }); i++) {
      const pular = screen.queryByRole('button', { name: /^Pular até/ })
      if (pular) fireEvent.click(pular)
      const grupo = screen.queryByRole('group', { name: 'Decisão' })
      if (grupo) fireEvent.click(within(grupo).getAllByRole('button')[0]!)
      passar(100)
    }
    tocar('Ver resultado')
    expect(document.querySelector('[data-resultado]')).not.toBeNull()
  })

  it('a escolha não aparece antes da decisão ser mostrada', () => {
    abrirPartida(naPartida())
    expect(screen.queryByRole('group', { name: 'Decisão' })).toBeNull()
  })
})

it('no modo direto, vai do draft ao resultado sem passar pelo mapa', () => {
  const d = novo({ modoDraft: 'simulado', modoPartida: 'direta' })
  abrirPartida(d)
  fireEvent.click(screen.getAllByRole('button').find((b) => /^Lado|^\d?Escolher/.test(b.textContent!))!)
  expect(document.querySelector('[data-resultado]')).not.toBeNull()
})
