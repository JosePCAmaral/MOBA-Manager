import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import type { Guarda } from '../../src/dia/save'
import { Amistoso as TelasDoAmistoso, type AmistosoProps } from '../../src/ui/Amistoso'
import { ToqueSeguro } from '../../src/ui/comum/ToqueSeguro'
import { criarMundoTeste } from '../fabricas'

// Com todos os arquivos rodando juntos, guardar e reabrir pode passar de 1 s, que é a espera padrão.
configure({ asyncUtilTimeout: 8000 })

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

export const mundo = criarMundoTeste()
export function memoria(): Guarda & { valor: string | null } {
  return { valor: null, ler() { return this.valor }, gravar(t) { this.valor = t }, apagar() { this.valor = null } }
}
/** O amistoso sozinho, com a proteção de toque que o jogo põe em volta. */
export function Amistoso({ esperaToque, ...p }: Omit<AmistosoProps, 'voltar'> & { voltar?: () => void; esperaToque?: number }) {
  return <ToqueSeguro espera={esperaToque}><TelasDoAmistoso voltar={() => {}} {...p} /></ToqueSeguro>
}
export function abrir(guarda: Guarda = memoria(), preferencias: Guarda = memoria(), semente = 'tela', m = mundo) {
  return render(<Amistoso mundo={m} guarda={guarda} preferencias={preferencias} criarSemente={() => semente} esperaToque={0} />)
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
