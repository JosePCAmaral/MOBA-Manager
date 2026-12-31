import type { Atributo, Posicao } from '../tipos'

/** Todos os números de balanceamento do motor ficam neste arquivo. */

/** Peso de cada atributo no over, em %. Cada linha soma 100. */
export const PESOS_OVER: Record<Posicao, Record<Atributo, number>> = {
  topo: { rota: 20, farm: 14, mecanica: 16, teamfight: 14, macro: 12, comunicacao: 8, consistencia: 8, pressao: 8 },
  cacador: { rota: 6, farm: 8, mecanica: 14, teamfight: 16, macro: 24, comunicacao: 16, consistencia: 8, pressao: 8 },
  meio: { rota: 16, farm: 14, mecanica: 20, teamfight: 14, macro: 12, comunicacao: 8, consistencia: 8, pressao: 8 },
  atirador: { rota: 14, farm: 20, mecanica: 18, teamfight: 20, macro: 6, comunicacao: 6, consistencia: 8, pressao: 8 },
  suporte: { rota: 12, farm: 2, mecanica: 12, teamfight: 18, macro: 20, comunicacao: 20, consistencia: 8, pressao: 8 },
}

/** Desempenho individual por nível de maestria, do maior para o menor. */
export const NIVEIS_MAESTRIA = [
  { nome: 'Main', minimo: 90, multiplicador: 1 },
  { nome: 'Confortável', minimo: 70, multiplicador: 0.95 },
  { nome: 'Treinado', minimo: 40, multiplicador: 0.88 },
  { nome: 'Improvisado', minimo: 0, multiplicador: 0.75 },
] as const

/** Quanto cada parte do draft pode pesar na força do time. */
export const DRAFT = {
  limiteTotal: 0.08,
  vantagemPlano: 0.03,
  limiteRotas: 0.02,
  /** Por ponto de diferença na força do início, em cada rota. */
  rotaPorPonto: 0.0007,
  rotaPorClasse: 0.003,
  limiteSinergia: 0.03,
  sinergiaFuncoes: 0.01,
  /** Média do time a partir da qual uma função é considerada forte. */
  funcaoForte: 5.5,
  danoUnico: -0.02,
  semResistencia: -0.01,
  semIniciacao: -0.01,
  /** Um campeão com este valor já cobre a função. */
  funcaoCoberta: 6,
} as const
