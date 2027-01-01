import { useMemo } from 'react'
import type { Carreira, MinhaSerie } from '../../mundo/carreira'
import { configDaSerie } from '../../mundo/temporada'
import { ModosDaSerie } from '../comum/Modos'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { Voltar } from '../comum/Voltar'
import { Cena, Equipe } from '../preparo/Cena'

/** Entre o Início e a série de hoje: os dois times, as regras e como jogar. */
export function AntesDaPartida({ carreira: c, hoje, modos, mudarModos, comecar, voltar }: {
  carreira: Carreira; hoje: MinhaSerie; modos: ModosDaSerie; mudarModos: (m: Partial<ModosDaSerie>) => void; comecar: () => void; voltar: () => void
}) {
  useTelaNova('antes da partida')
  const { melhorDe, mundo } = useMemo(() => configDaSerie(c.mundo, c.temporada, hoje), [c, hoje])
  const competicao = c.mundo.competicoes.find((x) => x.id === hoje.competicaoId)!
  const { a, b } = hoje.serie
  return (
    <main className="tela preparo">
      <Palco />
      <h1 className="oculto">Antes da partida</h1>
      <Cena>
        <Equipe mundo={c.mundo} id={c.timeId} lado="azul" />
        <Equipe mundo={c.mundo} id={a === c.timeId ? b : a} lado="vermelho" />
      </Cena>
      <footer className="doca">
        <Voltar voltar={voltar} />
        <p className="regras" aria-label="Regras da partida"><small>{competicao.nome}</small>MD{melhorDe}{mundo.regras.fearless && melhorDe > 1 && ', Fearless'}</p>
        <ModosDaSerie modos={modos} mudar={mudarModos} />
        <button className="principal" onClick={comecar}>Começar</button>
      </footer>
    </main>
  )
}
