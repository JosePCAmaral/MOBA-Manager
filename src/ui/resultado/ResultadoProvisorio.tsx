import type { Acao, Dia } from '../../dia/dia'
import { Palco } from '../comum/Palco'
import { montarResultado } from '../confrontar'
import { Jogo } from './DetalheJogo'

/** O resultado do jogo até a tarefa 10, que traz a tela definitiva e o fim da série. */
export function ResultadoProvisorio({ dia, enviar, sair }: { dia: Dia; enviar: (a: Acao) => void; sair: () => void }) {
  const { mundo } = dia.serie.config
  const { a, b } = dia.serie.placar
  return (
    <main className="tela">
      <Palco />
      <div className="barra-serie">
        <strong>Série: você {a}, rival {b}</strong>
        {dia.fase === 'fim'
          ? <button className="principal" onClick={sair}>Voltar ao início</button>
          : <button className="principal" onClick={() => enviar({ tipo: 'proximoJogo', modoDraft: dia.modoDraft, modoPartida: dia.modoPartida })}>Próximo jogo</button>}
      </div>
      <div className="tela-rolavel"><Jogo r={montarResultado(dia.partida!, dia.draft!.bans)} mundo={mundo} /></div>
    </main>
  )
}
