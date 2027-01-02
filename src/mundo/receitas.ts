import { FINANCAS } from '../motor/constantes'
import type { Competicao, Mundo } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { colocacao, ligaTemJogos } from './consultas'
import { lancar } from './financas'

const somar = (v: number[]) => v.reduce((s, x) => s + x, 0)
const media = (v: number[]) => (v.length > 0 ? somar(v) / v.length : 0)
const meuTime = (c: Carreira) => c.mundo.times.find((t) => t.id === c.timeId)
export const temEtapas = (mundo: Mundo, ligaId: string) => mundo.competicoes.some((x) => x.ligaId === ligaId)

/** O que a liga paga por ano. Sem etapas, não há prêmio de etapa, e a cota é maior. */
export function cotaAnual(c: Carreira): number {
  const time = meuTime(c)
  return time ? Math.round(FINANCAS.cota[temEtapas(c.mundo, time.ligaId) ? 'normal' : 'semEtapas'] * time.orcamento) : 0
}

function bolsaDe(mundo: Mundo, comp: Competicao): number {
  if (comp.ligaId !== undefined) {
    const etapas = mundo.competicoes.filter((x) => x.ligaId === comp.ligaId).length
    return (FINANCAS.bolsaDasEtapas * somar(mundo.times.filter((t) => t.ligaId === comp.ligaId).map((t) => t.orcamento))) / etapas
  }
  const fortes = new Set(mundo.ligas.filter((l) => l.tier === 1 && ligaTemJogos(mundo, l.id)).map((l) => l.id))
  const maior = Math.max(...mundo.competicoes.filter((x) => x.ligaId === undefined).map((x) => x.pontos[0] ?? 0))
  return maior > 0 ? FINANCAS.bolsaDoTorneio * media(mundo.times.filter((t) => fortes.has(t.ligaId)).map((t) => t.orcamento)) * ((comp.pontos[0] ?? 0) / maior) : 0
}

/** O prêmio de cada colocação. Sem a coluna na planilha, uma bolsa repartida como os pontos do ranking. */
export function premiosDa(mundo: Mundo, comp: Competicao, participantes: number): number[] {
  const lugares = Array.from({ length: participantes }, (_, i) => i)
  if (comp.premios) return lugares.map((i) => comp.premios![i] ?? 0)
  const pontos = lugares.map((i) => comp.pontos[i] ?? 0)
  const total = somar(pontos)
  const bolsa = total > 0 ? bolsaDe(mundo, comp) : 0
  return pontos.map((p) => (total > 0 ? Math.round((bolsa * p) / total) : 0))
}

/** Por ano. */
export function salarioDaStaff(mundo: Mundo, qualidade: number, ligaId: string): number {
  const { parte, qualidade: referencia, dobraA } = FINANCAS.staff
  return Math.round(parte * media(mundo.times.filter((t) => t.ligaId === ligaId).map((t) => t.orcamento)) * 2 ** ((qualidade - referencia) / dobraA))
}
export function custoDaStaff(c: Carreira): number {
  const time = meuTime(c)
  return time ? somar(c.mundo.staff.filter((s) => s.timeId === time.id).map((s) => salarioDaStaff(c.mundo, s.qualidade, time.ligaId))) : 0
}

/** As competições que terminaram na semana que acaba de fechar. `c.dia` já é o dia seguinte ao domingo. */
export const encerradasNaSemana = (c: Carreira): Competicao[] => c.mundo.competicoes.filter((x) => {
  const estado = c.temporada.competicoes[x.id]
  if (!estado?.classificacao) return false
  const ultimo = Math.max(...estado.fases.flatMap((f) => f.series.map((s) => s.dia)))
  return ultimo >= c.dia - DIAS_DA_SEMANA && ultimo < c.dia
})

export function pagarPremios(c: Carreira): Carreira {
  for (const x of encerradasNaSemana(c)) {
    const lugar = colocacao(c.temporada, x.id, c.timeId)
    if (lugar !== null) c = lancar(c, 'premios', premiosDa(c.mundo, x, c.temporada.competicoes[x.id]!.classificacao!.length)[lugar - 1]!)
  }
  return c
}
