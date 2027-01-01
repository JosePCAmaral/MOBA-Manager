import type { ConfigSerie } from '../../motor/serie'
import { avancarDia, type Carreira, type Parada } from '../../mundo/carreira'
import type { Mercado } from '../../mundo/contratos'
import type { ResumoSerie } from '../../mundo/simularSerie'
import type { Temporada } from '../../mundo/temporada'
import type { TreinoEquipe, Vestiario } from '../../mundo/vestiario'
import type { Jogador, MembroStaff } from '../../tipos'

/** O que mudou em um dia. Leva só o que é diferente do dia anterior, para a cópia entre o worker e a tela ser pequena. */
export interface Passo {
  dia: number
  competicoes: Temporada['competicoes']
  parada: Parada | null
  vestiario?: Vestiario
  mercado?: Mercado
  /** Os que mudaram e, no fim, os que chegaram. Durante os dias, ninguém sai da lista. */
  jogadores?: Jogador[]
  staff?: MembroStaff[]
  /** O treino do meu time contra outro neste dia. */
  treino?: TreinoEquipe
}

export function montarPasso(antes: Carreira, depois: Carreira, parada: Parada | null): Passo {
  const mudou = Object.entries(depois.temporada.competicoes).filter(([id, x]) => x !== antes.temporada.competicoes[id])
  const jogadores = depois.mundo.jogadores === antes.mundo.jogadores ? [] : depois.mundo.jogadores.filter((j, i) => j !== antes.mundo.jogadores[i])
  const treino = depois.vestiario.treinos.find((t) => t.dia === antes.dia)
  return {
    dia: depois.dia, competicoes: Object.fromEntries(mudou), parada,
    ...(depois.vestiario !== antes.vestiario && { vestiario: depois.vestiario }),
    ...(depois.mercado !== antes.mercado && { mercado: depois.mercado }),
    ...(jogadores.length > 0 && { jogadores }),
    ...(depois.mundo.staff !== antes.mundo.staff && { staff: depois.mundo.staff }),
    ...(treino && depois.dia > antes.dia && { treino }),
  }
}

export function aplicarPasso(c: Carreira, p: Passo): Carreira {
  const novos = new Map(p.jogadores?.map((j) => [j.id, j]))
  const atualizar = (lista: Jogador[]) => {
    const conhecidos = new Set(lista.map((j) => j.id))
    return [...lista.map((j) => novos.get(j.id) ?? j), ...[...novos.values()].filter((j) => !conhecidos.has(j.id))]
  }
  // Sem mudança, o mundo continua o mesmo objeto, e as telas não refazem as contas dele.
  const mundo = !p.jogadores && !p.staff ? c.mundo : {
    ...c.mundo, staff: p.staff ?? c.mundo.staff, jogadores: p.jogadores ? atualizar(c.mundo.jogadores) : c.mundo.jogadores,
  }
  return {
    ...c, dia: p.dia, mundo, vestiario: p.vestiario ?? c.vestiario, mercado: p.mercado ?? c.mercado,
    temporada: { ...c.temporada, competicoes: { ...c.temporada.competicoes, ...p.competicoes } },
  }
}

interface Opcoes {
  passo: (p: Passo) => void
  parou: () => boolean
  jogar?: (c: ConfigSerie) => ResumoSerie
  /** A pausa depois de cada dia, inclusive o último. Também dá a vez para os pedidos da tela chegarem. */
  esperar?: (p: Passo) => Promise<void>
}

/** Se o dia tem o que ler: séries ou um treino do meu time. */
export const temPlacares = (p: Passo) => Object.keys(p.competicoes).length > 0 || p.treino !== undefined

/** Tempo na tela de um dia sem jogos e, ao pular os placares, de um dia com jogos, em ms. */
const PAUSA = { semJogos: 60, pulando: 130 }
const dormir = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms) })

/** Segura cada dia com jogos até o jogador voltar ao Início ou pular. */
export function criarLeitura(pausa: (ms: number) => Promise<void> = dormir) {
  let parado = false
  let pulando = false
  let liberar = () => {}
  return {
    comecar() { parado = pulando = false },
    parou: () => parado,
    esperar(p: Passo): Promise<void> {
      if (parado) return Promise.resolve()
      if (!temPlacares(p)) return p.parada ? Promise.resolve() : pausa(PAUSA.semJogos)
      return pulando ? pausa(PAUSA.pulando) : new Promise((ok) => { liberar = ok })
    },
    /** Os dias seguintes passam sozinhos até a parada. */
    pular() {
      pulando = true
      liberar()
    },
    parar() {
      parado = true
      liberar()
    },
  }
}

const umaVez = () => new Promise<void>((ok) => { setTimeout(ok, 0) })

/** Avança até uma parada ou um pedido para parar. */
export async function avancarDias(c: Carreira, { passo, parou, jogar, esperar = umaVez }: Opcoes): Promise<void> {
  while (!parou()) {
    const { carreira, parada } = avancarDia(c, jogar)
    const feito = montarPasso(c, carreira, parada)
    passo(feito)
    await esperar(feito)
    if (parada) return
    c = carreira
  }
}
