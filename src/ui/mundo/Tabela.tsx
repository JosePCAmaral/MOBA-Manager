import { useMemo } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { tabelaDaFase } from '../../mundo/consultas'
import type { Competicao, FaseCompeticao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'

export const nomeDoGrupo = (i: number) => `Grupo ${String.fromCharCode(65 + i)}`

/** A classificação de uma fase por pontos, um quadro por grupo. */
export function Tabela({ carreira: c, competicao, fase }: { carreira: Carreira; competicao: Competicao; fase: FaseCompeticao }) {
  const grupos = useMemo(() => tabelaDaFase(c.mundo, c.temporada, { competicaoId: competicao.id, faseId: fase.id })!, [c.mundo, c.temporada, competicao, fase])
  const seguinte = competicao.fases.find((f) => f.recebe === fase.id)
  const separados = grupos.length > 1
  // Passam os primeiros de cada grupo, depois os segundos, até completar as vagas.
  const passam = (grupo: number) => (seguinte ? Math.ceil((fase.avancam - grupo) / grupos.length) : 0)
  const n = passam(0)
  const iguais = grupos.every((_, i) => passam(i) === n)
  return (
    <>
      {competicao.fases.filter((f) => f.tipo === 'todosContraTodos' || f.tipo === 'suico').length > 1 && <h2>{fase.nome}</h2>}
      <div className="classificacoes">
        {grupos.map((linhas, g) => {
          // Antes do primeiro jogo, a ordem é só um sorteio.
          const comecou = linhas.some((l) => l.vitorias + l.derrotas > 0)
          return (
            <table key={g} className={`classificacao${separados ? ' por-grupo' : ''}`} aria-label={separados ? nomeDoGrupo(g) : fase.nome}>
              {separados && <caption>{nomeDoGrupo(g)}</caption>}
              <colgroup><col className="n-lugar" /><col /><col className="n-largo" />{!separados && <col className="n-largo" />}<col className="n-curto" />{!separados && <col className="n-largo" />}</colgroup>
              <thead>
                <tr>
                  <th><span className="oculto">Lugar</span></th><th>Time</th><th>Séries</th>{!separados && <th>Jogos</th>}<th>Saldo</th>{!separados && <th>Tempo</th>}
                </tr>
              </thead>
              <tbody>
                {linhas.map((l, i) => {
                  const time = c.mundo.times.find((x) => x.id === l.timeId)!
                  const saldo = l.jogosGanhos - l.jogosPerdidos
                  const passa = comecou && i < passam(g)
                  return (
                    <tr key={l.timeId} className={`${l.timeId === c.timeId ? 'eu ' : ''}${passa ? 'passa' : ''}`}>
                      <td>{comecou ? `${i + 1}º` : '–'}{passa && <span className="oculto">Zona de classificação</span>}</td>
                      <th scope="row"><span><LinkTime time={time}><Escudo time={time} />{time.nome}</LinkTime></span></th>
                      <td>{l.vitorias}-{l.derrotas}</td>
                      {!separados && <td>{l.jogosGanhos}-{l.jogosPerdidos}</td>}
                      <td>{saldo > 0 ? `+${saldo}` : saldo}</td>
                      {!separados && <td>{l.minutosPorVitoria === null ? '–' : `${Math.round(l.minutosPorVitoria)} min`}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )
        })}
      </div>
      {seguinte && (
        <p className="legenda">
          {!iguais ? `Avançam ${fase.avancam} times` : n === 1 ? `O primeiro${separados ? ' de cada grupo' : ''} avança` : `Os ${n} primeiros${separados ? ' de cada grupo' : ''} avançam`} para a próxima fase: {seguinte.nome}.
        </p>
      )}
      {!separados && <p className="legenda">Tempo é a duração média das vitórias{fase.tipo === 'todosContraTodos' && ', usada no desempate'}.</p>}
    </>
  )
}
