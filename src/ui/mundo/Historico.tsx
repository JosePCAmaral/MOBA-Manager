import { useState } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { campeoesPorAno, etapasDaLiga } from '../../mundo/consultas'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { NOME_POSICAO } from '../nomes'
import { LinkTime } from '../time/LinkTime'

const TORNEIOS = 'torneios'
const APOSENTADOS = 'aposentados'

/** Os campeões de cada competição e quem parou de jogar, ano a ano, do mais recente ao primeiro. */
export function Historico({ carreira: c }: { carreira: Carreira }) {
  const { mundo } = c
  const torneios = mundo.competicoes.filter((x) => x.ligaId === undefined)
  const ligas = mundo.ligas.filter((l) => etapasDaLiga(mundo, l.id).length > 0)
  const opcoes = [...(torneios.length > 0 ? [[TORNEIOS, 'Torneios'] as const] : []), ...ligas.map((l) => [l.id, l.nome] as const), [APOSENTADOS, 'Aposentados'] as const]
  const [quais, setQuais] = useState(opcoes[0]![0])
  const colunas = quais === TORNEIOS ? torneios : etapasDaLiga(mundo, quais)
  return (
    <section className="lugar" aria-label="Campeões">
      <header><h1>{quais === APOSENTADOS ? 'Aposentados' : 'Campeões'}</h1></header>
      <Grupo nome="Campeonatos" valor={quais} opcoes={opcoes} mudar={setQuais} />
      <div className="rolar">
        {quais === APOSENTADOS ? <Aposentados carreira={c} /> : <table className="historico">
          <thead><tr><th>Temporada</th>{colunas.map((x) => <th key={x.id}>{x.etapa === undefined ? x.nome : `${x.etapa}ª etapa`}</th>)}</tr></thead>
          <tbody>
            {campeoesPorAno(c).reverse().map(({ temporada, campeoes }) => (
              <tr key={temporada}>
                <th scope="row">{temporada}</th>
                {colunas.map((x) => {
                  const time = mundo.times.find((t) => t.id === campeoes[x.id])
                  return <td key={x.id} className={time?.id === c.timeId ? 'eu' : ''}>{time ? <LinkTime time={time}><Escudo time={time} /><span>{time.nome}</span></LinkTime> : <small>A definir</small>}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>}
      </div>
    </section>
  )
}

/** Quem parou, com o último time e o over do fim. */
function Aposentados({ carreira: c }: { carreira: Carreira }) {
  const anos = [...new Set(c.aposentados.map((a) => a.temporada))].sort((a, b) => b - a)
  if (anos.length === 0) return <p>Ninguém se aposentou nesta carreira ainda.</p>
  return anos.map((ano) => (
    <section key={ano} className="aposentados">
      <h2>Temporada {ano}</h2>
      <ul aria-label={`Aposentados da temporada ${ano}`}>
        {c.aposentados.filter((a) => a.temporada === ano).sort((a, b) => b.over - a.over).map((a) => {
          const time = c.mundo.times.find((t) => t.id === a.timeId)
          return <li key={a.jogadorId} className={a.timeId === c.timeId ? 'eu' : ''}>{time && <Escudo time={time} />}<span><strong>{a.nick}</strong><small>{NOME_POSICAO[a.posicao]}, {a.idade} anos, {time?.nome ?? 'sem time'}</small></span><b>{a.over}</b></li>
        })}
      </ul>
    </section>
  ))
}
