import type { Carreira } from './carreira'
import { FINANCAS } from '../motor/constantes'
import { orcamentoDaPlanilha, pagamentosQueFaltam, pagarSemana, receitasQueFaltam } from './contratos'
import { fazerEvento, previsaoDoEvento, type Evento, type EventoFeito } from './eventos'
import { abrirPatrocinios, patrociniosIniciais, seguirPatrocinios, type Patrocinio } from './patrocinios'
import { venderPelaDirecao } from './mercadoDaIA'
import { rendaDaSobra, semanasDoLote, vendasQueFaltam, venderNaSemana, type Lote } from './produtos'
import { pagarPremios } from './receitas'
import { semanasDoAno, semanaAbsoluta } from './temporada'
import { fasIniciais, idolosDe, seguirTorcida, type Motivo } from './torcida'

export const CATEGORIAS = ['cota', 'patrocinios', 'premios', 'eventos', 'produtos', 'vendas', 'salarios', 'staff', 'base', 'contratacoes', 'dispensas', 'organizacao'] as const
export type Categoria = (typeof CATEGORIAS)[number]
/** Receita positiva, despesa negativa. Um evento ou um produto lança custo e renda na mesma categoria. */
export type Extrato = Record<Categoria, number>

/** O dinheiro do meu time. Os outros só têm caixa. */
export interface Financas {
  /** Quantas vezes o orçamento da planilha a org tem nesta temporada. Dá o limite de salários e o do caixa. */
  crescimento: number
  extrato: Extrato
  anterior: Extrato | null
  saldoInicial: number
  /** O caixa depois de cada domingo desta temporada. */
  saldos: number[]
  fas: number
  /** 0 a 100 */
  aprovacao: number
  /** Jogadores do meu time, refeito a cada domingo. */
  idolos: string[]
  /** Por que a aprovação mudou na última semana. */
  motivos: Motivo[]
  /** Até um por espaço. */
  patrocinios: Patrocinio[]
  ofertas: Patrocinio[]
  /** espaço -> a semana da carreira em que ele ficou vazio pela última vez */
  vagoDesde: Record<number, number>
  /** O marcado. */
  evento: Evento | null
  eventosFeitos: EventoFeito[]
  /** Os à venda e os últimos encerrados. */
  lotes: Lote[]
  /** Domingos seguidos com o saldo negativo. */
  semanasNoVermelho: number
}

const extratoVazio = () => Object.fromEntries(CATEGORIAS.map((x) => [x, 0])) as Extrato

/** Com o caixa de hoje. Uma carreira antiga aberta no meio do ano começa o extrato agora. */
export function criarFinancas(c: Carreira): Carreira {
  const time = c.mundo.times.find((t) => t.id === c.timeId)!
  return patrociniosIniciais({
    ...c, financas: {
      crescimento: 1, extrato: extratoVazio(), anterior: null, saldoInicial: c.mercado.caixa[c.timeId]!, saldos: [],
      fas: fasIniciais(time), aprovacao: FINANCAS.torcida.aprovacaoInicial, idolos: idolosDe(c), motivos: [],
      patrocinios: [], ofertas: [], vagoDesde: {}, evento: null, eventosFeitos: [], lotes: [], semanasNoVermelho: 0,
    },
  })
}

export const comFinancas = (c: Carreira, parte: Partial<Financas>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })

/** O dos outros times é o da planilha; o do meu cresce com a renda. */
export const orcamentoDe = (c: Carreira, timeId: string): number =>
  Math.round((timeId === c.timeId ? c.financas?.crescimento ?? 1 : 1) * orcamentoDaPlanilha(c, timeId))

/** Muda o caixa de um time. No meu, anota no extrato: é a única forma de mexer no dinheiro dele. `valor` positivo entra. */
export function movimentar(c: Carreira, timeId: string, categoria: Categoria, valor: number): Carreira {
  if (valor === 0) return c
  const novo = { ...c, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, [timeId]: (c.mercado.caixa[timeId] ?? 0) + valor } } }
  if (timeId !== c.timeId || !c.financas) return novo
  return comFinancas(novo, { extrato: { ...c.financas.extrato, [categoria]: c.financas.extrato[categoria] + valor } })
}
export const lancar = (c: Carreira, categoria: Categoria, valor: number): Carreira => movimentar(c, c.timeId, categoria, valor)

