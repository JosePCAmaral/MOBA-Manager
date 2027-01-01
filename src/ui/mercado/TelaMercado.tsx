import { useState, type ReactNode } from 'react'
import { proximaJanela } from '../../mundo/staff'
import { Palco } from '../comum/Palco'
import '../mundo/mundo.css'
import { dinheiro } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import '../time/time.css'
import { Busca } from './Busca'
import { Contratos } from './Contratos'
import './mercado.css'
import { Negociacao } from './Negociacao'
import { Propostas } from './Propostas'
import { folhaEmTexto } from './Termos'

const ABAS = ['Buscar', 'Contratos', 'Propostas'] as const
export type AbaDoMercado = (typeof ABAS)[number]

/** Contratar, renovar e vender. */
export function TelaMercado({ menu, inicial = 'Buscar', ...p }: PropsDoTime & { menu: ReactNode; inicial?: AbaDoMercado }) {
  const { carreira: c } = p
  const [aba, setAba] = useState<AbaDoMercado>(inicial)
  const [aberto, setAberto] = useState<{ id: string; renovando: boolean } | null>(null)
  const abrir = (id: string) => setAberto({ id, renovando: false })
  const janela = proximaJanela(c)
  const recebidas = c.mercado.propostas.length
  return (
    <main className="tela clube mercado">
      <Palco />
      {menu}
      <header>
        <h1>Mercado</h1>
        <ul aria-label="Finanças">
          <li><small>Caixa</small><b>{dinheiro(c.mercado.caixa[c.timeId]!)}</b></li>
          <li><small>Folha</small><b>{folhaEmTexto(c)} do orçamento</b></li>
          <li><small>Janela</small><b>{!janela ? 'Não há' : janela.aberta ? `Aberta até a semana ${janela.semana}` : `Abre na semana ${janela.semana}`}</b></li>
        </ul>
        <div role="tablist" aria-label="Mercado">
          {ABAS.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}{x === 'Propostas' && recebidas > 0 && ` (${recebidas})`}</button>)}
        </div>
      </header>
      <section role="tabpanel" aria-label={aba}>
        {aba === 'Buscar' ? <Busca {...p} abrir={abrir} /> : aba === 'Contratos' ? <Contratos {...p} abrir={abrir} /> : <Propostas {...p} renovar={(id) => setAberto({ id, renovando: true })} />}
      </section>
      {aberto && <Negociacao key={aberto.id} {...p} jogadorId={aberto.id} renovando={aberto.renovando} fechar={() => setAberto(null)} />}
    </main>
  )
}
