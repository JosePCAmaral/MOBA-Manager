import { calcularOver } from '../../motor/jogador'
import { FUNCOES_STAFF, POSICOES, type Escalacao, type Mundo } from '../../tipos'
import { Rosto } from '../comum/Rosto'
import { NOME_POSICAO, NOME_STAFF } from '../nomes'
import './time.css'

export function overMedio(e: Escalacao): number {
  const overs = Object.values(e.jogadores).map((j) => calcularOver(j))
  return Math.round(overs.reduce((s, x) => s + x, 0) / overs.length)
}

/** Os titulares e a staff de um time e, com `comReservas`, o banco. */
export function Elenco({ mundo, escalacao: { timeId, jogadores, reservas }, comReservas = false, contrato, negociar }: {
  mundo: Mundo; escalacao: Escalacao; comReservas?: boolean; /** O fim do contrato de um jogador, por extenso. */ contrato?: (jogadorId: string) => string | null; negociar?: ((jogadorId: string) => void) | undefined
}) {
  const staff = FUNCOES_STAFF.flatMap((f) => mundo.staff.find((s) => s.timeId === timeId && s.funcao === f) ?? [])
  const { cor1, cor2 } = mundo.times.find((t) => t.id === timeId)!
  const linha = (id: string, nome: string, funcao: string, nota: number, idade?: number) => (
    <li key={id}><Rosto id={id} cor={cor1} cor2={cor2} /><span><strong>{nome}</strong><small>{funcao}{idade !== undefined && <span>, {idade} anos</span>}{idade !== undefined && contrato?.(id) && <span>, {contrato(id)}</span>}</small></span><b>{nota}</b>{idade !== undefined && negociar && <button aria-label={`Negociar com ${nome}`} onClick={() => negociar(id)}>Negociar</button>}</li>
  )
  return (
    <div className="elenco">
      <ul aria-label="Jogadores">{POSICOES.map((p) => linha(jogadores[p].id, jogadores[p].nick, NOME_POSICAO[p], calcularOver(jogadores[p]), jogadores[p].idade))}</ul>
      {comReservas && reservas.length > 0 && <ul aria-label="Reservas">{reservas.map((j) => linha(j.id, j.nick, `${NOME_POSICAO[j.posicao]}, reserva`, calcularOver(j), j.idade))}</ul>}
      {staff.length > 0 && <ul aria-label="Staff">{staff.map((s) => linha(s.id, s.nome, NOME_STAFF[s.funcao], s.qualidade))}</ul>}
    </div>
  )
}
