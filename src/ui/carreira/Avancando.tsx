import { useMemo, type CSSProperties } from 'react'
import type { Carreira, MinhaSerie } from '../../mundo/carreira'
import { seriesDoDia } from '../../mundo/temporada'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { nomeDoDia } from '../nomes'
import { LinhaDeSerie } from './Placares'
import type { Avanco } from './useCarreira'

interface Grupo { id: string; nome: string; minha: boolean; series: MinhaSerie[] }

/** Os jogos já encerrados do dia, por liga ou torneio, na ordem da planilha. */
function placaresPorLiga(c: Carreira, dia: number): Grupo[] {
  const minhaLiga = c.mundo.times.find((t) => t.id === c.timeId)!.ligaId
  const series = seriesDoDia(c.temporada, dia).filter((x) => x.serie.resultado)
  return c.mundo.competicoes.map(({ id, nome, ligaId }): Grupo => ({
    id, nome: c.mundo.ligas.find((l) => l.id === ligaId)?.nome ?? nome, minha: ligaId === minhaLiga, series: series.filter((x) => x.competicaoId === id),
  })).filter((g) => g.series.length > 0)
}

/** Os dias passando. Os que têm jogos ficam na tela até o jogador voltar ao Início. A minha liga fica em destaque, à parte das outras. */
export function Avancando({ carreira: c, avancando, pular, parar }: {
  carreira: Carreira; avancando: Avanco; pular: () => void; parar: () => void
}) {
  useTelaNova(avancando.lendo ? String(avancando.dia) : '')
  const dia = avancando.dia ?? c.dia
  const grupos = useMemo(() => placaresPorLiga(c, dia), [c, dia])
  const minha = grupos.find((g) => g.minha)
  const outras = grupos.filter((g) => g !== minha)
  const treinos = c.vestiario.treinos.filter((t) => t.dia === dia)
  const lista = (g: Grupo) => (
    <section key={g.id} aria-label={g.minha ? `Sua liga: ${g.nome}` : g.nome}>
      <h2>{g.nome}</h2>
      <ol>{g.series.map((x) => <LinhaDeSerie key={`${x.faseId} ${x.serieId}`} mundo={c.mundo} serie={x.serie} eu={c.timeId} />)}</ol>
    </section>
  )
  const colunas = <div style={{ '--colunas': Math.min(minha || treinos.length > 0 ? 2 : 3, outras.length) } as CSSProperties}>{outras.map(lista)}</div>
  return (
    <main className="tela avancando">
      <Palco />
      <h1>{nomeDoDia(dia)}</h1>
      {/* A chave devolve a rolagem ao topo a cada dia. */}
      <div key={dia} className="placares-do-dia" tabIndex={0} aria-label="Placares do dia" role="group">
        {(minha || treinos.length > 0) && (
          <div className="placares-minha">
            {treinos.length > 0 && (
              <section aria-label="Treino">
                <h2>{treinos.length > 1 ? 'Treinos' : 'Treino'}</h2>
                <ol>{treinos.map((t) => (
                  <LinhaDeSerie key={t.periodo} mundo={c.mundo} eu={c.timeId} serie={{
                    a: c.timeId, b: t.rivalId, resultado: { placar: { a: t.placar[0], b: t.placar[1] }, vencedor: t.placar[0] > t.placar[1] ? 'a' : 'b' },
                  }} />
                ))}</ol>
              </section>
            )}
            {minha && lista(minha)}
          </div>
        )}
        {outras.length > 0 && (minha || treinos.length > 0 ? <section className="placares-outras" aria-label="Outras ligas">{colunas}</section> : <div className="placares-outras">{colunas}</div>)}
        {grupos.length === 0 && treinos.length === 0 && <p>{avancando.dia === null ? 'Jogando as partidas do dia…' : 'Sem jogos neste dia.'}</p>}
      </div>
      <footer>
        <button onClick={pular} disabled={avancando.pulando || avancando.parando}>Pular placares</button>
        <button className="principal" onClick={parar} disabled={avancando.parando}>{avancando.lendo ? 'Continuar' : avancando.parando ? 'Parando…' : 'Parar'}</button>
      </footer>
    </main>
  )
}
