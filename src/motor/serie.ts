import { POSICOES, type Escalacao, type EstadoSemanal, type Lado, type Mundo, type Posicao } from '../tipos'
import { SERIE } from './constantes'
import { outroLado, type Patch } from './draft'
import { criarRng, sortear } from './rng'

export type Equipe = 'a' | 'b'
export type EscolhaInicial = { tipo: 'lado'; lado: Lado } | { tipo: 'ordem'; ordem: 'primeiro' | 'segundo' }

export interface ConfigSerie {
  semente: string
  mundo: Mundo
  escalacoes: Record<Equipe, Escalacao>
  melhorDe: 1 | 3 | 5
  patch: Patch
  decisivo: boolean
  escolheNoPrimeiro: Equipe
}

export interface LadosDoJogo {
  azul: Equipe
  /** Lado que escolhe primeiro no draft. */
  primeiro: Lado
}

export interface JogoDaSerie {
  lados: LadosDoJogo
  campeoes: Record<Lado, Record<Posicao, string>>
  vencedor: Equipe
  minutos: number
  abates: Record<Equipe, number>
}

export interface EstadoSerie {
  config: ConfigSerie
  jogos: JogoDaSerie[]
  placar: Record<Equipe, number>
  /** jogadorId -> pedidos negados em sequência no draft */
  recusas: Record<string, number>
  /** jogadorId -> moral ganha ou perdida nesta série */
  moral: Record<string, number>
}

export const outraEquipe = (e: Equipe): Equipe => (e === 'a' ? 'b' : 'a')
export const equipeDoLado = (l: LadosDoJogo, lado: Lado): Equipe => (lado === 'azul' ? l.azul : outraEquipe(l.azul))
export const ladoDaEquipe = (l: LadosDoJogo, e: Equipe): Lado => (l.azul === e ? 'azul' : 'vermelho')

export function criarSerie(config: ConfigSerie): EstadoSerie {
  return { config, jogos: [], placar: { a: 0, b: 0 }, recusas: {}, moral: {} }
}

const vitoriasParaGanhar = (s: EstadoSerie) => (s.config.melhorDe + 1) / 2

export function vencedorDaSerie(s: EstadoSerie): Equipe | null {
  const n = vitoriasParaGanhar(s)
  return s.placar.a >= n ? 'a' : s.placar.b >= n ? 'b' : null
}

export const sementeDoJogo = (s: EstadoSerie) => `${s.config.semente}:jogo${s.jogos.length + 1}`

/** Quem decide primeiro entre lado e ordem: depois do primeiro jogo, o perdedor do anterior. */
export function quemEscolhe(s: EstadoSerie): Equipe {
  const ultimo = s.jogos.at(-1)
  return ultimo ? outraEquipe(ultimo.vencedor) : s.config.escolheNoPrimeiro
}

/** Nenhuma opção dá vantagem medida, então a IA varia. Com `ja`, responde só o que sobrou. */
export function escolhaIA(s: EstadoSerie, ja?: EscolhaInicial): EscolhaInicial {
  const r = criarRng(`${sementeDoJogo(s)}:lados`)
  const tipo = ja ? (ja.tipo === 'lado' ? 'ordem' : 'lado') : sortear(r) < 0.5 ? 'lado' : 'ordem'
  const primeira = sortear(r) < 0.5
  return tipo === 'lado' ? { tipo, lado: primeira ? 'azul' : 'vermelho' } : { tipo, ordem: primeira ? 'primeiro' : 'segundo' }
}

