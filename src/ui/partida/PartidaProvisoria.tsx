import { useEffect } from 'react'
import type { Acao, Dia } from '../../dia/dia'
import { montarResultado } from '../confrontar'
import { Palco } from '../comum/Palco'
import { Jogo } from '../resultado/DetalheJogo'

/** Enquanto a tela da partida não existe, simula e mostra o resultado. Sai na tarefa 8. */
export function PartidaProvisoria({ dia, enviar, sair }: { dia: Dia; enviar: (a: Acao) => void; sair: () => void }) {
  const jogando = dia.fase === 'partida'
  useEffect(() => {
    if (jogando) enviar({ tipo: 'irAoFim', estilo: dia.preparo.estilo })
  })
  if (jogando) return null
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
