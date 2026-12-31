import type { Carreira } from '../../mundo/carreira'
import { colocacao } from '../../mundo/consultas'
import type { Competicao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { Voltar } from '../comum/Voltar'

export function FimDoAno({ carreira: c, exportar, virar, sair }: { carreira: Carreira; exportar: () => void; virar: () => void; sair: () => void }) {
  const campeao = (x: Competicao) => c.mundo.times.find((t) => t.id === c.temporada.competicoes[x.id]!.classificacao![0])!
  const torneios = c.mundo.competicoes.filter((x) => x.ligaId === undefined)
  const ligas = c.mundo.ligas.map((l) => ({ l, etapas: c.mundo.competicoes.filter((x) => x.ligaId === l.id).sort((x, y) => x.etapa! - y.etapa!) })).filter((x) => x.etapas.length > 0)
  const campanha = c.mundo.competicoes.map((x) => ({ x, lugar: colocacao(c.temporada, x.id, c.timeId) })).filter((x) => x.lugar !== null)
  const { numero } = c.temporada
  return (
    <main className="tela fim-do-ano">
      <Palco />
      <header>
        <Voltar voltar={sair} nome="Sair da carreira" />
        <h1>Fim da temporada {numero}</h1>
        <button onClick={exportar}>Exportar uma cópia</button>
        <button className="principal" onClick={virar}>Começar a temporada {numero + 1}</button>
      </header>
      <div className="tela-rolavel">
        <ul className="trofeus" aria-label="Campeões dos torneios">
          {torneios.map((x) => <li key={x.id} className={campeao(x).id === c.timeId ? 'eu' : ''}><Escudo time={campeao(x)} /><span><small>{x.nome}</small><strong>{campeao(x).nome}</strong></span></li>)}
        </ul>
        <section>
          <h2>Sua campanha</h2>
          <ul className="campanha" aria-label="Sua campanha">
            {campanha.map(({ x, lugar }) => <li key={x.id} className={lugar === 1 ? 'eu' : ''}><span>{x.nome}</span> <b>{lugar}º</b></li>)}
          </ul>
        </section>
        <section>
          <h2>Campeões das ligas</h2>
          <ul className="campeoes">
            {ligas.map(({ l, etapas }) => (
              <li key={l.id}>
                <small>{l.nome}</small>
                <ol>{etapas.map((x) => <li key={x.id} className={campeao(x).id === c.timeId ? 'eu' : ''}><Escudo time={campeao(x)} /><span>{campeao(x).nome}</span></li>)}</ol>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
