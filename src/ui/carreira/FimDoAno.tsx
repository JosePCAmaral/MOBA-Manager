import type { ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { colocacao } from '../../mundo/consultas'
import { quemSeAposenta } from '../../mundo/geracoes'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { Campeoes } from '../mundo/Campeoes'
import { NOME_POSICAO } from '../nomes'

/** Quantas aposentadorias de outros times a tela mostra. */
const DO_MUNDO = 3

export function FimDoAno({ carreira: c, menu, exportar, virar }: { carreira: Carreira; menu: ReactNode; exportar: () => void; virar: () => void }) {
  const campeoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  const campanha = c.mundo.competicoes.map((x) => ({ x, lugar: colocacao(c.temporada, x.id, c.timeId) })).filter((x) => x.lugar !== null)
  const { numero } = c.temporada
  const saem = quemSeAposenta(c)
  const grupos = [
    ['Aposentadorias no seu time', saem.filter((a) => a.timeId === c.timeId)],
    ['Aposentadorias nos outros times', saem.filter((a) => a.timeId !== c.timeId).slice(0, DO_MUNDO)],
  ] as const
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
          {grupos.some(([, lista]) => lista.length > 0) && (
            <section>
              <h2>Aposentadorias</h2>
              {grupos.map(([nome, lista]) => lista.length > 0 && (
                <ul key={nome} className="campanha despedidas" aria-label={nome}>
                  {lista.map((a) => {
                    const time = c.mundo.times.find((t) => t.id === a.timeId)
                    return (
                      <li key={a.jogadorId} className={a.timeId === c.timeId ? 'eu' : ''}>
                        {time && <Escudo time={time} />}<span><strong>{a.nick}</strong> <small>{NOME_POSICAO[a.posicao]}, {a.idade} anos</small></span> <b>{a.over}</b>
                      </li>
                    )
                  })}
                </ul>
              ))}
            </section>
          )}
        </Campeoes>
      </div>
    </main>
  )
}
