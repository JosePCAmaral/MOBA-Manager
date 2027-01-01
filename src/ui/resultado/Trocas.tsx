import { useState } from 'react'
import type { Acao, Dia } from '../../dia/dia'
import { calcularOver } from '../../motor/jogador'
import { POSICOES, type Jogador } from '../../tipos'
import { Folha } from '../comum/Folha'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { energiaEmTexto, NOME_POSICAO } from '../nomes'

interface Props { dia: Dia; enviar: (a: Acao) => void; oficial: boolean }

/** O botão que abre o banco do meu time entre dois jogos. */
export function Trocas(props: Props) {
  const [aberta, setAberta] = useState(false)
  return (
    <>
      <button className="abrir-trocas" onClick={() => setAberta(true)}>Trocar jogador</button>
      {aberta && <Folha titulo="Trocar jogador" fechar={() => setAberta(false)}><Banco {...props} /></Folha>}
    </>
  )
}

function Banco({ dia, enviar, oficial }: Props) {
  const { escalacoes, mundo } = dia.serie.config
  const { timeId, jogadores, reservas, estados } = escalacoes.a
  const { cor1, cor2 } = mundo.times.find((t) => t.id === timeId)!
  // Depois da troca, o mesmo lugar tem o botão que a desfaz: o segundo toque seguido não conta.
  useTelaNova(reservas.map((j) => j.id).join())
  const ficha = (j: Jogador, papel: string) => (
    <div className="quem-troca">
      <Rosto id={j.id} cor={cor1} cor2={cor2} />
      <span><small>{papel}</small><strong>{j.nick}</strong><small>Energia {energiaEmTexto(estados[j.id]?.energia ?? 0)}</small></span>
      <b><span className="oculto">Over </span>{calcularOver(j)}</b>
    </div>
  )
  return (
    <>
      <ul className="trocas" aria-label="Reservas">
        {reservas.map((entra, i) => ({ entra, i })).sort((x, y) => POSICOES.indexOf(x.entra.posicao) - POSICOES.indexOf(y.entra.posicao) || x.i - y.i).map(({ entra, i }) => {
          const sai = jogadores[entra.posicao]
          return (
            <li key={i}>
              {ficha(entra, `${NOME_POSICAO[entra.posicao]}, no banco`)}
              {ficha(sai, 'Titular')}
              <button aria-label={`Trocar ${sai.nick} por ${entra.nick}`} onClick={() => enviar({ tipo: 'trocarTitular', jogadorId: entra.id })}>Trocar</button>
            </li>
          )
        })}
      </ul>
      {oficial && <p className="nota-trocas">A troca vale até o fim desta série. Terminar com titulares diferentes dos da série anterior baixa o entrosamento.</p>}
    </>
  )
}
