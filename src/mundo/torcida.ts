import { FINANCAS } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { POSICOES, type Jogador, type Time } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { overDaEscalacao } from './desempenho'
import { comFinancas } from './financas'
import { encerradasNaSemana } from './receitas'
import { semanaAbsoluta, seriesDoDia } from './temporada'
import { escalarNaCarreira } from './vestiario'

export type MotivoDaTorcida = 'vitorias' | 'derrotas' | 'etapa' | 'torneio' | 'chegada' | 'saida' | 'evento' | 'tempo'
/** `nick`: de quem chegou ou saiu. */
export interface Motivo { tipo: MotivoDaTorcida; aprovacao: number; nick?: string }

const { torcida: T } = FINANCAS
const limitar = (x: number, de: number, ate: number) => Math.min(ate, Math.max(de, x))
const meuTime = (c: Carreira) => c.mundo.times.find((t) => t.id === c.timeId)!

export const fasIniciais = (t: Time): number => t.fas ?? Math.max(1, Math.round(T.iniciais.fas * (t.orcamento / 1e6) ** T.iniciais.expoente))

/** Quantos fãs a mais: uma parte dos de hoje, que perde força quando o time já cresceu muito. */
export function somarFas(c: Carreira, parte: number): number {
  const { fas } = c.financas!
  const iniciais = fasIniciais(meuTime(c))
  const teto = T.teto * iniciais
  return Math.round(limitar(fas + fas * parte * (parte > 0 ? Math.max(0, 1 - fas / teto) : 1), T.minimo * iniciais, teto))
}
export const mudarTorcida = (c: Carreira, aprovacao: number, fas: number): Carreira =>
  comFinancas(c, { aprovacao: limitar(c.financas!.aprovacao + aprovacao, 0, 100), fas: somarFas(c, fas) })

/** O melhor de cada posição, em média, nos times da minha liga. */
function mediaDaLiga(c: Carreira): number {
  const { ligaId } = meuTime(c)
  const daLiga = new Set(c.mundo.times.filter((t) => t.ligaId === ligaId).map((t) => t.id))
  const melhores = new Map<string, number>()
  for (const j of c.mundo.jogadores) if (daLiga.has(j.timeId)) melhores.set(`${j.timeId} ${j.posicao}`, Math.max(melhores.get(`${j.timeId} ${j.posicao}`) ?? 0, calcularOver(j)))
  return [...melhores.values()].reduce((s, x) => s + x, 0) / (daLiga.size * POSICOES.length)
}

/** Os titulares que a torcida mais admira. */
export function idolosDe(c: Carreira): string[] {
  const nivel = mediaDaLiga(c) + T.idolos.acimaDaLiga
  return Object.values(escalarNaCarreira(c, c.timeId).jogadores).filter((j) => calcularOver(j) >= nivel)
    .sort((a, b) => calcularOver(b) - calcularOver(a) || (a.id < b.id ? -1 : 1)).slice(0, T.idolos.maximo).map((j) => j.id)
}

/** O fechamento de domingo: resultados, títulos e quem chegou ou saiu na semana. `c.dia` já é a segunda-feira. */
export function seguirTorcida(c: Carreira): Carreira {
  const f = c.financas!
  const semana = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  const motivos: Motivo[] = []
  let fas = 0

  const over = new Map<string, number>()
  const forca = (id: string) => over.get(id) ?? over.set(id, overDaEscalacao(escalarNaCarreira(c, id))).get(id)!
  const soma = { vitorias: 0, derrotas: 0 }
  for (let dia = c.dia - DIAS_DA_SEMANA; dia < c.dia; dia++) {
    for (const { serie: s } of seriesDoDia(c.temporada, dia)) {
      if (!s.resultado || (s.a !== c.timeId && s.b !== c.timeId)) continue
      const venci = (s.resultado.vencedor === 'a') === (s.a === c.timeId)
      const diferenca = forca(c.timeId) - forca(s.a === c.timeId ? s.b : s.a)
      const esperado = limitar(1 / (1 + 10 ** (-diferenca / T.escalaDoOver)), T.esperado.de, T.esperado.ate)
      soma[venci ? 'vitorias' : 'derrotas'] += T.porSerie * ((venci ? 1 : 0) - esperado)
    }
  }
  for (const tipo of ['vitorias', 'derrotas'] as const) if (soma[tipo] !== 0) motivos.push({ tipo, aprovacao: soma[tipo] })

  for (const x of encerradasNaSemana(c)) {
    if (c.temporada.competicoes[x.id]!.classificacao![0] !== c.timeId) continue
    const tipo = x.ligaId === undefined ? 'torneio' : 'etapa'
    motivos.push({ tipo, aprovacao: T.titulo[tipo].aprovacao })
    fas += T.titulo[tipo].fas
  }

  // Um negócio do próprio domingo já tem a semana seguinte, e conta no outro domingo.
  const daSemana = c.mercado.movimentos.filter((m) => m.semana === semana)
  const chegaram = daSemana.filter((m) => m.para === c.timeId)
  const nivel = chegaram.length > 0 ? mediaDaLiga(c) + T.idolos.acimaDaLiga : 0
  const ehGrande = (j: Jogador | undefined) => j !== undefined && calcularOver(j) >= nivel
  for (const m of chegaram) {
    if (!ehGrande(c.mundo.jogadores.find((j) => j.id === m.jogadorId))) continue
    motivos.push({ tipo: 'chegada', aprovacao: T.chegada.aprovacao, nick: m.nick })
    fas += T.chegada.fas
  }
  for (const m of daSemana) {
    if (m.de !== c.timeId || !f.idolos.includes(m.jogadorId)) continue
    motivos.push({ tipo: 'saida', aprovacao: T.saida.aprovacao, nick: m.nick })
    fas += T.saida.fas
  }

  const volta = (T.aprovacaoInicial - f.aprovacao) * T.esquecido
  if (Math.abs(volta) > 0.05) motivos.push({ tipo: 'tempo', aprovacao: volta })
  const aprovacao = limitar(f.aprovacao + volta + motivos.reduce((s, m) => s + (m.tipo === 'tempo' ? 0 : m.aprovacao), 0), 0, 100)
  return comFinancas(c, {
    aprovacao, fas: somarFas(c, fas + T.porSemana * (aprovacao - 50) / 50), idolos: idolosDe(c),
    motivos: motivos.sort((a, b) => Math.abs(b.aprovacao) - Math.abs(a.aprovacao)),
  })
}
