import type { Decisao as DadosDecisao, Risco } from '../../motor/decisoes'
import type { Lado } from '../../tipos'

const NOME_RISCO: Record<Risco, string> = { alto: 'Risco alto', medio: 'Risco médio', baixo: 'Risco baixo' }

/** As opções da jogada. O momento e a fala dos jogadores entram na tarefa 9. */
export function Decisao({ decisao, lado, escolher }: { decisao: DadosDecisao; lado: Lado; escolher: (opcaoId: string) => void }) {
  return (
    <section className="decisao" role="group" aria-label="Decisão">
      <h1>O que o time faz?</h1>
      <div>
        {decisao.opcoes[lado].map((o) => (
          <button key={o.id} onClick={() => escolher(o.id)}>
            <b>{o.texto}</b><i className={o.risco}>{NOME_RISCO[o.risco]}</i><span>{o.dica}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
