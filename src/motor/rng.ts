/** Acaso com semente. O estado é um objeto simples, para poder ser salvo em JSON. */
export interface Rng {
  estado: number
}

/** Transforma o texto da semente em um inteiro de 32 bits (FNV-1a). */
export function criarRng(semente: string): Rng {
  let h = 0x811c9dc5
  for (let i = 0; i < semente.length; i++) {
    h ^= semente.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return { estado: h >>> 0 }
}

/** Número em [0, 1). Avança o estado (mulberry32). */
export function sortear(r: Rng): number {
  r.estado = (r.estado + 0x6d2b79f5) >>> 0
  let t = r.estado
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function sortearEntre(r: Rng, min: number, max: number): number {
  return min + sortear(r) * (max - min)
}

/** Distribuição normal (Box-Muller). Sempre consome dois sorteios. */
export function sortearNormal(r: Rng, media: number, desvio: number): number {
  const u = 1 - sortear(r)
  const v = sortear(r)
  return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** Escolhe um item com chance proporcional ao peso. Se todos os pesos forem zero, escolhe por igual. */
export function escolherPeso<T>(r: Rng, itens: T[], peso: (t: T) => number): T {
  if (itens.length === 0) throw new Error('Não há itens para escolher.')
  const pesos = itens.map((t) => Math.max(0, peso(t)))
  const total = pesos.reduce((s, p) => s + p, 0)
  const sorteio = sortear(r)
  if (total <= 0) return itens[Math.floor(sorteio * itens.length)]!
  let resto = sorteio * total
  for (let i = 0; i < itens.length; i++) {
    resto -= pesos[i]!
    if (resto < 0) return itens[i]!
  }
  return itens[pesos.findLastIndex((p) => p > 0)]!
}
