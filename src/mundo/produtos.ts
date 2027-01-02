import { FINANCAS } from '../motor/constantes'
import { criarRng, sortearEntre } from '../motor/rng'
import type { Carreira } from './carreira'
import { comFinancas, lancar, motivoDoSaldo } from './financas'
import { semanaAbsoluta } from './temporada'

export const TIPOS_PRODUTO = ['camisa', 'mousepad', 'colecao'] as const
export type TipoProduto = (typeof TIPOS_PRODUTO)[number]
/** `jogadorId`: só na coleção. */
export interface Pedido { produto: TipoProduto; jogadorId?: string; quantidade: number; preco: number }

export interface Lote {
  id: number
  produto: TipoProduto
  /** Só na coleção. O nick fica guardado: a pessoa pode sair do jogo. */
  jogador?: { id: string; nick: string }
  quantidade: number
  preco: number
  custo: number
  vendidos: number
  /** Quantos a torcida já quis, com a fração da semana. */
  procura: number
  /** Quanto os lotes iguais de antes tiram da procura. */
  desgaste: number
  /** Semana desde o começo da carreira. */
  inicio: number
  /** Quantos não venderam. Só depois de encerrado. */
  sobra?: number
  /** A semana em que acabou sozinho. */
  fim?: number
}

/** A procura em todas as semanas do lote, com os fãs e a aprovação de hoje, antes da sorte. */
function procuraEsperada(c: Carreira, p: { produto: TipoProduto; preco: number; jogadorId?: string | undefined }, desgaste: number): number {
  const { fas, aprovacao, idolos } = c.financas!
  const { preco, taxa } = FINANCAS.produtos[p.produto]
  const aceito = preco * (FINANCAS.precoAceito.base + (FINANCAS.precoAceito.ganho * aprovacao) / 100)
  const fama = p.jogadorId !== undefined && idolos.includes(p.jogadorId) ? FINANCAS.colecaoDeIdolo : 1
  return fas * taxa * fama * 2 * Math.max(0, 1 - p.preco / (2 * aceito)) * desgaste
}
function desgasteDe(c: Carreira, produto: TipoProduto): number {
  const { semanas, fator } = FINANCAS.repetirProduto
  return fator ** c.financas!.lotes.filter((l) => l.produto === produto && l.inicio > semanaAbsoluta(c) - semanas).length
}
export const rendaDaSobra = (produto: TipoProduto, sobra: number) => Math.round(sobra * FINANCAS.produtos[produto].custo * FINANCAS.sobra)

/** Com os fãs e a aprovação de hoje. Contém o resultado se eles não mudarem. A renda já inclui a sobra. */
export function previsaoDoLote(c: Carreira, p: Pedido): { custo: number; vendidos: { de: number; ate: number }; renda: { de: number; ate: number } } {
  const procura = procuraEsperada(c, p, desgasteDe(c, p.produto))
  const vendidos = { de: Math.min(p.quantidade, Math.floor(procura * FINANCAS.sorte.de)), ate: Math.min(p.quantidade, Math.ceil(procura * FINANCAS.sorte.ate)) }
  const renda = (n: number) => n * p.preco + rendaDaSobra(p.produto, p.quantidade - n)
  return { custo: p.quantidade * FINANCAS.produtos[p.produto].custo, vendidos, renda: { de: renda(vendidos.de), ate: renda(vendidos.ate) } }
}

export const limitesDoPreco = (produto: TipoProduto) => ({ de: FINANCAS.produtos[produto].custo, ate: FINANCAS.produtos[produto].preco * FINANCAS.precoMaximo })
export const loteAberto = (c: Carreira, produto: TipoProduto): Lote | undefined => c.financas!.lotes.find((l) => l.produto === produto && l.sobra === undefined)

/** O texto no lugar do botão. Nulo: pode. */
export function motivoParaNaoLancar(c: Carreira, p: Pedido): string | null {
  if (loteAberto(c, p.produto)) return 'Já há um lote deste produto à venda.'
  if (p.produto === 'colecao' && !c.mundo.jogadores.some((j) => j.id === p.jogadorId && j.timeId === c.timeId)) return 'Escolha um jogador do seu time.'
  if (!Number.isInteger(p.quantidade) || p.quantidade < FINANCAS.loteMinimo) return `O lote mínimo é de ${FINANCAS.loteMinimo} unidades.`
  const { de, ate } = limitesDoPreco(p.produto)
  if (!Number.isInteger(p.preco) || p.preco < de || p.preco > ate) return `O preço vai de R$ ${de} a R$ ${ate}.`
  return motivoDoSaldo(c) ?? (previsaoDoLote(c, p).custo > c.mercado.caixa[c.timeId]! ? 'O caixa não cobre o custo.' : null)
}

