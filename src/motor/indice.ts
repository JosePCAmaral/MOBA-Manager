import type { Campeao, Mundo } from '../tipos'
import { calcularReferencia, type ReferenciaPlanos } from './composicao'

export interface Indice {
  campeoes: Map<string, Campeao>
  referencia: ReferenciaPlanos
}

const guardados = new WeakMap<Campeao[], Indice>()

/** Consultas usadas o tempo todo, calculadas uma vez por elenco de campeões. */
export function indexar(mundo: Pick<Mundo, 'campeoes'>): Indice {
  let indice = guardados.get(mundo.campeoes)
  if (!indice) {
    indice = {
      campeoes: new Map(mundo.campeoes.map((c) => [c.id, c])),
      referencia: calcularReferencia(mundo.campeoes),
    }
    guardados.set(mundo.campeoes, indice)
  }
  return indice
}

export function obterCampeao(indice: Indice, id: string): Campeao {
  const c = indice.campeoes.get(id)
  if (!c) throw new Error(`O campeão "${id}" não existe.`)
  return c
}
