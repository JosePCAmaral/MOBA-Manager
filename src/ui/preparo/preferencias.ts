import type { Preparo } from '../../dia/dia'
import type { Guarda } from '../../dia/save'
import type { Mundo } from '../../tipos'

export type Preferencias = Omit<Preparo, 'semente'>

/** O que o jogador escolheu da última vez. O que não valer mais volta ao padrão. */
export function lerPreferencias(g: Guarda, mundo: Mundo): Preferencias {
  let salvas: Partial<Preferencias> = {}
  try {
    salvas = (JSON.parse(g.ler() ?? '{}') as Partial<Preferencias> | null) ?? {}
  } catch {
    // Sem preferências legíveis, valem os padrões.
  }
  const um = <T,>(valor: unknown, opcoes: readonly T[]): T => (opcoes.includes(valor as T) ? (valor as T) : opcoes[0]!)
  const ids = mundo.times.map((t) => t.id)
  const meuTime = um(salvas.meuTime, ids)
  const rival = um(salvas.rival, ids.filter((id) => id !== meuTime))
  return {
    meuTime, rival,
    melhorDe: um(salvas.melhorDe, [3, 1, 5] as const),
    modoDraft: um(salvas.modoDraft, ['jogado', 'simulado'] as const),
    modoPartida: um(salvas.modoPartida, ['jogada', 'assistida', 'direta'] as const),
    estilo: um(salvas.estilo, ['medio', 'agressivo', 'passivo'] as const),
    relogio: salvas.relogio === true,
  }
}

export function gravarPreferencias(g: Guarda, p: Preferencias) {
  try {
    g.gravar(JSON.stringify(p))
  } catch {
    // Só deixa de lembrar na próxima vez.
  }
}
