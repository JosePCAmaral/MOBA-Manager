import { createContext, useContext, type ReactNode } from 'react'
import type { Time } from '../../tipos'

/** Quem abre a ficha de um time. Nulo fora da carreira, onde os times não são tocáveis. */
export const ContextoTime = createContext<((timeId: string) => void) | null>(null)

/** O escudo ou o nome de um time, que ao toque abre a ficha dele. Não usar dentro de outro botão. */
export function LinkTime({ time, children }: { time: Time; children: ReactNode }) {
  const abrir = useContext(ContextoTime)
  if (!abrir) return children
  return <button type="button" className="do-time" aria-label={`Ver ${time.nome}`} onClick={() => abrir(time.id)}>{children}</button>
}
