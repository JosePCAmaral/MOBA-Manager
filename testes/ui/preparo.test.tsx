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
  render(<App mundo={base} guarda={memoria()} preferencias={prefs} criarSemente={() => 'x'} esperaToque={0} />)
const janela = () => within(screen.getByRole('dialog'))
/** Abre a escolha de time, troca de liga e devolve os botões dos times. */
function times(de: 'Seu time' | 'Rival', liga: string) {
  tocar(new RegExp(`${de}, toque para trocar`))
  fireEvent.click(janela().getByRole('radio', { name: base.ligas.find((l) => l.id === liga)!.nome }))
  return within(janela().getByRole('list', { name: 'Times da liga' })).getAllByRole('button') as HTMLButtonElement[]
}
const marcado = (tipo: 'radio' | 'checkbox', nome: string | RegExp) => (screen.getByRole(tipo, { name: nome }) as HTMLInputElement).checked

it('escolhe os times por liga e não deixa jogar contra si mesmo', () => {
  abrirBase()
  const brasil = times('Seu time', 'brasil')
  expect(brasil).toHaveLength(8)
  fireEvent.click(brasil.find((b) => b.textContent!.includes('Panteras'))!)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('heading', { name: /Panteras/ })).toBeTruthy()
  const panteras = times('Rival', 'brasil').find((b) => b.textContent!.includes('Panteras'))!
  expect(panteras.disabled).toBe(true)
  expect(panteras.textContent).toContain('É o seu time')
  tocar('Fechar')
  expect(botao('Jogar').disabled).toBe(false)
})

it('lembra os times, os modos e o relógio da última vez', () => {
  const prefs = memoria()
  abrirBase(prefs)
  fireEvent.click(times('Seu time', 'brasil').find((b) => b.textContent!.includes('Panteras'))!)
  tocar('Mudar como jogar')
  fireEvent.click(screen.getByRole('checkbox', { name: /30 segundos/ }))
  fireEvent.click(screen.getByRole('radio', { name: 'Assistir' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Agressivo' }))
  tocar('Pronto')
  tocar('Jogar')
  cleanup()
  abrirBase(prefs)
  expect(screen.getByRole('heading', { name: /Panteras/ })).toBeTruthy()
  tocar('Mudar como jogar')
  expect(marcado('radio', 'Assistir')).toBe(true)
  expect(marcado('radio', 'Agressivo')).toBe(true)
  expect(marcado('checkbox', /30 segundos/)).toBe(true)
})

it('o formato da série e do draft são os da liga do meu time, sem opção de mudar', () => {
  const m = { ...base, regrasDasLigas: { brasil: { melhorDe: 5 as const, fearless: false } } }
  render(<App mundo={m} guarda={memoria()} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0} />)
  const regras = () => screen.getByLabelText('Regras da partida').textContent
  expect(regras()).toBe('Liga CoreanaMD3, Fearless')
  fireEvent.click(times('Seu time', 'brasil')[0]!)
  expect(regras()).toBe('Liga BrasileiraMD5')
  tocar('Mudar como jogar')
  expect(screen.queryByRole('radio', { name: /MD/ })).toBeNull()
})

it('preferências estragadas ou de times que sumiram não impedem de abrir', () => {
  for (const valor of ['{"x', 'null', '{"meuTime":"sumiu","modoDraft":"?"}']) {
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
  expect(screen.getByRole('heading', { name: /Time AAA.*0 a 0/ })).toBeTruthy()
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
