import { POSICOES, type Lado, type Mundo } from '../../tipos'
import type { ResultadoJogo } from '../confrontar'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Rosto } from '../comum/Rosto'
import { GraficoOuro } from '../GraficoOuro'
import { NOME_POSICAO } from '../nomes'
import './resultado.css'

const LADOS: Lado[] = ['azul', 'vermelho']
interface Dados { r: ResultadoJogo; mundo: Mundo }

const timeDe = ({ r, mundo }: Dados, l: Lado) => mundo.times.find((t) => t.id === r.times[l])!
const jogadorDe = ({ mundo }: Dados, id: string) => mundo.jogadores.find((j) => j.id === id)!
const campeaoDe = ({ mundo }: Dados, id: string) => mundo.campeoes.find((c) => c.id === id)!

/** Quem venceu, por quê e quem se destacou. Com `eu`, o título é do ponto de vista do meu time. */
export function ResumoDoJogo({ eu, ...d }: Dados & { eu?: Lado }) {
  const { r } = d
  const perdedor: Lado = r.vencedor === 'azul' ? 'vermelho' : 'azul'
  const i = r.stats.findIndex((s) => s.jogadorId === r.resumo.destaqueId)
  const s = r.stats[i]!
  const destaque = jogadorDe(d, s.jogadorId)
  const time = timeDe(d, i < 5 ? 'azul' : 'vermelho')
  const nome = timeDe(d, r.vencedor).nome
  return (
    <div className="resumo-jogo">
      <header className={r.vencedor}>
        <Escudo time={timeDe(d, r.vencedor)} />
        <h1>{!eu ? `${nome} venceu` : eu === r.vencedor ? 'Vitória' : 'Derrota'}</h1>
        <p>{eu && <>{nome} venceu<br /></>}<b>{r.abates[r.vencedor]} a {r.abates[perdedor]}</b> em abates<br />{r.minutos} minutos</p>
      </header>
      <section className="porque">
        <h2 id="fatores">O que mais pesou</h2>
        <ol aria-labelledby="fatores">
          {r.resumo.fatores.map((f) => <li key={f.fator} className={f.favorece}>{f.texto}</li>)}
        </ol>
        {r.resumo.zebra && <p>{r.resumo.zebra}</p>}
      </section>
      <section className="destaque" aria-label="Destaque da partida">
        <h2>Destaque</h2>
        <span className="dupla"><RetratoCampeao campeao={campeaoDe(d, s.campeaoId)} forma="escudo" borda="#ffc93c" /><Rosto id={destaque.id} cor={time.cor1} cor2={time.cor2} /></span>
        <strong>{destaque.nick}</strong>
        <span>{campeaoDe(d, s.campeaoId).nome}</span>
        <b title="Abates, mortes e assistências">{s.abates}/{s.mortes}/{s.assistencias}</b>
      </section>
    </div>
  )
}

export function OuroDoJogo(d: Dados) {
  return <GraficoOuro historico={d.r.historicoOuro} nomes={{ azul: timeDe(d, 'azul').nome, vermelho: timeDe(d, 'vermelho').nome }} />
}

export function JogadoresDoJogo(d: Dados) {
  return (
    <div className="jogadores">
      {LADOS.map((l) => (
        <table key={l} className={l} aria-label={`Jogadores de ${timeDe(d, l).nome}`}>
          <thead><tr><th>{timeDe(d, l).nome}</th><th title="Abates, mortes e assistências">A/M/A</th><th>Farm</th><th>Ouro</th></tr></thead>
          <tbody>
            {d.r.stats.slice(l === 'azul' ? 0 : 5, l === 'azul' ? 5 : 10).map((s, i) => (
              <tr key={s.jogadorId}>
                <td>
                  <RetratoCampeao campeao={campeaoDe(d, s.campeaoId)} forma="circulo" borda={s.jogadorId === d.r.resumo.destaqueId ? '#ffc93c' : '#0000'} />
                  <span><strong>{jogadorDe(d, s.jogadorId).nick}</strong><small>{campeaoDe(d, s.campeaoId).nome}<span className="oculto">, {NOME_POSICAO[POSICOES[i]!]}</span></small></span>
                </td>
                <td>{s.abates}/{s.mortes}/{s.assistencias}</td>
                <td>{s.farm}</td>
                <td>{(s.ouro / 1000).toFixed(1).replace('.', ',')} mil</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  )
}

/** Tudo sobre uma partida em uma página só, para a ferramenta de confronto. */
export function Jogo(d: Dados) {
  return (
    <section data-resultado className="resultado">
      <ResumoDoJogo {...d} />
      <OuroDoJogo {...d} />
      <JogadoresDoJogo {...d} />
      {LADOS.map((l) => <p key={l} className="banidos">Bans de {timeDe(d, l).nome}: {d.r.bans[l].map((id) => campeaoDe(d, id).nome).join(', ')}</p>)}
      <h2>Como foi o jogo</h2>
      <ol className="eventos">
        {d.r.eventos.map((e, i) => <li key={i} className={`${e.lado} ${e.tipo}`}><b>{e.minuto}</b>{e.texto}</li>)}
      </ol>
    </section>
  )
}
