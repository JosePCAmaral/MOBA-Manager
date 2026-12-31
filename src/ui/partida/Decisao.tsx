import type { Apresentacao } from '../../dia/textos'
import type { Decisao as DadosDecisao, Risco } from '../../motor/decisoes'
import type { Jogador, Lado, Time } from '../../tipos'
import { Rosto } from '../comum/Rosto'

const NOME_RISCO: Record<Risco, string> = { alto: 'Risco alto', medio: 'Risco médio', baixo: 'Risco baixo' }

/** O momento da partida e as jogadas possíveis. */
export function Decisao({ decisao, titulo, lado, escolher }: {
  decisao: DadosDecisao; titulo: string; lado: Lado; escolher: (opcaoId: string) => void
}) {
  return (
    <section className="decisao" role="group" aria-label="Decisão">
      <h1>{titulo}</h1>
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

/** O que um jogador do time acha da jogada, em um balão sobre o mapa. */
export function Fala({ fala, jogador, time }: { fala: Apresentacao['fala']; jogador: Jogador; time: Time }) {
  return (
    <figure className="fala" aria-label={`Fala de ${jogador.nick}`}>
      <Rosto id={jogador.id} cor={time.cor1} cor2={time.cor2} />
      <blockquote><b>{jogador.nick}</b>{fala.texto}</blockquote>
    </figure>
  )
}
