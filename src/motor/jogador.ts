import { ATRIBUTOS, type Jogador } from '../tipos'
import { NIVEIS_MAESTRIA, PESOS_OVER } from './constantes'

const limitar = (v: number) => Math.min(99, Math.max(1, v))

export function calcularOver(j: Pick<Jogador, 'posicao' | 'atributos'>): number {
  const pesos = PESOS_OVER[j.posicao]
  return Math.round(ATRIBUTOS.reduce((s, a) => s + j.atributos[a] * pesos[a], 0) / 100)
}

/** Sobe ou desce todos os atributos juntos até o over chegar ao alvo. O perfil do jogador é mantido. */
export function ajustarOver(j: Jogador, alvo: number): Jogador {
  const destino = limitar(Math.round(alvo))
  const novo = { ...j, atributos: { ...j.atributos } }
  let over = calcularOver(novo)
  while (over !== destino) {
    const passo = over < destino ? 1 : -1
    for (const a of ATRIBUTOS) novo.atributos[a] = limitar(novo.atributos[a] + passo)
    over = calcularOver(novo)
  }
  return novo
}

export function nivelMaestria(valor: number) {
  return NIVEIS_MAESTRIA.find((n) => valor >= n.minimo) ?? NIVEIS_MAESTRIA[NIVEIS_MAESTRIA.length - 1]!
}

export function multiplicadorMaestria(valor: number): number {
  return nivelMaestria(valor).multiplicador
}
