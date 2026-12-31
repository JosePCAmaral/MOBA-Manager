import { POSICOES, type Escalacao, type FuncaoStaff, type Jogador, type Mundo, type Posicao } from '../tipos'
import { calcularOver } from './jogador'

/** Para times sem alguém na função. */
const STAFF_PADRAO = 50

/** Escala o jogador de maior over em cada posição. */
export function escalarTitulares(mundo: Mundo, timeId: string): Escalacao {
  const jogadores = Object.fromEntries(
    POSICOES.map((posicao): [Posicao, Jogador] => {
      const candidatos = mundo.jogadores.filter((j) => j.timeId === timeId && j.posicao === posicao)
      if (candidatos.length === 0) throw new Error(`O time "${timeId}" não tem jogador para a posição ${posicao}.`)
      return [posicao, candidatos.reduce((a, b) => (calcularOver(b) > calcularOver(a) ? b : a))]
    }),
  ) as Record<Posicao, Jogador>
  const qualidade = (funcao: FuncaoStaff) => mundo.staff.find((s) => s.timeId === timeId && s.funcao === funcao)?.qualidade ?? STAFF_PADRAO
  return { timeId, jogadores, estados: {}, tecnico: qualidade('tecnico'), analista: qualidade('analista') }
}
