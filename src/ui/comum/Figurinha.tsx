import { calcularOver } from '../../motor/jogador'
import type { Jogador } from '../../tipos'
import { NOME_POSICAO } from '../nomes'
import { Rosto } from './Rosto'

export function Figurinha({ jogador, cor, destaque = false }: { jogador: Jogador; cor: string; destaque?: boolean }) {
  return (
    <div className={`figurinha${destaque ? ' destaque' : ''}`}>
      <Rosto id={jogador.id} cor={cor} />
      <em>{calcularOver(jogador)}</em>
      <strong>{jogador.nick}</strong>
      <small>{NOME_POSICAO[jogador.posicao]}</small>
    </div>
  )
}
