import { useState, type ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { TelaElenco } from './TelaElenco'
import { TelaStaff } from './Staff'
import './time.css'
import { TelaTreino } from './Treino'

/** Como as telas do time mudam a carreira. `mexeNaSerie`: não vale com a minha série em andamento. */
export type MudarTime = (f: (c: Carreira) => Carreira, mexeNaSerie: boolean) => void
export interface PropsDoTime { carreira: Carreira; serieAberta: boolean; mudar: MudarTime }

export const AVISO_DA_SERIE = 'Termine a série de hoje para mexer nos titulares e na staff.'
const ABAS = ['Elenco', 'Treino', 'Staff'] as const

/** O meu time entre os jogos. Nada aqui é obrigatório: sem escolhas, o técnico cuida de tudo. */
export function TelaTime({ menu, ...p }: PropsDoTime & { menu: ReactNode }) {
  const [aba, setAba] = useState<(typeof ABAS)[number]>('Elenco')
  const time = p.carreira.mundo.times.find((t) => t.id === p.carreira.timeId)!
  return (
    <main className="tela clube">
      <Palco />
      {menu}
      <header>
        <Escudo time={time} />
        <h1>{time.nome}</h1>
        <div role="tablist" aria-label="Seu time">
          {ABAS.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}</button>)}
        </div>
      </header>
      <section role="tabpanel" aria-label={aba}>
        {aba === 'Elenco' ? <TelaElenco {...p} /> : aba === 'Treino' ? <TelaTreino {...p} /> : <TelaStaff {...p} />}
      </section>
    </main>
  )
}
