import type { Serie } from './formatos/formato'
import { embaralhar } from './sorteio'

export interface LinhaTabela {
  timeId: string
  vitorias: number
  derrotas: number
  jogosGanhos: number
  jogosPerdidos: number
  /** Média de minutos dos jogos vencidos. */
  minutosPorVitoria: number | null
}

function somar(timeId: string, series: Serie[]): LinhaTabela {
  const l: LinhaTabela = { timeId, vitorias: 0, derrotas: 0, jogosGanhos: 0, jogosPerdidos: 0, minutosPorVitoria: null }
  let minutos = 0
  for (const s of series) {
    if (!s.resultado || (s.a !== timeId && s.b !== timeId)) continue
    const [eu, rival] = s.a === timeId ? (['a', 'b'] as const) : (['b', 'a'] as const)
    if (s.resultado.vencedor === eu) l.vitorias++
    else l.derrotas++
    l.jogosGanhos += s.resultado.placar[eu]
    l.jogosPerdidos += s.resultado.placar[rival]
    for (const j of s.resultado.jogos) if (j.vencedor === eu) minutos += j.minutos
  }
  if (l.jogosGanhos > 0) l.minutosPorVitoria = minutos / l.jogosGanhos
  return l
}

/** Separa em blocos de mesma nota, da maior para a menor. */
function separar<T>(itens: T[], nota: (x: T) => number): T[][] {
  const blocos = new Map<number, T[]>()
  for (const x of itens) {
    const n = nota(x)
    blocos.set(n, [...(blocos.get(n) ?? []), x])
  }
  return [...blocos].sort(([x], [y]) => (x === y ? 0 : y > x ? 1 : -1)).map(([, bloco]) => bloco)
}

/** Confronto direto, saldo de jogos, tempo de vitória e sorteio. Quando um critério separa parte dos empatados, os demais recomeçam. */
function desempatar(linhas: LinhaTabela[], series: Serie[], semente: string): LinhaTabela[] {
  if (linhas.length < 2) return linhas
  const ids = new Set(linhas.map((l) => l.timeId))
  const entreEles = series.filter((s) => ids.has(s.a) && ids.has(s.b))
  const criterios: ((l: LinhaTabela) => number)[] = [
    (l) => somar(l.timeId, entreEles).vitorias,
    (l) => l.jogosGanhos - l.jogosPerdidos,
    (l) => -(l.minutosPorVitoria ?? Infinity),
  ]
  for (const criterio of criterios) {
    const blocos = separar(linhas, criterio)
    if (blocos.length > 1) return blocos.flatMap((b) => desempatar(b, series, semente))
  }
  const ordem = embaralhar([...ids], `${semente}:desempate`)
  return [...linhas].sort((x, y) => ordem.indexOf(x.timeId) - ordem.indexOf(y.timeId))
}

/** A classificação atual. Com o mesmo número de vitórias, quem perdeu menos fica à frente. */
export function montarTabela(times: string[], series: Serie[], semente: string): LinhaTabela[] {
  const linhas = times.map((t) => somar(t, series))
  return separar(linhas, (l) => l.vitorias)
    .flatMap((b) => separar(b, (l) => -l.derrotas))
    .flatMap((b) => desempatar(b, series, semente))
}
