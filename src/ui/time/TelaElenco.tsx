import { useState, type CSSProperties } from 'react'
import { calcularOver } from '../../motor/jogador'
import { escalarNaCarreira } from '../../mundo/vestiario'
import { POSICOES } from '../../tipos'
import { Rosto } from '../comum/Rosto'
import { NOME_POSICAO } from '../nomes'
import { EstadoDoJogador } from './EstadoDoJogador'
import { FichaJogador } from './FichaJogador'
import type { PropsDoTime } from './Time'

/** As figurinhas dos titulares no palco, com o banco ao lado. */
export function TelaElenco(p: PropsDoTime) {
  const { carreira: c } = p
  const [aberto, setAberto] = useState<string | null>(null)
  const { jogadores, reservas } = escalarNaCarreira(c, c.timeId)
  const { cor1, cor2 } = c.mundo.times.find((t) => t.id === c.timeId)!
  const banco = [...reservas].sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao))
  return (
    <div className={`vestiario${banco.length === 0 ? ' sem-banco' : ''}`}>
      <ul className="figurinhas" aria-label="Titulares" style={{ '--cor': cor1, '--cor2': cor2 } as CSSProperties}>
        {POSICOES.map((pos) => {
          const j = jogadores[pos]
          return (
            <li key={pos}>
              <button onClick={() => setAberto(j.id)}>
                <span className="oculto">{j.nick}, </span>
                <span className="posicao">{NOME_POSICAO[pos]}</span>
                <b><span className="oculto">over </span>{calcularOver(j)}</b>
                <Rosto id={j.id} cor={cor1} cor2={cor2} />
                <span className="placa">
                  <strong aria-hidden="true">{j.nick}</strong>
                  <EstadoDoJogador estado={c.vestiario.jogadores[j.id]!} />
                </span>
              </button>
              {c.vestiario.titulares[pos] === j.id && <small className="minha-escolha">Escolha sua</small>}
            </li>
          )
        })}
      </ul>
      {banco.length > 0 && (
        <section className="banco">
          <h2>No banco</h2>
          <ul aria-label="Reservas">
            {banco.map((j) => (
              <li key={j.id}>
                <button onClick={() => setAberto(j.id)}>
                  <span className="oculto">{j.nick}, </span>
                  <Rosto id={j.id} cor={cor1} cor2={cor2} />
                  <span><strong aria-hidden="true">{j.nick}</strong><small>{NOME_POSICAO[j.posicao]}</small></span>
                  <b><span className="oculto">over </span>{calcularOver(j)}</b>
                  <EstadoDoJogador estado={c.vestiario.jogadores[j.id]!} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {aberto && <FichaJogador {...p} jogadorId={aberto} fechar={() => setAberto(null)} />}
    </div>
  )
}
