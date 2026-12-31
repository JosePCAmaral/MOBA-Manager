import type { ReactNode } from 'react'
import { etapasDaLiga } from '../../mundo/consultas'
import type { Mundo } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'

/** Quem venceu cada competição de um ano: os torneios em destaque e as etapas de cada liga. Só entram as que têm campeão. */
export function Campeoes({ mundo, campeoes, eu, children }: { mundo: Mundo; campeoes: Record<string, string>; eu: string; children?: ReactNode }) {
  const comCampeao = (ids: { id: string; nome: string }[]) => ids.filter((x) => campeoes[x.id]).map((x) => ({ x, time: mundo.times.find((t) => t.id === campeoes[x.id])! }))
  const torneios = comCampeao(mundo.competicoes.filter((x) => x.ligaId === undefined))
  const ligas = mundo.ligas.map((l) => ({ l, etapas: comCampeao(etapasDaLiga(mundo, l.id)) })).filter((x) => x.etapas.length > 0)
  return (
    <>
      {torneios.length > 0 && (
        <ul className="trofeus" aria-label="Campeões dos torneios">
          {torneios.map(({ x, time }) => <li key={x.id} className={time.id === eu ? 'eu' : ''}><LinkTime time={time}><Escudo time={time} /><span><small>{x.nome}</small><strong>{time.nome}</strong></span></LinkTime></li>)}
        </ul>
      )}
      {children}
      {ligas.length > 0 && (
        <section>
          <h2>Campeões das ligas</h2>
          <ul className="campeoes">
            {ligas.map(({ l, etapas }) => (
              <li key={l.id}>
                <small>{l.nome}</small>
                <ol>{etapas.map(({ x, time }) => <li key={x.id} className={time.id === eu ? 'eu' : ''}><LinkTime time={time}><Escudo time={time} /><span>{time.nome}</span></LinkTime></li>)}</ol>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
