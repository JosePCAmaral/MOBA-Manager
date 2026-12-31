import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import type { Guarda } from '../../src/dia/save'
import { App } from '../../src/ui/App'
import { criarMundoTeste } from '../fabricas'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

export const mundo = criarMundoTeste()
export function memoria(): Guarda & { valor: string | null } {
  return { valor: null, ler() { return this.valor }, gravar(t) { this.valor = t }, apagar() { this.valor = null } }
}
export function abrir(guarda: Guarda = memoria(), preferencias: Guarda = memoria(), semente = 'tela', m = mundo) {
  return render(<App mundo={m} guarda={guarda} preferencias={preferencias} criarSemente={() => semente} esperaToque={0} />)
}
export const botao = (nome: string | RegExp) => screen.getByRole('button', { name: nome }) as HTMLButtonElement
export const tocar = (nome: string | RegExp) => fireEvent.click(botao(nome))
/** Avança o relógio aos poucos, para a tela redesenhar e marcar o próximo passo no caminho. */
export function passar(ms: number) {
  for (let t = 0; t < ms; t += 100) act(() => { vi.advanceTimersByTime(100) })
}
export function esconder(sim: boolean) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (sim ? 'hidden' : 'visible') })
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
}
