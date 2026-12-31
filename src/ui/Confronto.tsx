import { useState } from 'react'
import type { Estilo } from '../motor/decisoesIA'
import { calcularOver } from '../motor/jogador'
import { escalarTitulares } from '../motor/escalar'
import type { Lado, Mundo } from '../tipos'
import type { Motor, Pedido, ResultadoJogo, ResultadoMuitos } from './confrontar'
import { Jogo } from './resultado/DetalheJogo'
import './base.css'
import './confronto.css'

const JOGOS = 1000
const LADOS: Lado[] = ['azul', 'vermelho']
const ESTILOS: [Estilo, string][] = [['agressivo', 'Estilo agressivo'], ['medio', 'Estilo médio'], ['passivo', 'Estilo passivo']]

const timesDa = (mundo: Mundo, ligaId: string) => mundo.times.filter((t) => t.ligaId === ligaId)
const novaSemente = () => Math.random().toString(36).slice(2, 8)

export function Confronto({ mundo, motor }: { mundo: Mundo; motor: Motor }) {
  const [times, setTimes] = useState<Record<Lado, string>>({ azul: mundo.times[0]!.id, vermelho: mundo.times[1]!.id })
  const [estilos, setEstilos] = useState<Record<Lado, Estilo>>({ azul: 'medio', vermelho: 'medio' })
  const [semente, setSemente] = useState(novaSemente)
  const [ocupado, setOcupado] = useState(false)
  const [feitos, setFeitos] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [jogo, setJogo] = useState<ResultadoJogo | null>(null)
  const [muitos, setMuitos] = useState<ResultadoMuitos | null>(null)

  const time = (id: string) => mundo.times.find((t) => t.id === id)!
  const mesmoTime = times.azul === times.vermelho
  const pedido: Pedido = { times, estilos, semente }

  async function rodar(tarefa: () => Promise<void>) {
    setOcupado(true)
    setErro(null)
    setJogo(null)
    setMuitos(null)
    try {
      await tarefa()
    } catch {
      setErro('A simulação falhou. Recarregue a página e tente de novo.')
    } finally {
      setOcupado(false)
      setFeitos(null)
    }
  }
  const simular = (p = pedido) => rodar(async () => setJogo(await motor.simular(p)))
  const simularVarios = () =>
    rodar(async () => {
      setFeitos(0)
      setMuitos(await motor.simularMuitos(pedido, JOGOS, setFeitos))
    })

  return (
    <main className="confronto">
      <section className="placar" aria-label="Times">
        {LADOS.map((l) => {
          const t = time(times[l])
          const overs = Object.values(escalarTitulares(mundo, t.id).jogadores).map(calcularOver)
          return (
            <div key={l} className={`lado ${l}`}>
              <h2>{t.nome}</h2>
              <p>Over médio {Math.round(overs.reduce((s, o) => s + o, 0) / overs.length)}</p>
              <div className="campos">
                <select aria-label={`Liga do lado ${l}`} value={t.ligaId} disabled={ocupado}
                  onChange={(e) => setTimes({ ...times, [l]: timesDa(mundo, e.target.value)[0]!.id })}>
                  {mundo.ligas.filter((x) => timesDa(mundo, x.id).length > 0).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
                <select aria-label={`Time do lado ${l}`} value={t.id} disabled={ocupado} onChange={(e) => setTimes({ ...times, [l]: e.target.value })}>
                  {timesDa(mundo, t.ligaId).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
                <select aria-label={`Estilo do lado ${l}`} value={estilos[l]} disabled={ocupado}
                  onChange={(e) => setEstilos({ ...estilos, [l]: e.target.value as Estilo })}>
                  {ESTILOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
              </div>
            </div>
          )
        })}
      </section>

      <section className="acoes" aria-label="Simulação">
        <button className="principal" disabled={ocupado || mesmoTime} onClick={() => simular()}>Simular jogo</button>
        <button disabled={ocupado || mesmoTime} onClick={simularVarios}>Simular 1.000 jogos</button>
        <label>Semente<input value={semente} disabled={ocupado} onChange={(e) => setSemente(e.target.value)} /></label>
        <button disabled={ocupado} onClick={() => setSemente(novaSemente())}>Nova semente</button>
        {mesmoTime && <p>Escolha dois times diferentes.</p>}
        {ocupado && (feitos === null ? <p role="status">Simulando…</p> : <progress aria-label="Jogos simulados" value={feitos} max={JOGOS} />)}
      </section>

      {erro && <p className="erro" role="alert">{erro}</p>}
      {muitos && <Muitos r={muitos} nome={(id) => time(id).nome} />}
      {jogo && <Jogo r={jogo} mundo={mundo} />}
      {!jogo && !muitos && !ocupado && !erro && <p className="vazio">Escolha os times e simule um jogo. A mesma semente repete sempre o mesmo resultado.</p>}
    </main>
  )
}

function Muitos({ r, nome }: { r: ResultadoMuitos; nome: (id: string) => string }) {
  const azul = (r.vitoriasAzul / r.jogos) * 100
  const lider: Lado = azul >= 50 ? 'azul' : 'vermelho'
  return (
    <section className="muitos">
      <h1>{nome(r.times[lider])} venceu {Math.round(lider === 'azul' ? azul : 100 - azul)}% dos jogos</h1>
      <div className="barra" aria-hidden="true"><i className="azul" style={{ flexGrow: azul }} /><i className="vermelho" style={{ flexGrow: 100 - azul }} /></div>
      <p>
        {nome(r.times.azul)} {r.vitoriasAzul}, {nome(r.times.vermelho)} {r.jogos - r.vitoriasAzul}. Duração média de {Math.round(r.minutos)} minutos.
      </p>
    </section>
  )
}
