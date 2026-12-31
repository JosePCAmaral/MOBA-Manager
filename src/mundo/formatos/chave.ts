import type { ConfigFase, Formato, Serie, SerieNova } from './formato'
import { dividirEmGrupos, intercalar } from './grupos'

/** De onde vem um time: da ordem de entrada (a partir de 1) ou de uma série da chave. */
type Origem = { cabeca: number } | { vencedorDe: string } | { perdedorDe: string }
interface Confronto {
  id: string
  chave: 'superior' | 'inferior' | 'final'
  rodada: number
  /** Posição no desenho da chave. */
  coluna: number
  linha: number
  de: [Origem, Origem]
}

/** Uma série no desenho da chave. Os times são nulos enquanto não estão definidos. */
export interface CasaDaChave {
  /** O id da série, mesmo antes de ela existir. */
  id: string
  grupo: number
  chave: Confronto['chave']
  coluna: number
  linha: number
  a: string | null
  b: string | null
}

/** Lê "1", "vU1" ou "pU1": cabeça de chave, vencedor ou perdedor. */
function lerOrigem(texto: string): Origem {
  const id = texto.slice(1)
  return texto.startsWith('v') ? { vencedorDe: id } : texto.startsWith('p') ? { perdedorDe: id } : { cabeca: Number(texto) }
}

/** Cada linha é uma rodada, com séries no formato "id:origem-origem". U é a chave superior, L, a inferior, e F, a final. */
function lerTabela(rodadas: string[]): Confronto[] {
  const colunas = { superior: 0, inferior: 0, final: 0 }
  return rodadas.flatMap((texto, i) => {
    const linhas = { superior: 0, inferior: 0, final: 0 }
    const daRodada = texto.split(' ').map((item): Confronto => {
      const [id, de] = item.split(':') as [string, string]
      const [x, y] = de.split('-') as [string, string]
      const chave = id[0] === 'U' ? 'superior' : id[0] === 'L' ? 'inferior' : 'final'
      return { id, chave, rodada: i + 1, coluna: colunas[chave], linha: linhas[chave]++, de: [lerOrigem(x), lerOrigem(y)] }
    })
    for (const chave of new Set(daRodada.map((c) => c.chave))) colunas[chave]++
    return daRodada
  })
}

/** Quem cai da superior cruza com a outra metade da chave, para não repetir logo o mesmo confronto. */
const DUPLAS: Record<number, Confronto[]> = {
  4: lerTabela(['U1:1-4 U2:2-3', 'U3:vU1-vU2 L1:pU1-pU2', 'L2:pU3-vL1', 'F:vU3-vL2']),
  6: lerTabela(['U1:1-4 U2:2-3', 'U3:vU1-vU2 L1:pU1-5 L2:pU2-6', 'L3:vL1-vL2', 'L4:pU3-vL3', 'F:vU3-vL4']),
  8: lerTabela([
    'U1:1-8 U2:4-5 U3:2-7 U4:3-6',
    'U5:vU1-vU2 U6:vU3-vU4 L1:pU1-pU2 L2:pU3-pU4',
    'L3:pU6-vL1 L4:pU5-vL2',
    'U7:vU5-vU6 L5:vL3-vL4',
    'L6:pU7-vL5',
    'F:vU7-vL6',
  ]),
}
const SIMPLES: Record<number, Confronto[]> = Object.fromEntries([2, 4, 8, 16].map((n) => [n, lerTabela(tabelaSimples(n))]))

/** Os cabeças se espalham pela chave: 1 e 2 só podem se cruzar na final. */
function tabelaSimples(n: number): string[] {
  let vagas = [1, 2]
  // 1 e 2 viram 1, 4, 2, 3, que viram 1, 8, 4, 5, 2, 7, 3, 6.
  while (vagas.length < n) vagas = vagas.flatMap((v) => [v, vagas.length * 2 + 1 - v])
  const rodadas: string[] = []
  let numero = 1
  let atual = Array.from({ length: n / 2 }, (_, i) => `${vagas[2 * i]}-${vagas[2 * i + 1]}`)
  while (atual.length > 0) {
    const ids = atual.map(() => (atual.length === 1 ? 'F' : `U${numero++}`))
    rodadas.push(atual.map((de, i) => `${ids[i]}:${de}`).join(' '))
    atual = Array.from({ length: Math.floor(ids.length / 2) }, (_, i) => `v${ids[2 * i]}-v${ids[2 * i + 1]}`)
  }
  return rodadas
}

