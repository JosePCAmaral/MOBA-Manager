import { criarRng, sortear } from '../motor/rng'

/** A mesma semente dá sempre a mesma ordem, não importa a ordem de entrada. */
export function embaralhar(itens: string[], semente: string): string[] {
  const nota = new Map(itens.map((x) => [x, sortear(criarRng(`${semente}:${x}`))]))
  return [...itens].sort((x, y) => nota.get(x)! - nota.get(y)! || (x < y ? -1 : 1))
}
