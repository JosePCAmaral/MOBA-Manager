import { embaralhar } from '../sorteio'
import type { Formato, Serie } from './formato'

interface Campanha { vitorias: number; derrotas: number; saldo: number; rivais: Set<string> }

/** Quantas vitórias classificam e quantas derrotas eliminam: 2 com 8 times, 3 com 16. */
export function limite(times: string[]): number {
  if (times.length !== 8 && times.length !== 16) throw new Error(`A fase suíça aceita 8 ou 16 times, e há ${times.length}.`)
  return times.length === 8 ? 2 : 3
}

function campanhas(times: string[], feitas: Serie[]): Map<string, Campanha> {
  const mapa = new Map(times.map((t) => [t, { vitorias: 0, derrotas: 0, saldo: 0, rivais: new Set<string>() }]))
  for (const s of feitas) {
    if (!s.resultado) continue
    const { placar, vencedor } = s.resultado
    for (const [eu, lado, rival, outro] of [[s.a, 'a', s.b, 'b'], [s.b, 'b', s.a, 'a']] as const) {
      const c = mapa.get(eu)!
      if (vencedor === lado) c.vitorias++
      else c.derrotas++
      c.saldo += placar[lado] - placar[outro]
      c.rivais.add(rival)
    }
  }
  return mapa
}

/** Junta os times dois a dois sem usar pares proibidos, ou devolve null se não houver como. */
function parear(times: string[], pode: (a: string, b: string) => boolean): [string, string][] | null {
  const [primeiro, ...resto] = times
  if (primeiro === undefined) return []
  for (const rival of resto) {
    if (!pode(primeiro, rival)) continue
    const demais = parear(resto.filter((t) => t !== rival), pode)
    if (demais) return [[primeiro, rival], ...demais]
  }
  return null
}

/** Tenta cumprir a primeira regra; se for impossível, a seguinte; no fim, vale qualquer par. */
function sortearPares(times: string[], semente: string, regras: ((a: string, b: string) => boolean)[]): [string, string][] {
  const ordem = embaralhar(times, semente)
  for (const pode of [...regras, () => true]) {
    const pares = parear(ordem, pode)
    if (pares) return pares
  }
  throw new Error('A fase suíça precisa de um número par de times em cada campanha.')
}

export const suico: Formato = {
  rodadas: (times) => 2 * limite(times) - 1,
  proximas(times, feitas, c) {
    const precisa = limite(times)
    if (feitas.some((s) => !s.resultado)) return []
    const rodada = Math.max(0, ...feitas.map((s) => s.rodada)) + 1
    const mapa = campanhas(times, feitas)
    const vivos = times.filter((t) => mapa.get(t)!.vitorias < precisa && mapa.get(t)!.derrotas < precisa)
    const outraRegiao = (a: string, b: string) => c.regioes[a] === undefined || c.regioes[a] !== c.regioes[b]
    // Quatro potes pela ordem de entrada: o 1º enfrenta o 4º, e o 2º, o 3º.
    const pote = (t: string) => Math.floor((times.indexOf(t) * 4) / times.length)
    const potesOpostos = (a: string, b: string) => pote(a) + pote(b) === 3
    const inedito = (a: string, b: string) => !mapa.get(a)!.rivais.has(b)
    const regras = rodada === 1 ? [(a: string, b: string) => potesOpostos(a, b) && outraRegiao(a, b), outraRegiao, potesOpostos] : [inedito]

    const series: { a: string; b: string; decisiva: boolean }[] = []
    for (let vitorias = precisa - 1; vitorias >= 0; vitorias--) {
      // Na mesma rodada, mesmas vitórias querem dizer mesma campanha.
      const iguais = vivos.filter((t) => mapa.get(t)!.vitorias === vitorias)
      if (iguais.length === 0) continue
      const decisiva = vitorias === precisa - 1 || rodada - 1 - vitorias === precisa - 1
      for (const par of sortearPares(iguais, `${c.semente}:rodada${rodada}:${vitorias}`, regras)) {
        const [a, b] = par.sort((x, y) => times.indexOf(x) - times.indexOf(y)) as [string, string]
        series.push({ a, b, decisiva })
      }
    }
    return series.map((s, i) => ({ ...s, id: `r${rodada}s${i + 1}`, rodada, grupo: 0, lugar: { numero: i, total: series.length } }))
  },
  classificar(times, feitas) {
    const mapa = campanhas(times, feitas)
    return [...times].sort((x, y) => {
      const [cx, cy] = [mapa.get(x)!, mapa.get(y)!]
      return cy.vitorias - cx.vitorias || cx.derrotas - cy.derrotas || cy.saldo - cx.saldo || times.indexOf(x) - times.indexOf(y)
    })
  },
}
