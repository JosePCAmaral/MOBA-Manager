import { politicaIA, type Estilo } from '../motor/decisoesIA'
import { distribuirPosicoes, iniciarDraft } from '../motor/draft'
import { completarDraft } from '../motor/draftIA'
import { escalarTitulares } from '../motor/escalar'
import { resumirPartida, type ResumoPartida } from '../motor/fatores'
import { simularPartida, type EstadoPartida, type EventoPartida, type StatsJogador } from '../motor/partida'
import { criarRng } from '../motor/rng'
import type { Lado, Mundo } from '../tipos'

export interface Pedido {
  times: Record<Lado, string>
  estilos: Record<Lado, Estilo>
  semente: string
}

export interface ResultadoJogo {
  times: Record<Lado, string>
  vencedor: Lado
  minutos: number
  abates: Record<Lado, number>
  bans: Record<Lado, string[]>
  /** Cinco do azul e depois cinco do vermelho, de topo a suporte. */
  stats: StatsJogador[]
  historicoOuro: number[]
  eventos: EventoPartida[]
  resumo: ResumoPartida
}

export interface ResultadoMuitos {
  times: Record<Lado, string>
  jogos: number
  vitoriasAzul: number
  minutos: number
}

export interface Motor {
  simular(p: Pedido): Promise<ResultadoJogo>
  simularMuitos(p: Pedido, jogos: number, progresso: (feitos: number) => void): Promise<ResultadoMuitos>
}

const QUALIDADE_IA = 50
const PASSO_PROGRESSO = 50

export function simularJogo(mundo: Mundo, p: Pedido): ResultadoJogo {
  const escalacoes = { azul: escalarTitulares(mundo, p.times.azul), vermelho: escalarTitulares(mundo, p.times.vermelho) }
  const draft = completarDraft(iniciarDraft('azul', []), { mundo, escalacoes, patch: {} }, criarRng(`${p.semente}:draft`))
  const e = simularPartida(
    {
      semente: p.semente,
      mundo,
      escalacoes,
      campeoes: {
        azul: distribuirPosicoes(draft.picks.azul, escalacoes.azul, mundo.campeoes),
        vermelho: distribuirPosicoes(draft.picks.vermelho, escalacoes.vermelho, mundo.campeoes),
      },
      patch: {},
      decisivo: false,
    },
    { azul: politicaIA(p.estilos.azul, QUALIDADE_IA), vermelho: politicaIA(p.estilos.vermelho, QUALIDADE_IA) },
  )
  return montarResultado(e, draft.bans)
}

/** Junta o que as telas mostram de uma partida encerrada. */
export function montarResultado(e: EstadoPartida, bans: Record<Lado, string[]>): ResultadoJogo {
  const abates = (s: StatsJogador[]) => s.reduce((n, x) => n + x.abates, 0)
  return {
    times: { azul: e.config.escalacoes.azul.timeId, vermelho: e.config.escalacoes.vermelho.timeId },
    vencedor: e.vencedor!,
    minutos: e.minuto,
    abates: { azul: abates(e.stats.slice(0, 5)), vermelho: abates(e.stats.slice(5)) },
    bans,
    stats: e.stats,
    historicoOuro: e.historicoOuro,
    eventos: e.eventos,
    resumo: resumirPartida(e),
  }
}

/** Repete o confronto. Cada time joga metade dos jogos em cada lado. */
export function simularMuitos(mundo: Mundo, p: Pedido, jogos: number, progresso: (feitos: number) => void): ResultadoMuitos {
  const trocado: Pedido = {
    ...p,
    times: { azul: p.times.vermelho, vermelho: p.times.azul },
    estilos: { azul: p.estilos.vermelho, vermelho: p.estilos.azul },
  }
  let vitoriasAzul = 0
  let minutos = 0
  for (let i = 0; i < jogos; i++) {
    const inverter = i % 2 === 1
    const r = simularJogo(mundo, { ...(inverter ? trocado : p), semente: `${p.semente}:${i}` })
    if ((r.vencedor === 'azul') !== inverter) vitoriasAzul++
    minutos += r.minutos
    if ((i + 1) % PASSO_PROGRESSO === 0) progresso(i + 1)
  }
  return { times: p.times, jogos, vitoriasAzul, minutos: minutos / jogos }
}
