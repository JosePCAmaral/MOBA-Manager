import { POSICOES, type Escalacao, type Jogador, type Mundo, type Posicao } from '../tipos'
import { calcularOver } from './jogador'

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
  return { timeId, jogadores, estados: {}, tecnico: STAFF_PADRAO, analista: STAFF_PADRAO }
}
