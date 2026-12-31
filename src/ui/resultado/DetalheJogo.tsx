import { POSICOES, type Lado, type Mundo } from '../../tipos'
import type { ResultadoJogo } from '../confrontar'
import { Escudo } from '../comum/Escudo'
import { GraficoOuro } from '../GraficoOuro'
import { NOME_POSICAO } from '../nomes'
import './resultado.css'

const LADOS: Lado[] = ['azul', 'vermelho']

/** Tudo sobre uma partida encerrada. */
export function Jogo({ r, mundo }: { r: ResultadoJogo; mundo: Mundo }) {
  const nomes = { azul: '', vermelho: '' }
  for (const l of LADOS) nomes[l] = mundo.times.find((t) => t.id === r.times[l])!.nome
  const jogador = (id: string) => mundo.jogadores.find((j) => j.id === id)!
  const campeao = (id: string) => mundo.campeoes.find((c) => c.id === id)!.nome
  return (
    <section data-resultado className="resultado">
      <header className={r.vencedor}>
        <Escudo time={mundo.times.find((t) => t.id === r.times[r.vencedor])!} />
        <h1>{nomes[r.vencedor]} venceu</h1>
        <p>{r.abates.azul} a {r.abates.vermelho} em abates, {r.minutos} minutos. Destaque: {jogador(r.resumo.destaqueId).nick}.</p>
      </header>
      <div className="colunas">
        <div>
          <h3 id="fatores">O que mais pesou</h3>
          <ol aria-labelledby="fatores" className="fatores">
            {r.resumo.fatores.map((f) => <li key={f.fator} className={f.favorece}>{f.texto}</li>)}
          </ol>
          {r.resumo.zebra && <p>{r.resumo.zebra}</p>}
          <GraficoOuro historico={r.historicoOuro} nomes={nomes} />
          <table aria-label="Estatísticas dos jogadores">
            <thead><tr><th>Jogador</th><th>Campeão</th><th title="Abates, mortes e assistências">A/M/A</th><th>Farm</th><th>Ouro</th></tr></thead>
            <tbody>
              {r.stats.map((s, i) => (
                <tr key={s.jogadorId} className={i < 5 ? 'azul' : 'vermelho'}>
                  <td><strong>{jogador(s.jogadorId).nick}</strong> <small>{NOME_POSICAO[POSICOES[i % 5]!]}</small></td>
                  <td>{campeao(s.campeaoId)}</td>
                  <td>{s.abates}/{s.mortes}/{s.assistencias}</td>
                  <td>{s.farm}</td>
                  <td>{(s.ouro / 1000).toFixed(1).replace('.', ',')} mil</td>
                </tr>
              ))}
            </tbody>
          </table>
          {LADOS.map((l) => <p key={l} className="bans">Bans de {nomes[l]}: {r.bans[l].map(campeao).join(', ')}</p>)}
        </div>
        <div>
          <h3>Como foi o jogo</h3>
          <ol className="eventos">
            {r.eventos.map((e, i) => <li key={i} className={`${e.lado} ${e.tipo}`}><b>{e.minuto}</b>{e.texto}</li>)}
          </ol>
        </div>
      </div>
    </section>
  )
}
