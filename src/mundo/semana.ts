import { ESTADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { POSICOES } from '../tipos'
import type { Carreira } from './carreira'
import { escalarNaCarreira, limitarEnergia, limitarMoral, type EstadoJogador } from './vestiario'

/** Fecha a semana, depois dos jogos de domingo: recuperação, treino e o humor de quem ficou no banco. */
export function virarSemana(c: Carreira): Carreira {
  const jogadores = { ...c.vestiario.jogadores }
  for (const time of c.mundo.times) {
    const { jogadores: titulares, reservas } = escalarNaCarreira(c, time.id)
    const elenco = [...POSICOES.map((p) => titulares[p]), ...reservas]
    const timeJogou = elenco.some((j) => jogadores[j.id]!.jogosNaSemana > 0)
    for (const j of elenco) {
      const e = jogadores[j.id]!
      // Uma semana sem jogos do time não deixa ninguém no banco.
      const semanasParado = e.jogosNaSemana > 0 ? 0 : e.semanasParado + (timeJogou ? 1 : 0)
      const titular = titulares[j.posicao]
      const incomodado = timeJogou && titular !== j && semanasParado >= ESTADO.banco.semanas
        && calcularOver(titular) - calcularOver(j) <= ESTADO.banco.diferencaDeOver
      jogadores[j.id] = {
        ...e, semanasParado, jogosNaSemana: 0,
        moral: limitarMoral(e.moral * (1 - ESTADO.moralEsquecida) - (incomodado ? ESTADO.banco.perda : 0)),
        energia: limitarEnergia(e.energia + ESTADO.energiaDoDomingo - custoDoTreino(e, time.id === c.timeId)),
      }
    }
  }
  return { ...c, vestiario: { ...c.vestiario, jogadores } }
}

function custoDoTreino(e: EstadoJogador, meu: boolean): number {
  if (!meu) return ESTADO.energiaDoTreino.normal
  return e.foco.tipo === 'descanso' ? 0 : ESTADO.energiaDoTreino[e.intensidade]
}
