import type { Atributo, CategoriaBase, Jogador, Posicao } from '../tipos'
import type { Temporada } from './temporada'
import type { Foco } from './vestiario'

export interface NumerosSoloQ {
  pontos: number
  jogos: number
  vitorias: number
  abates: number
  mortes: number
  assistencias: number
  campeoes: Record<string, { jogos: number; vitorias: number }>
}

/** Quem ainda não está no elenco principal de ninguém. Na soloQ, `timeId` é vazio. */
export interface Jovem extends Jogador {
  categoria: CategoriaBase | 'soloq'
  progresso: Partial<Record<Atributo, number>>
  foco: Foco
  jogosNaSemana: number
  /** 0 a 1 */
  observado: number
  soloq: NumerosSoloQ
}

export interface Base {
  jovens: Jovem[]
  /** timeId -> se cada categoria existe. Só times de tier 1. */
  times: Record<string, Record<CategoriaBase, boolean>>
  temporadas: Record<CategoriaBase, Temporada>
  /** Ids dos jovens que o olheiro acompanha. */
  observando: string[]
  /** O que mudou na minha base na última virada do ano. */
  relatorio: { jovemId: string; nick: string; texto: 'subiu' | 'saiu' | 'assinou' }[]
}

export interface Aposentado { jogadorId: string; nick: string; posicao: Posicao; timeId: string; idade: number; over: number; temporada: number }
