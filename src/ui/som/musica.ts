/** Uma nota da trilha. `quando` e `dura` contam em tempos (batidas). */
export interface Nota { voz: 'fundo' | 'baixo' | 'arpejo' | 'melodia' | 'bumbo' | 'chimbal'; quando: number; dura: number; hz: number }

export const BPM = 92
export const TEMPOS = 4
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Lá menor, Fá, Dó e Sol: cada acorde dura um compasso. */
const ACORDES = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]]
const BAIXO = [45, 41, 48, 43]
/** Duas frases de quatro compassos: [tempo, nota, duração]. */
const FRASES: [number, number, number][][] = [
  [[0, 76, 1.5], [2, 74, 0.5], [2.5, 72, 1.5]], [[0, 69, 2], [3, 72, 1]], [[0, 67, 1.5], [1.5, 72, 1], [2.5, 76, 1.5]], [[0, 74, 3]],
  [[0, 72, 1], [1, 76, 1], [2, 81, 2]], [[0, 79, 1.5], [1.5, 77, 0.5], [2, 76, 2]], [[0, 76, 1], [1, 74, 1], [2, 72, 2]], [[0, 71, 1.5], [2, 74, 2]],
]
const COMPASSOS = 32

/** As notas de um compasso. A trilha cresce, abre espaço e recomeça a cada 32 compassos. */
export function compasso(n: number): Nota[] {
  const i = n % COMPASSOS
  const [parte, acorde] = [Math.floor(i / 8), ACORDES[i % 4]!]
  const notas: Nota[] = acorde.map((m) => ({ voz: 'fundo', quando: 0, dura: TEMPOS, hz: hz(m) }))
  const ordem = [0, 1, 2, 1]
  for (let k = 0; k < 8; k++) notas.push({ voz: 'arpejo', quando: k / 2, dura: 0.4, hz: hz(acorde[ordem[k % 4]!]! + 12) })
  if (parte > 0) {
    for (const quando of [0, 1.5, 2.5]) notas.push({ voz: 'baixo', quando, dura: quando === 0 ? 1.2 : 0.8, hz: hz(BAIXO[i % 4]!) })
  }
  if (parte === 1 || parte === 2) {
    for (const quando of [0, 2]) notas.push({ voz: 'bumbo', quando, dura: 0.3, hz: 52 })
    for (const quando of [0.5, 1.5, 2.5, 3.5]) notas.push({ voz: 'chimbal', quando, dura: 0.05, hz: 7000 })
  }
  if (parte >= 2) for (const [quando, m, dura] of FRASES[i % 8]!) notas.push({ voz: 'melodia', quando, dura, hz: hz(m) })
  return notas
}
