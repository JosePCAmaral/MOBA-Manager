import { ESTADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { ATRIBUTOS, POSICOES, type Jogador } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { treinarSemana } from './evolucao'
import { diasDoAno } from './temporada'
import { escalarNaCarreira, limitarMoral, type Vestiario } from './vestiario'

const semanasDoAno = (c: Carreira) => diasDoAno(c.mundo) / DIAS_DA_SEMANA

/** A semana de hoje, contando desde a primeira da carreira. */
export const semanaAbsoluta = (c: Carreira) => (c.temporada.numero - 1) * semanasDoAno(c) + Math.floor(c.dia / DIAS_DA_SEMANA) + 1

/** Fecha a semana, depois dos jogos de domingo: treino, recuperação e o humor de quem ficou no banco. */
export function virarSemana(c: Carreira): Carreira {
  const jogadores = { ...c.vestiario.jogadores }
  const treinados = new Map<string, Jogador>()
  const campeoes = new Map(c.mundo.campeoes.map((x) => [x.id, x]))
  // O dia já passou: a semana que fecha é a de ontem.
  const semana = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  for (const time of c.mundo.times) {
    const { jogadores: titulares, reservas, tecnico } = escalarNaCarreira(c, time.id)
    const elenco = [...POSICOES.map((p) => titulares[p]), ...reservas]
    const timeJogou = elenco.some((j) => jogadores[j.id]!.jogosNaSemana > 0)
    for (const j of elenco) {
      const e = jogadores[j.id]!
      // Uma semana sem jogos do time não deixa ninguém no banco.
      const semanasParado = e.jogosNaSemana > 0 ? 0 : e.semanasParado + (timeJogou ? 1 : 0)
      const titular = titulares[j.posicao]
      const incomodado = timeJogou && titular !== j && semanasParado >= ESTADO.banco.semanas
        && calcularOver(titular) - calcularOver(j) <= ESTADO.banco.diferencaDeOver
      // Nos outros times, quem decide é sempre o técnico.
      const { jogador, estado } = treinarSemana(j, time.id === c.timeId ? e : { ...e, foco: { tipo: 'tecnico' } }, {
        tecnico, timeJogou, semana, semanasDoAno: semanasDoAno(c), campeoes, semente: `${c.temporada.semente}:semana:${semana}:${j.id}`,
      })
      treinados.set(j.id, jogador)
      jogadores[j.id] = {
        ...estado, foco: e.foco, semanasParado, jogosNaSemana: 0,
        moral: limitarMoral(e.moral * (1 - ESTADO.moralEsquecida) - (incomodado ? ESTADO.banco.perda : 0)),
      }
    }
  }
  const mundo = { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => treinados.get(j.id) ?? j) }
  const relatorio = c.mundo.jogadores.flatMap((j, i) => (j.timeId === c.timeId ? mudancas(j, mundo.jogadores[i]!) : []))
  return { ...c, mundo, vestiario: { ...c.vestiario, jogadores, relatorio } }
}

const mudancas = (antes: Jogador, depois: Jogador): Vestiario['relatorio'] => ATRIBUTOS
  .filter((a) => antes.atributos[a] !== depois.atributos[a])
  .map((atributo) => ({ jogadorId: antes.id, atributo, de: antes.atributos[atributo], para: depois.atributos[atributo] }))
