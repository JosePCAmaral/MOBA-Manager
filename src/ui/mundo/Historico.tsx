import { useState } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { campeoesPorAno, etapasDaLiga } from '../../mundo/consultas'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { LinkTime } from '../time/LinkTime'

const TORNEIOS = 'torneios'

/** Os campeões de cada competição, ano a ano, do mais recente ao primeiro. */
export function Historico({ carreira: c }: { carreira: Carreira }) {
  const { mundo } = c
  const torneios = mundo.competicoes.filter((x) => x.ligaId === undefined)
  const ligas = mundo.ligas.filter((l) => etapasDaLiga(mundo, l.id).length > 0)
  const opcoes = [...(torneios.length > 0 ? [[TORNEIOS, 'Torneios'] as const] : []), ...ligas.map((l) => [l.id, l.nome] as const)]
  const [quais, setQuais] = useState(opcoes[0]![0])
  const colunas = quais === TORNEIOS ? torneios : etapasDaLiga(mundo, quais)
  return (
    <section className="lugar" aria-label="Campeões">
      <header><h1>Campeões</h1></header>
      <Grupo nome="Campeonatos" valor={quais} opcoes={opcoes} mudar={setQuais} />
      <div className="rolar">
        <table className="historico">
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
        </table>
      </div>
    </section>
  )
}
