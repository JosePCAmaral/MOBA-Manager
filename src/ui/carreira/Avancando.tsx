import type { Carreira } from '../../mundo/carreira'
import { seriesDoDia } from '../../mundo/temporada'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { nomeDoDia } from '../nomes'
import { LinhaDeSerie } from './Placares'

const CABEM = 10

/** Os dias passando, com os placares de cada um. A minha liga vem primeiro, seguida dos torneios. */
export function Avancando({ carreira: c, avancando, parar }: { carreira: Carreira; avancando: { dia: number | null; parando: boolean }; parar: () => void }) {
  useTelaNova('')
  const dia = avancando.dia ?? c.dia
  const minhaLiga = c.mundo.times.find((t) => t.id === c.timeId)!.ligaId
  const ordem = (competicaoId: string) => {
    const { ligaId } = c.mundo.competicoes.find((x) => x.id === competicaoId)!
    return ligaId === minhaLiga ? 0 : ligaId === undefined ? 1 : 2
  }
  const series = seriesDoDia(c.temporada, dia).filter((x) => x.serie.resultado).sort((x, y) => ordem(x.competicaoId) - ordem(y.competicaoId))
  return (
    <main className="tela avancando">
      <Palco />
      <h1>{nomeDoDia(dia)}</h1>
      <ol aria-label="Placares do dia">
        {series.slice(0, CABEM).map((x) => <LinhaDeSerie key={`${x.competicaoId} ${x.serieId}`} mundo={c.mundo} serie={x.serie} eu={c.timeId} />)}
      </ol>
      <p>{avancando.dia === null ? 'Jogando as partidas do dia…' : series.length === 0 ? 'Sem jogos neste dia.' : series.length > CABEM ? `E mais ${series.length - CABEM} em outras ligas.` : ''}</p>
      <button onClick={parar} disabled={avancando.parando}>{avancando.parando ? 'Parando…' : 'Parar'}</button>
    </main>
  )
}
