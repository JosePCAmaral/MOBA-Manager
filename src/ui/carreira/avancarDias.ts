import type { ConfigSerie } from '../../motor/serie'
import { avancarDia, type Carreira, type Parada } from '../../mundo/carreira'
import type { ResumoSerie } from '../../mundo/simularSerie'
import type { Temporada } from '../../mundo/temporada'

/** O que mudou em um dia. Leva só as competições com jogos, para a cópia entre o worker e a tela ser pequena. */
export interface Passo {
  dia: number
  competicoes: Temporada['competicoes']
  parada: Parada | null
}

export const aplicarPasso = (c: Carreira, p: Passo): Carreira => ({
  ...c, dia: p.dia, temporada: { ...c.temporada, competicoes: { ...c.temporada.competicoes, ...p.competicoes } },
})

interface Opcoes {
  passo: (p: Passo) => void
  parou: () => boolean
  jogar?: (c: ConfigSerie) => ResumoSerie
  /** A pausa depois de cada dia: `n` conta os dias a partir de 1. Também dá a vez para o pedido de parar chegar. */
  esperar?: (p: Passo, n: number) => Promise<void>
}

const umaVez = () => new Promise<void>((ok) => { setTimeout(ok, 0) })

/** Avança até uma parada ou um pedido para parar. */
export async function avancarDias(c: Carreira, { passo, parou, jogar, esperar = umaVez }: Opcoes): Promise<void> {
  for (let n = 1; !parou(); n++) {
    const { carreira, parada } = avancarDia(c, jogar)
    const mudou = Object.entries(carreira.temporada.competicoes).filter(([id, x]) => x !== c.temporada.competicoes[id])
    const feito: Passo = { dia: carreira.dia, competicoes: Object.fromEntries(mudou), parada }
    passo(feito)
    if (parada) return
    c = carreira
    await esperar(feito, n)
  }
}
