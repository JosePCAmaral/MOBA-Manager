import type { ResumoSerie } from '../simularSerie'
import { chave } from './chave'
import { suico } from './suico'
import { todosContraTodos } from './todos'

export type TipoFase = 'todos_contra_todos' | 'suico' | 'eliminacao' | 'eliminacao_dupla'

export interface Serie {
  /** Único dentro da fase. */
  id: string
  /** A partir de 1. */
  rodada: number
  grupo: number
  a: string
  b: string
  /** No suíço, quando um dos times pode se classificar ou cair. */
  decisiva: boolean
  /** Qual é, entre as séries da rodada, a partir de 0. Serve para espalhar a rodada pelos dias. */
  lugar: { numero: number; total: number }
  /** Dia do ano, a partir de 0. */
  dia: number
  resultado?: ResumoSerie
}
export type SerieNova = Omit<Serie, 'dia' | 'resultado'>

export interface ConfigFase {
  tipo: TipoFase
  grupos: number
  /** Quantos passam no total, somando os grupos. */
  avancam: number
  semente: string
  /** timeId -> regiaoId */
  regioes: Record<string, string>
}

/** Como uma fase se desenrola. `times` vem na ordem das vagas: o primeiro é o cabeça de chave. */
export interface Formato {
  rodadas(times: string[], c: ConfigFase): number
  /** As séries que já dá para definir e ainda não estão em `feitas`. Vazio se é preciso esperar resultados ou se a fase acabou. */
  proximas(times: string[], feitas: Serie[], c: ConfigFase): SerieNova[]
  /** Do primeiro ao último, com a fase encerrada. */
  classificar(times: string[], feitas: Serie[], c: ConfigFase): string[]
}

export const FORMATOS: Record<TipoFase, Formato> = {
  todos_contra_todos: todosContraTodos,
  suico,
  eliminacao: chave,
  eliminacao_dupla: chave,
}
