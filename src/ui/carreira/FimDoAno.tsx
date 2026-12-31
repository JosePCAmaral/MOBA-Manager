import type { ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { colocacao } from '../../mundo/consultas'
import { Palco } from '../comum/Palco'
import { Campeoes } from '../mundo/Campeoes'

export function FimDoAno({ carreira: c, menu, exportar, virar }: { carreira: Carreira; menu: ReactNode; exportar: () => void; virar: () => void }) {
  const campeoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  const campanha = c.mundo.competicoes.map((x) => ({ x, lugar: colocacao(c.temporada, x.id, c.timeId) })).filter((x) => x.lugar !== null)
  const { numero } = c.temporada
  return (
    <main className="tela fim-do-ano">
      <Palco />
      {menu}
      <header>
        <h1>Fim da temporada {numero}</h1>
        <button onClick={exportar}>Exportar uma cópia</button>
        <button className="principal" onClick={virar}>Começar a temporada {numero + 1}</button>
      </header>
      <div className="tela-rolavel">
        <Campeoes mundo={c.mundo} campeoes={campeoes} eu={c.timeId}>
          <section>
            <h2>Sua campanha</h2>
            <ul className="campanha" aria-label="Sua campanha">
              {campanha.map(({ x, lugar }) => <li key={x.id} className={lugar === 1 ? 'eu' : ''}><span>{x.nome}</span> <b>{lugar}º</b></li>)}
            </ul>
          </section>
        </Campeoes>
      </div>
    </main>
  )
}