/** O que fica bloqueado com o saldo negativo. Renovar continua valendo. */
export const noVermelho = (c: Carreira): boolean => (c.mercado.caixa[c.timeId] ?? 0) < 0
export const motivoDoSaldo = (c: Carreira): string | null => (noVermelho(c) ? 'Com o saldo negativo, a org não assume gastos novos.' : null)

/** Depois dos jogos de domingo e antes do mercado dos outros times: o que entra e sai da org nesta semana. */
export function fecharSemanaDaOrg(c: Carreira): Carreira {
  if (!c.financas) return pagarSemana(c)
  c = pagarSemana(pagarPremios(venderNaSemana(fazerEvento(seguirPatrocinios(seguirTorcida(c))))))
  const semanasNoVermelho = noVermelho(c) ? c.financas!.semanasNoVermelho + 1 : 0
  c = comFinancas(c, { semanasNoVermelho })
  if (semanasNoVermelho >= FINANCAS.vermelho.semanas) c = venderPelaDirecao(c)
  return comFinancas(c, { saldos: [...c.financas!.saldos, c.mercado.caixa[c.timeId]!] })
}

/** Segue o que entrou no ano, sem vendas de jogadores, sem subir nem cair demais. */
export function orcamentoDoAnoQueVem(c: Carreira, aReceber = 0): number {
  const { extrato: x } = c.financas!
  const { queda, subida, maximo } = FINANCAS.crescimento
  const planilha = orcamentoDaPlanilha(c, c.timeId)
  const atual = orcamentoDe(c, c.timeId)
  const receitas = x.cota + x.patrocinios + x.premios + x.eventos + x.produtos + aReceber
  return Math.round(Math.min(maximo * planilha, Math.max(planilha, Math.min(subida * atual, Math.max(queda * atual, receitas)))))
}

/** Quanto o caixa guarda na virada, no ritmo de hoje. O que passar fica com a organização. */
export const limiteDaVirada = (c: Carreira): number => orcamentoDoAnoQueVem(c, receitasQueFaltam(c))

/** O caixa no fim do ano com o que já está certo: sem prêmios, bônus nem negócios novos. */
export function previsaoDoAno(c: Carreira): { de: number; ate: number } {
  const { evento, lotes } = c.financas!
  const certo = c.mercado.caixa[c.timeId]! + pagamentosQueFaltam(c)
  const ultima = c.temporada.numero * semanasDoAno(c.mundo)
  const faixas = evento && evento.semana <= ultima ? [previsaoDoEvento(c, evento.tipo, evento.semana).renda] : []
  const faltam = Math.max(0, ultima - semanaAbsoluta(c) + 1)
  for (const l of lotes) {
    if (l.sobra !== undefined) continue
    const { de, ate } = vendasQueFaltam(c, l, faltam)
    // A sobra só vira dinheiro neste ano se o lote acabar nele.
    const renda = (n: number) => n * l.preco + (semanasDoLote(c, l) <= faltam ? rendaDaSobra(l.produto, l.quantidade - l.vendidos - n) : 0)
    faixas.push({ de: renda(de), ate: renda(ate) })
  }
  return { de: certo + faixas.reduce((s, x) => s + x.de, 0), ate: certo + faixas.reduce((s, x) => s + x.ate, 0) }
}

/** Na virada, já no ano novo: o que passa de um orçamento fica com a organização, e o extrato recomeça. */
export function fecharAnoDasFinancas(c: Carreira): Carreira {
  if (!c.financas) return c
  const planilha = orcamentoDaPlanilha(c, c.timeId)
  c = comFinancas(c, { crescimento: planilha > 0 ? orcamentoDoAnoQueVem(c) / planilha : 1 })
  c = lancar(c, 'organizacao', Math.min(0, orcamentoDe(c, c.timeId) - c.mercado.caixa[c.timeId]!))
  return abrirPatrocinios(comFinancas(c, { anterior: c.financas!.extrato, extrato: extratoVazio(), saldoInicial: c.mercado.caixa[c.timeId]!, saldos: [] }))
}
