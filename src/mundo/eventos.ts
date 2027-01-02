import { FINANCAS, TREINO } from '../motor/constantes'
import { criarRng, sortearEntre } from '../motor/rng'
import type { Carreira } from './carreira'
import { comFinancas, lancar, motivoDoSaldo } from './financas'
import { semanaAbsoluta } from './temporada'
import { mudarTorcida } from './torcida'
import { escalarNaCarreira, limitarEnergia } from './vestiario'

export const TIPOS_EVENTO = ['encontro', 'torneio', 'transmissao'] as const
export type TipoEvento = (typeof TIPOS_EVENTO)[number]
/** `semana`: desde o começo da carreira. Acontece no domingo dela. */
export interface Evento { tipo: TipoEvento; semana: number; custo: number }
/** `fas` e `aprovacao`: quanto mudaram. */
export interface EventoFeito extends Evento { renda: number; fas: number; aprovacao: number }

const { eventos: E } = FINANCAS

/** A renda esperada com os fãs e a aprovação de hoje, antes da sorte. */
function rendaEsperada(c: Carreira, tipo: TipoEvento, semana: number): number {
  const { fas, aprovacao, eventosFeitos } = c.financas!
  const { base, ganho } = FINANCAS.rendaDoEvento
  const { semanas, fator } = FINANCAS.repetirEvento
  const repetidos = eventosFeitos.filter((e) => e.tipo === tipo && e.semana > semana - semanas && e.semana < semana).length
  return fas * E[tipo].porFa * (base + (ganho * aprovacao) / 100) * fator ** repetidos
}

/** Com os fãs e a aprovação de hoje. Contém o resultado se eles não mudarem. */
export function previsaoDoEvento(c: Carreira, tipo: TipoEvento, semana: number): { custo: number; renda: { de: number; ate: number } } {
  const renda = rendaEsperada(c, tipo, semana)
  return { custo: Math.round(c.financas!.fas * E[tipo].porFa), renda: { de: Math.floor(renda * FINANCAS.sorte.de), ate: Math.ceil(renda * FINANCAS.sorte.ate) } }
}

/** As semanas em que dá para marcar hoje. */
export function semanasParaMarcar(c: Carreira): { de: number; ate: number } {
  const hoje = semanaAbsoluta(c)
  return { de: hoje + FINANCAS.antecedencia.de, ate: hoje + FINANCAS.antecedencia.ate }
}

/** O texto no lugar do botão. Nulo: pode. */
export function motivoParaNaoMarcar(c: Carreira, tipo: TipoEvento, semana: number): string | null {
  const { de, ate } = semanasParaMarcar(c)
  if (c.financas!.evento) return 'Já há um evento marcado.'
  if (!Number.isInteger(semana) || semana < de || semana > ate) return `Marque de ${FINANCAS.antecedencia.de} a ${FINANCAS.antecedencia.ate} semanas antes.`
  return motivoDoSaldo(c) ?? (previsaoDoEvento(c, tipo, semana).custo > c.mercado.caixa[c.timeId]! ? 'O caixa não cobre o custo.' : null)
}

export function marcarEvento(c: Carreira, tipo: TipoEvento, semana: number): Carreira {
  const motivo = motivoParaNaoMarcar(c, tipo, semana)
  if (motivo !== null) throw new Error(motivo)
  const { custo } = previsaoDoEvento(c, tipo, semana)
  return comFinancas(lancar(c, 'eventos', -custo), { evento: { tipo, semana, custo } })
}

/** Até a semana anterior. */
export const podeCancelar = (c: Carreira): boolean => c.financas!.evento !== null && semanaAbsoluta(c) < c.financas!.evento.semana
export const devolucaoDoEvento = (c: Carreira): number => Math.round((c.financas!.evento?.custo ?? 0) * FINANCAS.devolucao)
export function cancelarEvento(c: Carreira): Carreira {
  if (!podeCancelar(c)) throw new Error('Este evento não pode mais ser cancelado.')
  return comFinancas(lancar(c, 'eventos', devolucaoDoEvento(c)), { evento: null })
}

/** No domingo da semana marcada, depois dos jogos. */
export function fazerEvento(c: Carreira): Carreira {
  const { evento, fas, aprovacao, eventosFeitos } = c.financas!
  const fechada = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  if (!evento || evento.semana > fechada) return c
  const sorte = sortearEntre(criarRng(`${c.semente}:evento:${evento.semana}:${evento.tipo}`), FINANCAS.sorte.de, FINANCAS.sorte.ate)
  const renda = Math.round(rendaEsperada(c, evento.tipo, evento.semana) * sorte)
  const efeito = E[evento.tipo]
  c = mudarTorcida(lancar(c, 'eventos', renda), efeito.aprovacao, efeito.fas)
  const f = c.financas!
  const feito: EventoFeito = { ...evento, renda, fas: f.fas - fas, aprovacao: f.aprovacao - aprovacao }
  c = comFinancas(c, {
    evento: null, eventosFeitos: [...eventosFeitos, feito].slice(-FINANCAS.lembrados),
    motivos: efeito.aprovacao !== 0 ? [...f.motivos, { tipo: 'evento' as const, aprovacao: feito.aprovacao }].sort((a, b) => Math.abs(b.aprovacao) - Math.abs(a.aprovacao)) : f.motivos,
  })
  if (!efeito.cansa) return c
  const titulares = new Set(Object.values(escalarNaCarreira(c, c.timeId).jogadores).map((j) => j.id))
  const jogadores = Object.fromEntries(Object.entries(c.vestiario.jogadores).map(([id, e]) => [id, titulares.has(id) ? { ...e, energia: limitarEnergia(e.energia - TREINO.energiaDoEvento) } : e]))
  return { ...c, vestiario: { ...c.vestiario, jogadores } }
}