export function lancarProduto(c: Carreira, p: Pedido): Carreira {
  const motivo = motivoParaNaoLancar(c, p)
  if (motivo !== null) throw new Error(motivo)
  const { lotes } = c.financas!
  const { custo } = previsaoDoLote(c, p)
  const jogador = p.produto === 'colecao' ? c.mundo.jogadores.find((j) => j.id === p.jogadorId) : undefined
  const lote: Lote = {
    id: Math.max(0, ...lotes.map((l) => l.id)) + 1, produto: p.produto, quantidade: p.quantidade, preco: p.preco, custo, vendidos: 0, procura: 0,
    desgaste: desgasteDe(c, p.produto), inicio: semanaAbsoluta(c), ...(jogador && { jogador: { id: jogador.id, nick: jogador.nick } }),
  }
  const abertos = lotes.filter((l) => l.sobra === undefined)
  const encerrados = lotes.filter((l) => l.sobra !== undefined).slice(-FINANCAS.lembrados)
  return comFinancas(lancar(c, 'produtos', -custo), { lotes: [...encerrados, ...abertos, lote] })
}

const comLote = (c: Carreira, lote: Lote) => comFinancas(c, { lotes: c.financas!.lotes.map((l) => (l.id === lote.id ? lote : l)) })
export const valorDaSobra = (l: Lote): number => rendaDaSobra(l.produto, l.quantidade - l.vendidos)

/** Para de vender, e a sobra sai por uma parte do custo. */
export function encerrarLote(c: Carreira, loteId: number, fim?: number): Carreira {
  const lote = c.financas!.lotes.find((l) => l.id === loteId && l.sobra === undefined)
  if (!lote) throw new Error('Este lote já foi encerrado.')
  return comLote(lancar(c, 'produtos', valorDaSobra(lote)), { ...lote, sobra: lote.quantidade - lote.vendidos, ...(fim !== undefined && { fim }) })
}

/** Se o jogador da coleção já não é do meu time, nem na base. */
const jogadorSaiu = (c: Carreira, { jogador }: Lote): boolean =>
  jogador !== undefined && ![...c.mundo.jogadores, ...(c.base?.jovens ?? [])].some((j) => j.id === jogador.id && j.timeId === c.timeId)
/** Quantas semanas de venda o lote ainda tem. Zero: acaba no domingo, porque o jogador saiu. */
export const semanasDoLote = (c: Carreira, l: Lote): number => (jogadorSaiu(c, l) ? 0 : Math.max(0, l.inicio + FINANCAS.semanasDoLote - semanaAbsoluta(c)))
/** Quantos o lote ainda deve vender em tantas semanas, no ritmo de hoje. */
export function vendasQueFaltam(c: Carreira, l: Lote, semanas: number): { de: number; ate: number } {
  const procura = (procuraEsperada(c, { ...l, jogadorId: l.jogador?.id }, l.desgaste) * Math.min(semanas, semanasDoLote(c, l))) / FINANCAS.semanasDoLote
  const falta = l.quantidade - l.vendidos
  return { de: Math.min(falta, Math.floor(procura * FINANCAS.sorte.de)), ate: Math.min(falta, Math.ceil(procura * FINANCAS.sorte.ate)) }
}

/** No domingo: as vendas da semana de cada lote. Acaba com o prazo, o estoque ou a saída do jogador da coleção. */
export function venderNaSemana(c: Carreira): Carreira {
  const fechada = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  for (const lote of c.financas!.lotes) {
    if (lote.sobra !== undefined) continue
    const { jogador } = lote
    if (jogadorSaiu(c, lote)) {
      c = encerrarLote(c, lote.id, fechada)
      continue
    }
    const sorte = sortearEntre(criarRng(`${c.semente}:lote:${lote.id}`), FINANCAS.sorte.de, FINANCAS.sorte.ate)
    const procura = lote.procura + (procuraEsperada(c, { ...lote, jogadorId: jogador?.id }, lote.desgaste) * sorte) / FINANCAS.semanasDoLote
    // Pelo total, e não pela semana: um lote pequeno também vende.
    const vendidos = Math.min(lote.quantidade, Math.max(lote.vendidos, Math.round(procura)))
    c = comLote(lancar(c, 'produtos', (vendidos - lote.vendidos) * lote.preco), { ...lote, procura, vendidos })
    if (vendidos === lote.quantidade || fechada >= lote.inicio + FINANCAS.semanasDoLote - 1) c = encerrarLote(c, lote.id, fechada)
  }
  return c
}
