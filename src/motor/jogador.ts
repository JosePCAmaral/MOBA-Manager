import { ATRIBUTOS, type Atributo, type Campeao, type Jogador } from '../tipos'
import { NIVEIS_MAESTRIA, PESOS_OVER } from './constantes'
import { criarRng, escolherPeso, sortearEntre, sortearNormal } from './rng'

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

const DESVIO_ATRIBUTOS = 6
const TAMANHO_POOL = { min: 5, max: 12 }
/** A partir deste valor o campeão conta como parte da pool. */
const MINIMO_POOL = 40

/** Cria atributos variados em torno do over. O mesmo id gera sempre o mesmo perfil. */
export function gerarAtributos(j: Pick<Jogador, 'id' | 'posicao'>, over: number): Record<Atributo, number> {
  const r = criarRng(`atributos:${j.id}`)
  const atributos = Object.fromEntries(
    ATRIBUTOS.map((a) => [a, Math.min(99, Math.max(1, Math.round(sortearNormal(r, over, DESVIO_ATRIBUTOS))))]),
  ) as Record<Atributo, number>
  return ajustarOver({ ...j, atributos } as Jogador, over).atributos
}

/** Mantém as maestrias informadas e completa os outros campeões da posição do jogador. */
export function gerarMaestrias(
  j: Pick<Jogador, 'id' | 'posicao'>,
  informadas: Record<string, number>,
  campeoes: Campeao[],
): Record<string, number> {
  const r = criarRng(`maestrias:${j.id}`)
  const maestrias = { ...informadas }
  const alvo = Math.floor(sortearEntre(r, TAMANHO_POOL.min, TAMANHO_POOL.max + 1))
  let restantes = campeoes.filter(
    (c) => (c.posicao === j.posicao || c.posicao2 === j.posicao) && maestrias[c.id] === undefined,
  )
  let naPool = Object.values(maestrias).filter((m) => m >= MINIMO_POOL).length
  while (naPool < alvo && restantes.length > 0) {
    // Campeões da posição principal entram na pool com mais frequência, e os difíceis, com menos.
    const escolhido = escolherPeso(r, restantes, (c) => (c.posicao === j.posicao ? 3 : 1) / c.dificuldade)
    maestrias[escolhido.id] = Math.round(sortearEntre(r, MINIMO_POOL, 88))
    restantes = restantes.filter((c) => c !== escolhido)
    naPool++
  }
  for (const c of restantes) maestrias[c.id] = Math.floor(sortearEntre(r, 0, MINIMO_POOL))
  return maestrias
}
