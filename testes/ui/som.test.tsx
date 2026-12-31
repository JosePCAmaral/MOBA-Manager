// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ToqueSeguro, useTelaNova } from '../../src/ui/comum/ToqueSeguro'
import { BotaoSom, ComSom } from '../../src/ui/som/ComSom'
import { compasso, TEMPOS } from '../../src/ui/som/musica'
import { criarSom, type Som } from '../../src/ui/som/tocador'
import { memoria } from './apoio'

afterEach(cleanup)
const falso = () => ({ ajustes: () => ({ musica: 'baixa', efeitos: true }), mudar: vi.fn(), efeito: vi.fn(), acordar: vi.fn(), visivel: vi.fn() }) satisfies Som

it('cada tipo de botão tem o seu som, e o que não é botão fica mudo', () => {
  const som = falso()
  render(<ComSom som={som}><button>Um</button><button className="principal">Dois</button><button className="voltar">Três</button><button disabled>Quatro</button><label><input type="radio" />Cinco</label><p>Seis</p></ComSom>)
  for (const t of ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis']) fireEvent.click(screen.getByText(t))
  expect(som.efeito.mock.calls.flat()).toEqual(['toque', 'principal', 'voltar', 'escolha'])
})

it('o toque que a tela ignora também não faz som', () => {
  const som = falso()
  const Tela = () => { useTelaNova(''); return <button>Um</button> }
  const { unmount } = render(<ComSom som={som}><ToqueSeguro espera={0}><Tela /></ToqueSeguro></ComSom>)
  fireEvent.click(screen.getByText('Um'))
  unmount()
  render(<ComSom som={som}><ToqueSeguro espera={1e6}><Tela /></ToqueSeguro></ComSom>)
  fireEvent.click(screen.getByText('Um'))
  expect(som.efeito).toHaveBeenCalledTimes(1)
})

it('os ajustes valem na hora e na próxima abertura', () => {
  const guarda = memoria()
  render(<ComSom som={criarSom(guarda)}><BotaoSom /></ComSom>)
  fireEvent.click(screen.getByRole('button', { name: 'Som' }))
  expect((screen.getByRole('radio', { name: 'Baixa' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Desligada' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Desligados' }))
  expect((screen.getByRole('radio', { name: 'Desligada' }) as HTMLInputElement).checked).toBe(true)
  expect(criarSom(guarda).ajustes()).toEqual({ musica: 'desligada', efeitos: false })
})

it('sem suporte a som ou com ajustes estragados, o jogo segue', () => {
  const guarda = memoria()
  guarda.valor = '{"musica":"altíssima"'
  const som = criarSom(guarda, () => { throw new Error('sem som') })
  expect(som.ajustes()).toEqual({ musica: 'baixa', efeitos: true })
  expect(() => { som.acordar(); som.efeito('toque'); som.visivel(false); som.visivel(true) }).not.toThrow()
})

it('a trilha se repete a cada 32 compassos, e toda nota começa dentro do compasso', () => {
  for (let n = 0; n < 32; n++) {
    const notas = compasso(n)
    expect(notas).toEqual(compasso(n + 32))
    expect(notas.every((x) => x.quando >= 0 && x.quando < TEMPOS && x.dura > 0 && x.hz > 30)).toBe(true)
  }
})
