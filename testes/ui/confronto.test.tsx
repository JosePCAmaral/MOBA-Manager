// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { lerPack } from '../../src/pack/lerPack'
import { Confronto } from '../../src/ui/Confronto'
import { simularJogo, simularMuitos, type Motor } from '../../src/ui/confrontar'

const mundo = lerPack(carregarPack('packs/base')).mundo!
/** O mesmo motor da tela, sem o Web Worker. */
const motor: Motor = {
  simular: async (p) => simularJogo(mundo, p),
  simularMuitos: async (p, _n, progresso) => simularMuitos(mundo, p, 20, progresso),
}
const abrir = () => render(<Confronto mundo={mundo} motor={motor} />)
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLSelectElement
const escolher = (nome: string, valor: string) => fireEvent.change(campo(nome), { target: { value: valor } })

afterEach(cleanup)

it('mostra as 12 ligas e os times da liga escolhida', () => {
  abrir()
  expect(within(campo('Liga do lado azul')).getAllByRole('option')).toHaveLength(12)
  escolher('Liga do lado azul', 'china')
  const times = within(campo('Time do lado azul')).getAllByRole('option').map((o) => o.textContent)
  expect(times).toHaveLength(14)
  expect(times).toContain('TV Azul')
})

it('simular mostra o vencedor, 10 jogadores e 3 fatores', async () => {
  abrir()
  fireEvent.click(screen.getByRole('button', { name: 'Simular jogo' }))
  expect(await screen.findByRole('heading', { name: /venceu/ })).toBeTruthy()
  for (const t of screen.getAllByRole('table', { name: /^Jogadores de / })) expect(within(t).getAllByRole('row')).toHaveLength(6)
  expect(screen.getAllByRole('table')).toHaveLength(2)
  expect(within(screen.getByRole('list', { name: 'O que mais pesou' })).getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByRole('img', { name: /Vantagem de ouro/ })).toBeTruthy()
})

it('mesma semente repete o resultado', async () => {
  const jogar = async () => {
    const { container } = abrir()
    fireEvent.change(screen.getByLabelText('Semente'), { target: { value: 'fixa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simular jogo' }))
    await screen.findByRole('heading', { name: /venceu/ })
    const texto = container.querySelector('[data-resultado]')!.textContent
    cleanup()
    return texto
  }
  expect(await jogar()).toBe(await jogar())
})

it('não permite o mesmo time dos dois lados', () => {
  abrir()
  escolher('Liga do lado vermelho', campo('Liga do lado azul').value)
  escolher('Time do lado vermelho', campo('Time do lado azul').value)
  expect((screen.getByRole('button', { name: 'Simular jogo' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText('Escolha dois times diferentes.')).toBeTruthy()
})

it('simular 1.000 jogos mostra a porcentagem de vitórias', async () => {
  abrir()
  fireEvent.click(screen.getByRole('button', { name: 'Simular 1.000 jogos' }))
  await waitFor(() => expect(screen.getByText(/venceu \d+% dos jogos/)).toBeTruthy())
})

it('mostra o erro se a simulação falhar', async () => {
  const quebrado: Motor = { ...motor, simular: async () => { throw new Error('falhou') } }
  render(<Confronto mundo={mundo} motor={quebrado} />)
  fireEvent.click(screen.getByRole('button', { name: 'Simular jogo' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
})