function tabelaDe(n: number, c: ConfigFase): Confronto[] {
  if (c.tipo === 'eliminacao') {
    const tabela = SIMPLES[n]
    if (!tabela) throw new Error(`A eliminação simples aceita 2, 4, 8 ou 16 times por grupo, e há ${n}.`)
    return tabela
  }
  const tabela = DUPLAS[n]
  if (!tabela) throw new Error(`A eliminação dupla aceita 4, 6 ou 8 times por grupo, e há ${n}.`)
  // Com duas vagas por grupo, os dois que restam já estão classificados.
  return c.avancam / c.grupos >= 2 ? tabela.filter((x) => x.chave !== 'final') : tabela
}

const idNoGrupo = (grupo: number, id: string) => `g${grupo + 1}${id}`

function resolver(o: Origem, times: string[], grupo: number, series: Map<string, Serie>): string | null {
  if ('cabeca' in o) return times[o.cabeca - 1]!
  const s = series.get(idNoGrupo(grupo, 'vencedorDe' in o ? o.vencedorDe : o.perdedorDe))
  if (!s?.resultado) return null
  const venceuA = s.resultado.vencedor === 'a'
  return 'vencedorDe' in o === venceuA ? s.a : s.b
}

export function desenharChave(times: string[], feitas: Serie[], c: ConfigFase): CasaDaChave[] {
  const series = new Map(feitas.map((s) => [s.id, s]))
  return dividirEmGrupos(times, c.grupos).flatMap((g, grupo) => tabelaDe(g.length, c).map((x): CasaDaChave => {
    let [a, b] = x.de.map((o) => resolver(o, g, grupo, series)) as [string | null, string | null]
    // A preferência é de quem entrou melhor. Na final da dupla, é de quem veio da superior.
    const daSuperior = c.tipo === 'eliminacao_dupla' && x.chave === 'final'
    if (a && b && !daSuperior && g.indexOf(b) < g.indexOf(a)) [a, b] = [b, a]
    return { id: idNoGrupo(grupo, x.id), grupo, chave: x.chave, coluna: x.coluna, linha: x.linha, a, b }
  }))
}

/** Quem cai mais tarde fica à frente. Empate segue a ordem de entrada. */
function classificarGrupo(times: string[], series: Serie[]): string[] {
  const caiuEm = (t: string) => {
    const ultima = series.filter((s) => s.a === t || s.b === t).reduce((x, y) => (y.rodada > x.rodada ? y : x))
    const venceu = (ultima.resultado!.vencedor === 'a' ? ultima.a : ultima.b) === t
    return venceu ? Infinity : ultima.rodada
  }
  const derrotas = (t: string) => series.filter((s) => (s.resultado!.vencedor === 'a' ? s.b : s.a) === t).length
  const notas = new Map(times.map((t) => [t, { rodada: caiuEm(t), derrotas: derrotas(t) }]))
  return [...times].sort((x, y) => {
    const [nx, ny] = [notas.get(x)!, notas.get(y)!]
    if (nx.rodada !== ny.rodada) return ny.rodada > nx.rodada ? 1 : -1
    // Só sobra mais de um invicto na última série quando a fase para antes da final.
    return nx.rodada === Infinity ? nx.derrotas - ny.derrotas : times.indexOf(x) - times.indexOf(y)
  })
}

/** Eliminação simples e dupla: uma tabela fixa por tamanho, que se preenche com os resultados. */
export const chave: Formato = {
  rodadas: (times, c) => Math.max(...dividirEmGrupos(times, c.grupos).flatMap((g) => tabelaDe(g.length, c).map((x) => x.rodada))),
  proximas(times, feitas, c) {
    const existem = new Set(feitas.map((s) => s.id))
    const rodadaDe = new Map(dividirEmGrupos(times, c.grupos).flatMap((g, i) => tabelaDe(g.length, c).map((x) => [idNoGrupo(i, x.id), x.rodada])))
    const casas = desenharChave(times, feitas, c)
    return casas.flatMap(({ id, grupo, a, b }): SerieNova[] => {
      if (!a || !b || existem.has(id)) return []
      const rodada = rodadaDe.get(id)!
      const daRodada = casas.filter((x) => rodadaDe.get(x.id) === rodada)
      return [{
        id, rodada, grupo, a, b, decisiva: false,
        lugar: { numero: daRodada.findIndex((x) => x.id === id), total: daRodada.length },
      }]
    })
  },
  classificar: (times, feitas, c) =>
    intercalar(dividirEmGrupos(times, c.grupos).map((g, i) => classificarGrupo(g, feitas.filter((s) => s.grupo === i)))),
}
