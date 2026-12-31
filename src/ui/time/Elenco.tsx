import { escalarTitulares } from '../../motor/escalar'
import { calcularOver } from '../../motor/jogador'
import { FUNCOES_STAFF, POSICOES, type Mundo } from '../../tipos'
import { Rosto } from '../comum/Rosto'
import { NOME_POSICAO, NOME_STAFF } from '../nomes'
import './time.css'

export function overMedio(mundo: Mundo, timeId: string): number {
  const overs = Object.values(escalarTitulares(mundo, timeId).jogadores).map((j) => calcularOver(j))
  return Math.round(overs.reduce((s, x) => s + x, 0) / overs.length)
}

/** Os titulares e a staff de um time. */
export function Elenco({ mundo, timeId }: { mundo: Mundo; timeId: string }) {
  const { jogadores } = escalarTitulares(mundo, timeId)
  const staff = FUNCOES_STAFF.flatMap((f) => mundo.staff.find((s) => s.timeId === timeId && s.funcao === f) ?? [])
  const { cor1, cor2 } = mundo.times.find((t) => t.id === timeId)!
  const linha = (id: string, nome: string, funcao: string, nota: number, idade?: number) => (
    <li key={id}><Rosto id={id} cor={cor1} cor2={cor2} /><span><strong>{nome}</strong><small>{funcao}{idade !== undefined && <span>, {idade} anos</span>}</small></span><b>{nota}</b></li>
  )
  return (
    <div className="elenco">
      <ul aria-label="Jogadores">{POSICOES.map((p) => linha(jogadores[p].id, jogadores[p].nick, NOME_POSICAO[p], calcularOver(jogadores[p]), jogadores[p].idade))}</ul>
      {staff.length > 0 && <ul aria-label="Staff">{staff.map((s) => linha(s.id, s.nome, NOME_STAFF[s.funcao], s.qualidade))}</ul>}
    </div>
  )
}
