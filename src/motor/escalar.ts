import { POSICOES, type Escalacao, type EstadoSemanal, type FuncaoStaff, type Jogador, type Mundo, type Posicao } from '../tipos'
import { ENTROSAMENTO, STAFF } from './constantes'
import { calcularOver } from './jogador'

export const qualidadeDaStaff = (mundo: Mundo, timeId: string, funcao: FuncaoStaff) =>
  mundo.staff.find((s) => s.timeId === timeId && s.funcao === funcao)?.qualidade ?? STAFF.padrao

export interface PreparoDoTime {
  /** Quem começa em cada posição. As que faltam, ou de quem não está mais no time, ficam com o técnico. */
  titulares?: Partial<Record<Posicao, string>>
  /** jogadorId -> estado; quem não aparece está neutro */
  estados?: Record<string, EstadoSemanal>
  /** Quem começou a última série. O técnico só os troca por alguém claramente melhor. */
  anteriores?: readonly string[]
}

/** Em cada posição, o escolhido ou quem renderia mais hoje, com vantagem para quem vinha jogando. */
export function escalarTitulares(mundo: Mundo, timeId: string, { titulares = {}, estados = {}, anteriores = [] }: PreparoDoTime = {}): Escalacao {
  const elenco = mundo.jogadores.filter((j) => j.timeId === timeId)
  const nota = (j: Jogador) => {
    const over = calcularOver(j)
    const e = estados[j.id]
    return { j, over, hoje: over * (1 + (e ? e.forma + e.moral + e.energia : 0)) + (anteriores.includes(j.id) ? ENTROSAMENTO.margemParaTrocar : 0) }
  }
  const jogadores = Object.fromEntries(
    POSICOES.map((posicao): [Posicao, Jogador] => {
      const candidatos = elenco.filter((j) => j.posicao === posicao)
      if (candidatos.length === 0) throw new Error(`O time "${timeId}" não tem jogador para a posição ${posicao}.`)
      const escolhido = candidatos.find((j) => j.id === titulares[posicao])
      return [posicao, escolhido ?? candidatos.map(nota).sort((a, b) => b.hoje - a.hoje || b.over - a.over || (a.j.id < b.j.id ? -1 : 1))[0]!.j]
    }),
  ) as Record<Posicao, Jogador>
  const reservas = elenco.filter((j) => jogadores[j.posicao] !== j)
  return { timeId, jogadores, reservas, estados, tecnico: qualidadeDaStaff(mundo, timeId, 'tecnico'), analista: qualidadeDaStaff(mundo, timeId, 'analista') }
}
