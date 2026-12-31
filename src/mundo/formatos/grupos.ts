/** Divide em serpentina: com dois grupos, 1, 4, 5, 8 e 2, 3, 6, 7. */
export function dividirEmGrupos(times: string[], grupos: number): string[][] {
  const lista: string[][] = Array.from({ length: grupos }, () => [])
  times.forEach((t, i) => {
    const [volta, casa] = [Math.floor(i / grupos), i % grupos]
    lista[volta % 2 === 0 ? casa : grupos - 1 - casa]!.push(t)
  })
  return lista
}

/** Os primeiros de cada grupo, depois os segundos, e assim por diante: 1A, 1B, 2A, 2B. */
export function intercalar(grupos: string[][]): string[] {
  const maior = Math.max(...grupos.map((g) => g.length))
  return Array.from({ length: maior }, (_, i) => grupos.flatMap((g) => g[i] ?? [])).flat()
}
