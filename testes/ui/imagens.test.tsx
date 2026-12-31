// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { RetratoCampeao } from '../../src/ui/comum/Campeao'
import { Escudo } from '../../src/ui/comum/Escudo'
import { ContextoImagens, SEM_IMAGENS } from '../../src/ui/comum/Imagens'
import { Rosto } from '../../src/ui/comum/Rosto'
import { mundo } from './apoio'

afterEach(cleanup)
const [time, campeao] = [mundo.times[0]!, mundo.campeoes[0]!]

it('usa a imagem do pack em escudos, jogadores e campeões', () => {
  const imagens = { times: { [time.id]: 't.png' }, jogadores: { j1: 'j.png' }, campeoes: { [campeao.id]: 'c.png' } }
  const { container } = render(
    <ContextoImagens value={imagens}><Escudo time={time} /><Rosto id="j1" cor="#000000" /><RetratoCampeao campeao={campeao} forma="hexagono" /></ContextoImagens>,
  )
  expect([...container.querySelectorAll('image')].map((i) => i.getAttribute('href'))).toEqual(['t.png', 'j.png', 'c.png'])
})

it('sem imagem, ou se ela não abrir, aparece o desenho', () => {
  const { container, rerender } = render(<ContextoImagens value={SEM_IMAGENS}><Escudo time={time} /></ContextoImagens>)
  expect(container.querySelector('image')).toBeNull()
  expect(container.textContent).toContain(time.sigla)
  rerender(<ContextoImagens value={{ ...SEM_IMAGENS, times: { [time.id]: 'quebrada.png' } }}><Escudo time={time} /></ContextoImagens>)
  fireEvent.error(container.querySelector('image')!)
  expect(container.querySelector('image')).toBeNull()
  expect(container.textContent).toContain(time.sigla)
})
