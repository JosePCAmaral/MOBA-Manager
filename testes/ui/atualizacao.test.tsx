// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { salvar } from '../../src/dia/save'
import { App } from '../../src/ui/App'
import { Atualizacao } from '../../src/ui/comum/Atualizacao'
import { naPartida } from '../dia/apoio'
import { memoria, mundo, tocar } from './apoio'

function abrir(nova: boolean, guarda = memoria()) {
  const atualizar = vi.fn()
  render(<App mundo={mundo} guarda={guarda} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0} faixa={<Atualizacao nova={nova} atualizar={atualizar} />} />)
  return { atualizar, guarda }
}
const AVISO = 'Há uma versão nova do jogo.'

it('sem versão nova, não mostra nada', () => {
  abrir(false)
  expect(screen.queryByText(AVISO)).toBeNull()
})

it('avisa da versão nova e só atualiza com o toque', () => {
  const { atualizar } = abrir(true)
  expect(screen.getByText(AVISO)).toBeTruthy()
  expect(atualizar).not.toHaveBeenCalled()
  const b = screen.getByRole('button', { name: 'Atualizar' })
  fireEvent.click(b)
  fireEvent.click(b)
  expect(atualizar).toHaveBeenCalledTimes(1)
})

it('Depois esconde o aviso, e a série continua', () => {
  const g = memoria()
  salvar(g, naPartida())
  const antes = g.valor
  const { atualizar } = abrir(true, g)
  tocar('Depois')
  expect(screen.queryByText(AVISO)).toBeNull()
  tocar('Continuar série')
  expect(screen.getByRole('timer')).toBeTruthy()
  expect(g.valor).toBe(antes)
  expect(atualizar).not.toHaveBeenCalled()
})

it('durante a série, o aviso não cobre o jogo', () => {
  const g = memoria()
  salvar(g, naPartida())
  abrir(true, g)
  tocar('Continuar série')
  expect(screen.queryByText(AVISO)).toBeNull()
})
