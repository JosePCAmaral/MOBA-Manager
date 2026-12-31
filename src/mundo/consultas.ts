import type { Mundo } from '../tipos'
import type { Carreira, EnderecoFase } from './carreira'
import { montarTabela, type LinhaTabela } from './classificacao'
import type { Serie } from './formatos/formato'
import { dividirEmGrupos } from './formatos/grupos'
import { configDaFase, type EstadoFase, type Temporada } from './temporada'

/** A tabela de cada grupo da fase, do primeiro ao último. Nula em chaves, que não têm tabela. */
export function tabelaDaFase(mundo: Mundo, t: Temporada, e: EnderecoFase): LinhaTabela[][] | null {
  const competicao = mundo.competicoes.find((c) => c.id === e.competicaoId)!
  const fase = competicao.fases.find((f) => f.id === e.faseId)!
  const estado = estadoDaFase(t, e)
  if (!estado || (fase.tipo !== 'todosContraTodos' && fase.tipo !== 'suico')) return null
  const { semente } = configDaFase(mundo, t, competicao, fase)
  const grupos = fase.tipo === 'todosContraTodos' ? dividirEmGrupos(estado.times, fase.grupos) : [estado.times]
  return grupos.map((times, i) => montarTabela(times, estado.series.filter((s) => s.grupo === i), semente))
}

export const estadoDaFase = (t: Temporada, e: EnderecoFase): EstadoFase | undefined =>
  t.competicoes[e.competicaoId]?.fases.find((f) => f.faseId === e.faseId)

const inicio = (series: Serie[]) => Math.min(...series.map((s) => s.dia))

/** A fase em que meu time está: a primeira ainda em disputa ou, sem nenhuma, a última que ele jogou. */
export function minhaFase(c: Carreira): EnderecoFase | null {
  const minhas = Object.entries(c.temporada.competicoes)
    .flatMap(([competicaoId, x]) => x.fases.map((f) => ({ competicaoId, f })))
    .filter(({ f }) => f.series.length > 0 && f.times.includes(c.timeId))
    .sort((x, y) => inicio(x.f.series) - inicio(y.f.series))
  const atual = minhas.find(({ f }) => !f.classificacao) ?? minhas.at(-1)
  return atual ? { competicaoId: atual.competicaoId, faseId: atual.f.faseId } : null
}

/** Em que lugar o time terminou a competição, a partir de 1. Nulo se ela não acabou ou se ele não jogou. */
export function colocacao(t: Temporada, competicaoId: string, timeId: string): number | null {
  const lugar = t.competicoes[competicaoId]?.classificacao?.indexOf(timeId) ?? -1
  return lugar < 0 ? null : lugar + 1
}
