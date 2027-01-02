import { useState, type ReactNode } from 'react'
import { Palco } from '../comum/Palco'
import '../mercado/mercado.css'
import '../mundo/mundo.css'
import { dinheiro, quantidade } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import '../time/time.css'
import { Eventos } from './Eventos'
import './financas.css'
import { Patrocinios } from './Patrocinios'
import { Produtos } from './Produtos'
import { Resumo } from './Resumo'

export { faixaDeDinheiro } from '../nomes'
const ABAS = ['Resumo', 'Patrocínios', 'Eventos', 'Produtos'] as const
export type AbaDasFinancas = (typeof ABAS)[number]

/** De onde vem e para onde vai o dinheiro da org, e o que ela faz para ganhar mais. */
export function TelaFinancas({ menu, inicial = 'Resumo', ...p }: PropsDoTime & { menu: ReactNode; inicial?: AbaDasFinancas }) {
  const { carreira: c } = p
  const [aba, setAba] = useState<AbaDasFinancas>(inicial)
  const { fas, aprovacao, ofertas } = c.financas!
  return (
    <main className="tela clube mercado financas">
      <Palco />
      {menu}
      <header>
        <h1>Finanças</h1>
        <ul aria-label="Agora">
          <li><small>Caixa</small><b>{dinheiro(c.mercado.caixa[c.timeId]!)}</b></li>
          <li><small>Fãs</small><b>{quantidade(fas)}</b></li>
          <li><small>Aprovação</small><b>{Math.round(aprovacao)}</b></li>
        </ul>
        <div role="tablist" aria-label="Finanças">
          {ABAS.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}{x === 'Patrocínios' && ofertas.length > 0 && <span className="ponto" aria-label=", com ofertas" />}</button>)}
        </div>
      </header>
      <section role="tabpanel" aria-label={aba}>
        {aba === 'Resumo' ? <Resumo carreira={c} /> : aba === 'Patrocínios' ? <Patrocinios {...p} /> : aba === 'Eventos' ? <Eventos {...p} /> : <Produtos {...p} />}
      </section>
    </main>
  )
}
