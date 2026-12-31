import type { Carreira } from '../../mundo/carreira'
import { seriesDoDia } from '../../mundo/temporada'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { nomeDoDia } from '../nomes'
import { LinhaDeSerie } from './Placares'
import type { Avanco } from './useCarreira'

const CABEM = 10

/** Os dias passando. Os que têm jogos ficam na tela até o jogador pedir o próximo. A minha liga vem primeiro, seguida dos torneios. */
export function Avancando({ carreira: c, avancando, proximo, pular, parar }: {
  carreira: Carreira; avancando: Avanco; proximo: () => void; pular: () => void; parar: () => void
}) {
  useTelaNova(avancando.lendo ? String(avancando.dia) : '')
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
      <footer>
        <button onClick={parar} disabled={avancando.parando}>{avancando.parando ? 'Parando…' : 'Parar'}</button>
        <button onClick={pular} disabled={avancando.pulando || avancando.parando}>Pular placares</button>
        <button className="principal" onClick={proximo} disabled={!avancando.lendo}>{avancando.lendo && avancando.ultimo ? 'Continuar' : 'Próximo dia'}</button>
      </footer>
    </main>
  )
}