export function definirLados(quem: Equipe, escolha: EscolhaInicial, resposta: EscolhaInicial): LadosDoJogo {
  if (escolha.tipo === resposta.tipo) throw new Error('Um time decide o lado, e o outro, a ordem.')
  const doLado = escolha.tipo === 'lado' ? quem : outraEquipe(quem)
  const lado = escolha.tipo === 'lado' ? escolha.lado : (resposta as { lado: Lado }).lado
  const ordem = escolha.tipo === 'ordem' ? escolha.ordem : (resposta as { ordem: 'primeiro' | 'segundo' }).ordem
  // Quem decidiu a ordem está no lado oposto ao de quem decidiu o lado.
  return {
    azul: lado === 'azul' ? doLado : outraEquipe(doLado),
    primeiro: ordem === 'primeiro' ? outroLado(lado) : lado,
  }
}

/** Campeões fora do draft por causa do Fearless. */
export function bloqueados(s: EstadoSerie): string[] {
  if (!s.config.mundo.regras.fearless) return []
  return s.jogos.flatMap((j) => POSICOES.flatMap((p) => [j.campeoes.azul[p], j.campeoes.vermelho[p]]))
}

export function jogoDecisivo(s: EstadoSerie): boolean {
  return s.config.decisivo || (s.config.melhorDe > 1 && s.jogos.length === s.config.melhorDe - 1)
}

const NEUTRO: EstadoSemanal = { forma: 0, moral: 0, energia: 0 }

export function escalacoesDoJogo(s: EstadoSerie, l: LadosDoJogo): Record<Lado, Escalacao> {
  const com = (e: Equipe): Escalacao => {
    const base = s.config.escalacoes[e]
    const estados = { ...base.estados }
    for (const { id } of Object.values(base.jogadores)) {
      const extra = s.moral[id]
      if (extra === undefined) continue
      const atual = estados[id] ?? NEUTRO
      estados[id] = { ...atual, moral: Math.min(SERIE.limiteMoral, Math.max(-SERIE.limiteMoral, atual.moral + extra)) }
    }
    return { ...base, estados }
  }
  return { azul: com(equipeDoLado(l, 'azul')), vermelho: com(equipeDoLado(l, 'vermelho')) }
}

/** Entre dois jogos, o reserva entra na própria posição, e quem sai fica no lugar dele no banco. */
export function trocarTitular(s: EstadoSerie, e: Equipe, jogadorId: string): EstadoSerie {
  if (vencedorDaSerie(s)) throw new Error('A série já terminou.')
  const escalacao = s.config.escalacoes[e]
  const entra = escalacao.reservas.find((j) => j.id === jogadorId)
  if (!entra) throw new Error(`"${jogadorId}" não está na reserva do time.`)
  const sai = escalacao.jogadores[entra.posicao]
  const nova: Escalacao = {
    ...escalacao,
    jogadores: { ...escalacao.jogadores, [entra.posicao]: entra },
    reservas: escalacao.reservas.map((j) => (j === entra ? sai : j)),
  }
  return { ...s, config: { ...s.config, escalacoes: { ...s.config.escalacoes, [e]: nova } } }
}

export function registrarPedido(s: EstadoSerie, jogadorId: string, aceito: boolean): EstadoSerie {
  return { ...s, recusas: { ...s.recusas, [jogadorId]: aceito ? 0 : (s.recusas[jogadorId] ?? 0) + 1 } }
}

export function registrarJogo(s: EstadoSerie, j: JogoDaSerie): EstadoSerie {
  if (vencedorDaSerie(s)) throw new Error('A série já terminou.')
  const recusas = { ...s.recusas }
  const moral = { ...s.moral }
  const perdedores = new Set(Object.values(s.config.escalacoes[outraEquipe(j.vencedor)].jogadores).map((x) => x.id))
  for (const [id, n] of Object.entries(recusas)) {
    if (n < SERIE.recusasSeguidas) continue
    if (perdedores.has(id)) moral[id] = (moral[id] ?? 0) - SERIE.perdaMoral
    recusas[id] = 0
  }
  return {
    ...s, recusas, moral,
    jogos: [...s.jogos, j],
    placar: { ...s.placar, [j.vencedor]: s.placar[j.vencedor] + 1 },
  }
}
