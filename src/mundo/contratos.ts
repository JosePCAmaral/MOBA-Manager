import { MERCADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { CATEGORIAS_BASE, type Jogador, type Mundo, type Time } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { embaralhar } from './sorteio'
import { faixaPotencial } from './staff'
import { semanasDoAno } from './temporada'

/** Dinheiro por ano. `fim` é a última temporada. */
export interface Contrato { salario: number; fim: number; multa: number; /** Se o clube prometeu que ele joga. */ titularidade: boolean }

/** A negociação em curso com um jogador. Zera quando a janela abre. */
export interface Conversa { rodadas: number; pedido: number; acordo: number | null; encerrada: boolean }
/** `ate`: semana desde o começo da carreira. */
export interface PropostaRecebida { id: string; jogadorId: string; timeId: string; valor: number; tipo: 'compra' | 'preContrato'; ate: number }
export interface Movimento { semana: number; jogadorId: string; nick: string; de: string; para: string; valor: number }

export interface Mercado {
  /** ligaId -> multiplicador dos salários, fixo desde o começo da carreira */
  riqueza: Record<string, number>
  /** timeId -> dinheiro */
  caixa: Record<string, number>
  /** jogadorId -> contrato de quem tem time */
  contratos: Record<string, Contrato>
  /** jogadorId -> acerto que vale a partir da virada do ano */
  preContratos: Record<string, { timeId: string; contrato: Contrato }>
  /** Os meus que escolhi deixar sair no fim do contrato. */
  naoRenovar: string[]
  /** Os meus à venda. */
  aVenda: string[]
  conversas: Record<string, Conversa>
  /** As que esperam a minha resposta. */
  propostas: PropostaRecebida[]
  /** Os últimos, do mais antigo ao mais recente. */
  movimentos: Movimento[]
}

/** O que sai da passagem entre versões do save: o nulo ainda não foi criado. */
export type CarreiraLida = Omit<Carreira, 'mercado'> & { mercado: Mercado | null }

const referencia = (over: number) => MERCADO.salario.base * 2 ** ((over - MERCADO.salario.over) / MERCADO.salario.dobraA)

/** O salário por ano em uma liga de riqueza 1. */
export const salarioDeReferencia = (over: number) => Math.round(referencia(over))
export const salarioNaLiga = (m: Pick<Mercado, 'riqueza'>, over: number, ligaId: string) => Math.round(referencia(over) * (m.riqueza[ligaId] ?? 1))

function valorDe(p: { salario: number; idade: number; over: number; potencial: number; /** Depois da temporada atual. */ anosRestantes: number; acabando: boolean }): number {
  const { anosDeSalario, porIdade, porPontoDePotencial, contrato } = MERCADO.valor
  const idade = porIdade.find((x) => p.idade <= x.ate)!.fator
  const restante = p.anosRestantes >= 2 ? contrato.longo : p.anosRestantes === 1 ? contrato.normal : p.acabando ? contrato.acabando : contrato.ultimoAno
  return Math.round(anosDeSalario * p.salario * idade * (1 + porPontoDePotencial * Math.max(0, p.potencial - p.over)) * restante)
}

export function criarMercado(mundo: Mundo, semente: string, temporada: number): Mercado {
  const ligaDo = new Map(mundo.times.map((t) => [t.id, t.ligaId]))
  const comTime = mundo.jogadores.filter((j) => ligaDo.has(j.timeId))
  const somarNaLiga = <T,>(itens: T[], liga: (x: T) => string, valor: (x: T) => number) => {
    const soma = new Map<string, number>()
    for (const x of itens) soma.set(liga(x), (soma.get(liga(x)) ?? 0) + valor(x))
    return soma
  }
  const orcamentos = somarNaLiga(mundo.times, (t) => t.ligaId, (t) => t.orcamento)
  const salarios = somarNaLiga(comTime, (j) => ligaDo.get(j.timeId)!, (j) => referencia(calcularOver(j)))
  const riqueza = Object.fromEntries(mundo.ligas.map((l) => [l.id, salarios.has(l.id) ? (MERCADO.parteDosSalarios * (orcamentos.get(l.id) ?? 0)) / salarios.get(l.id)! : 1]))

  // Time a time, cada contrato acaba um ano depois do anterior: um terço em cada ano, e nenhum time perde todos de uma vez.
  const porId = new Map(comTime.map((j) => [j.id, j]))
  const ordem = mundo.times.flatMap((t) => embaralhar(comTime.filter((j) => j.timeId === t.id).map((j) => j.id), `${semente}:contratos`))
  const contratos = Object.fromEntries(ordem.map((id, i): [string, Contrato] => {
    const j = porId.get(id)!
    const over = calcularOver(j)
    const salario = salarioNaLiga({ riqueza }, over, ligaDo.get(j.timeId)!)
    const anosRestantes = i % MERCADO.anosDeContrato
    // A multa aparece na tela: ela sai da faixa que um olheiro médio vê, e não do potencial verdadeiro.
    const { de, ate } = faixaPotencial(j, MERCADO.olheiroDaMulta)
    const multa = Math.round(MERCADO.multa.normal * valorDe({ salario, idade: j.idade, over, potencial: (de + ate) / 2, anosRestantes, acabando: false }))
    return [id, { salario, fim: temporada + anosRestantes, multa, titularidade: false }]
  }))
  return {
    riqueza, contratos, caixa: Object.fromEntries(mundo.times.map((t) => [t.id, Math.round(MERCADO.caixaInicial * t.orcamento)])),
    preContratos: {}, naoRenovar: [], aVenda: [], conversas: {}, propostas: [], movimentos: [],
  }
}

/** Cria o que entrou no jogo depois que a carreira foi guardada. */
export const completarCarreira = (c: CarreiraLida): Carreira =>
  ({ ...c, mercado: c.mercado ?? criarMercado(c.mundo, c.semente, c.temporada.numero) })

/** Quanto o clube perde ao ficar sem o jogador. `potencial`: a estimativa de quem avalia, nunca o verdadeiro. Livre, não custa nada. */
export function valorDeMercado(c: Carreira, j: Jogador, potencial: number): number {
  const time = c.mundo.times.find((t) => t.id === j.timeId)
  const contrato = c.mercado.contratos[j.id]
  if (!time || !contrato) return 0
  const over = calcularOver(j)
  const semanas = semanasDoAno(c.mundo)
  const faltam = semanas - Math.floor(c.dia / DIAS_DA_SEMANA)
  return valorDe({
    salario: salarioNaLiga(c.mercado, over, time.ligaId), idade: j.idade, over, potencial,
    anosRestantes: contrato.fim - c.temporada.numero, acabando: faltam <= MERCADO.parteFinalDoAno * semanas,
  })
}

const timeDe = (c: Carreira, timeId: string): Time => c.mundo.times.find((t) => t.id === timeId)!

const salariosPorTime = (c: Carreira) => {
  const soma = new Map<string, number>()
  for (const j of c.mundo.jogadores) soma.set(j.timeId, (soma.get(j.timeId) ?? 0) + (c.mercado.contratos[j.id]?.salario ?? 0))
  return soma
}

function custoDaBase(c: Carreira, time: Time): number {
  const categorias = c.base?.times[time.id]
  return categorias ? CATEGORIAS_BASE.reduce((s, x) => s + (categorias[x] ? Math.round(MERCADO.base[x].manter * time.orcamento) : 0), 0) : 0
}

/** Salários e base, no ritmo de hoje. */
export const gastoAnual = (c: Carreira, timeId: string): number => (salariosPorTime(c).get(timeId) ?? 0) + custoDaBase(c, timeDe(c, timeId))

/** Se o time pode assumir um gasto agora e outro por ano. Reduzir a folha é sempre permitido. */
export function podePagar(c: Carreira, timeId: string, p: { agora: number; porAno: number }): 'sim' | 'caixa' | 'folha' {
  if (p.agora > 0 && p.agora > c.mercado.caixa[timeId]!) return 'caixa'
  if (p.porAno > 0 && gastoAnual(c, timeId) + p.porAno > MERCADO.folhaMaxima * timeDe(c, timeId).orcamento) return 'folha'
  return 'sim'
}

/** A parte de uma semana em um valor por ano. Somadas, as semanas dão o valor exato, sem centavos. */
const parcela = (porAno: number, semana: number, semanas: number) => Math.round((porAno * semana) / semanas) - Math.round((porAno * (semana - 1)) / semanas)

/** Na virada de domingo: em todos os times, entra uma parte do orçamento e saem os salários e a base. */
export function pagarSemana(c: Carreira): Carreira {
  const semanas = semanasDoAno(c.mundo)
  const semana = Math.ceil(c.dia / DIAS_DA_SEMANA)
  const salarios = salariosPorTime(c)
  const caixa = { ...c.mercado.caixa }
  for (const t of c.mundo.times) {
    caixa[t.id] = (caixa[t.id] ?? 0) + parcela(t.orcamento, semana, semanas) - parcela((salarios.get(t.id) ?? 0) + custoDaBase(c, t), semana, semanas)
  }
  return { ...c, mercado: { ...c.mercado, caixa } }
}

/** No fim do ano, o que passa de um orçamento fica com a organização. */
export const recolherSobra = (mundo: Mundo, caixa: Mercado['caixa']): Mercado['caixa'] =>
  ({ ...caixa, ...Object.fromEntries(mundo.times.map((t) => [t.id, Math.min(caixa[t.id] ?? 0, t.orcamento)])) })
