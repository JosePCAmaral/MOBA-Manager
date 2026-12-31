// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { lerPack } from '../../src/pack/lerPack'
import { App } from '../../src/ui/App'
import { Rosto } from '../../src/ui/comum/Rosto'
import { abrir, botao, memoria, tocar } from './apoio'

const base = lerPack(carregarPack('packs/base')).mundo!
const abrirBase = (prefs = memoria()) =>
  render(<App mundo={base} guarda={memoria()} preferencias={prefs} criarSemente={() => 'x'} />)
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLSelectElement
const mudar = (nome: string, value: string) => fireEvent.change(campo(nome), { target: { value } })

it('escolhe os times por liga e não deixa jogar contra si mesmo', () => {
  abrirBase()
  mudar('Liga do seu time', 'brasil')
  expect(within(campo('Seu time')).getAllByRole('option')).toHaveLength(8)
  mudar('Seu time', 'pan')
  expect(screen.getByRole('heading', { name: /Panteras/ })).toBeTruthy()
  mudar('Liga do rival', 'brasil')
  mudar('Time rival', 'pan')
  expect(botao('Jogar').disabled).toBe(true)
  expect(screen.getByText('Escolha dois times diferentes.')).toBeTruthy()
})

it('lembra os times, os modos e o relógio da última vez', () => {
  const prefs = memoria()
  abrirBase(prefs)
  mudar('Liga do seu time', 'brasil')
  mudar('Seu time', 'pan')
  fireEvent.click(screen.getByRole('radio', { name: 'MD5' }))
  fireEvent.click(screen.getByRole('checkbox', { name: /30 segundos/ }))
  fireEvent.click(screen.getByRole('radio', { name: 'Assistir' }))
  mudar('Estilo do time', 'agressivo')
  tocar('Jogar')
  cleanup()
  abrirBase(prefs)
  expect(campo('Seu time').value).toBe('pan')
  expect((screen.getByRole('radio', { name: 'MD5' }) as HTMLInputElement).checked).toBe(true)
  expect((screen.getByRole('radio', { name: 'Assistir' }) as HTMLInputElement).checked).toBe(true)
  expect((screen.getByRole('checkbox', { name: /30 segundos/ }) as HTMLInputElement).checked).toBe(true)
  expect(campo('Estilo do time').value).toBe('agressivo')
})

it('preferências estragadas ou de times que sumiram não impedem de abrir', () => {
  for (const valor of ['{"x', 'null', '{"meuTime":"sumiu","melhorDe":7,"modoDraft":"?"}']) {
    const prefs = memoria()
    prefs.valor = valor
    abrirBase(prefs)
    expect(botao('Jogar').disabled).toBe(false)
    cleanup()
  }
})

it('continua funcionando quando o aparelho bloqueia o armazenamento', () => {
  const falha = () => { throw new Error('bloqueado') }
  const g = { ler: falha, gravar: falha, apagar: falha }
  abrir(g, g)
  tocar('Jogar')
  expect(screen.getByRole('status').textContent).toContain('não está guardando')
})

it('com série salva, oferece continuar, e começar outra pede confirmação', () => {
  const g = memoria()
  abrir(g)
  tocar('Jogar')
  const salvo = g.valor
  expect(salvo).not.toBeNull()
  cleanup()

  abrir(g)
  expect(screen.getByText(/Time AAA/)).toBeTruthy()
  tocar('Começar outra')
  expect(g.valor).toBe(salvo)
  tocar('Cancelar')
  tocar('Continuar série')
  expect(screen.getByRole('heading', { name: /lado|ordem/i })).toBeTruthy()
  cleanup()

  abrir(g)
  tocar('Começar outra')
  tocar('Apagar e começar outra')
  expect(g.valor).toBeNull()
  expect(botao('Jogar')).toBeTruthy()
})

it('avisa quando a série salva não pôde ser retomada', () => {
  const g = memoria()
  g.valor = '{"versao":999}'
  abrir(g)
  expect(screen.getByRole('status').textContent).toBe('A série salva não pôde ser retomada.')
  expect(botao('Jogar')).toBeTruthy()
})

it('o rosto é o mesmo para o mesmo id e varia entre ids', () => {
  const html = (id: string) => {
    const { container } = render(<Rosto id={id} cor="#1f7ae0" />)
    const texto = container.innerHTML
    cleanup()
    return texto
  }
  expect(html('j1')).toBe(html('j1'))
  expect(new Set(Array.from({ length: 30 }, (_, i) => html(`j${i}`))).size).toBeGreaterThan(20)
})
