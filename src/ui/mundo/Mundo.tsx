import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { comecou, etapaAtual, etapasDaLiga, faseAtual } from '../../mundo/consultas'
import { calcularRanking, type Posto } from '../../mundo/ranking'
import { inicioDe } from '../../mundo/temporada'
import type { Competicao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { LinkTime } from '../time/LinkTime'
import { TelaCompeticao } from './Competicao'
import { Historico } from './Historico'
import './mundo.css'
import { TelaPatch } from './Patch'

/** O que está aberto à direita: uma liga, um torneio ou uma das listas gerais. */
type Lugar = { liga: string } | { torneio: string } | 'Rankings' | 'Campeões' | 'Patch'
const chaveDe = (l: Lugar) => (typeof l === 'string' ? l : JSON.stringify(l))

export function TelaMundo({ carreira: c, menu, noPatch = false }: { carreira: Carreira; menu: ReactNode; noPatch?: boolean }) {
  const { mundo, temporada: t } = c
  const minhaLiga = mundo.times.find((x) => x.id === c.timeId)!.ligaId
  const ligas = mundo.ligas.filter((l) => etapasDaLiga(mundo, l.id).length > 0)
  const torneios = mundo.competicoes.filter((x) => x.ligaId === undefined)
  const temLiga = ligas.some((l) => l.id === minhaLiga)
  const [lugar, setLugar] = useState<Lugar>(noPatch ? 'Patch' : temLiga ? { liga: minhaLiga } : 'Rankings')

  const lista = useRef<HTMLElement>(null)
  // Quem chega por um aviso precisa ver onde está: o lugar pode ficar abaixo da dobra.
  useEffect(() => { lista.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' }) }, [])

  const situacao = (x: Competicao) =>
    t.competicoes[x.id]!.classificacao ? 'Encerrada' : comecou(x, c.dia) ? faseAtual(x, t).nome : `Semana ${inicioDe(x)}`
  const item = (l: Lugar, nome: string, detalhe?: string, escudo?: ReactNode) => (
    <li key={chaveDe(l)}>
      <button className={escudo ? 'minha-liga' : ''} aria-current={chaveDe(l) === chaveDe(lugar) ? 'true' : undefined} onClick={() => setLugar(l)}>
        {escudo}<span><b>{nome}</b>{detalhe && <small>{detalhe}</small>}</span>
      </button>
    </li>
  )
  const daLiga = (id: string, escudo?: ReactNode) => item({ liga: id }, ligas.find((l) => l.id === id)!.nome, situacao(etapaAtual(mundo, id, c.dia)), escudo)
  return (
    <main className="tela mundo">
      <Palco />
      {menu}
      <nav ref={lista} className="lugares" aria-label="Competições">
        <ul>
          {temLiga && daLiga(minhaLiga, <Escudo time={mundo.times.find((x) => x.id === c.timeId)!} />)}
          {ligas.filter((l) => l.id !== minhaLiga).map((l) => daLiga(l.id))}
          {torneios.map((x) => item({ torneio: x.id }, x.nome, situacao(x)))}
          {mundo.patchSemanas > 0 && item('Patch', 'Patch', c.vestiario.patch.proximo ? 'Um novo vem aí' : c.vestiario.patch.numero > 0 ? `Número ${c.vestiario.patch.numero}` : undefined)}
          {item('Rankings', 'Rankings')}
          {item('Campeões', 'Campeões')}
        </ul>
      </nav>
      {lugar === 'Rankings' ? <Rankings carreira={c} />
        : lugar === 'Patch' ? <TelaPatch carreira={c} />
        : lugar === 'Campeões' ? <Historico carreira={c} />
        : 'liga' in lugar ? <Liga key={lugar.liga} carreira={c} ligaId={lugar.liga} />
        : <TelaCompeticao key={lugar.torneio} carreira={c} competicao={torneios.find((x) => x.id === lugar.torneio)!} titulo={torneios.find((x) => x.id === lugar.torneio)!.nome} />}
    </main>
  )
}

function Liga({ carreira: c, ligaId }: { carreira: Carreira; ligaId: string }) {
  const etapas = etapasDaLiga(c.mundo, ligaId)
  const [id, setId] = useState(etapaAtual(c.mundo, ligaId, c.dia).id)
  return (
    <TelaCompeticao key={id} carreira={c} competicao={etapas.find((x) => x.id === id)!} titulo={c.mundo.ligas.find((l) => l.id === ligaId)!.nome}>
      {etapas.length > 1 && (
        <div className="etapas" role="group" aria-label="Etapa">
          {etapas.map((x) => <button key={x.id} aria-label={`${x.etapa}ª etapa`} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.etapa}ª</button>)}
          <span aria-hidden="true">etapa</span>
        </div>
      )}
    </TelaCompeticao>
  )
}

function Rankings({ carreira: c }: { carreira: Carreira }) {
  const { times, ligas } = useMemo(() => calcularRanking(c.mundo, c.temporada), [c.mundo, c.temporada])
  const minhaLiga = c.mundo.times.find((x) => x.id === c.timeId)!.ligaId
  const semPontos = times.every((x) => x.pontos === 0)
  return (
    <section className="lugar" aria-label="Rankings">
      <header><div><h1>Rankings</h1><p>{semPontos ? 'Ainda sem pontos: a ordem segue o nível dos elencos.' : 'Resultados deste ano e dos dois anteriores. Torneios valem mais.'}</p></div></header>
      <div className="classificacoes rolar">
        <Postos nome="Times" postos={times} eu={c.timeId} linha={(id) => { const x = c.mundo.times.find((y) => y.id === id)!; return <LinkTime time={x}><Escudo time={x} />{x.nome}</LinkTime> }} />
        <Postos nome="Ligas" postos={ligas} eu={minhaLiga} linha={(id) => c.mundo.ligas.find((l) => l.id === id)!.nome} />
      </div>
    </section>
  )
}

function Postos({ nome, postos, eu, linha }: { nome: string; postos: Posto[]; eu: string; linha: (id: string) => ReactNode }) {
  return (
    <table className="classificacao">
      <caption>{nome}</caption>
      <colgroup><col className="n-lugar" /><col /><col className="n-largo" /></colgroup>
      <thead><tr><th><span className="oculto">Lugar</span></th><th><span className="oculto">Nome</span></th><th>Pontos</th></tr></thead>
      <tbody>{postos.map((x, i) => <tr key={x.id} className={x.id === eu ? 'eu' : ''}><td>{i + 1}º</td><th scope="row"><span>{linha(x.id)}</span></th><td>{x.pontos}</td></tr>)}</tbody>
    </table>
  )
}
