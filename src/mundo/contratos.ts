import { MERCADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { CATEGORIAS_BASE, type Jogador, type Mundo, type Time } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { lancar, orcamentoDe } from './financas'
import { cotaAnual, custoDaStaff } from './receitas'
import { embaralhar } from './sorteio'
import { faixaPotencial } from './staff'
import { semanaAbsoluta, semanasDoAno } from './temporada'

/** Dinheiro por ano. `fim` é a última temporada. */
export interface Contrato { salario: number; fim: number; multa: number; /** Se o clube prometeu que ele joga. */ titularidade: boolean }

/** A negociação em curso com um jogador. Zera quando a janela abre. */
export interface Conversa { rodadas: number; pedido: number; acordo: number | null; encerrada: boolean }
/** `ate`: semana desde o começo da carreira. */
export interface PropostaRecebida { id: string; jogadorId: string; timeId: string; valor: number; tipo: 'compra' | 'preContrato'; ate: number }
export interface Movimento { semana: number; jogadorId: string; nick: string; de: string; /** Vazio: o contrato foi encerrado. */ para: string; valor: number; /** Saiu sem o clube aceitar. */ pelaMulta?: boolean; /** A direção do meu time vendeu para cobrir o saldo negativo. */ pelaDirecao?: boolean }

export interface Mercado {
  /** ligaId -> multiplicador dos salários. Muda na virada do ano: com mais talento para o mesmo dinheiro, cada um pede menos. */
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
  /** Se eu cuido das contratações. Se não, a direção contrata. Falta nas carreiras de antes de ela existir. */
  cuido?: boolean
  /** As que esperam a minha resposta. */
  propostas: PropostaRecebida[]
  /** Quem começou esta temporada sem time. Falta nas carreiras de antes da primeira virada. */
  semTime?: string[]
  /** timeId -> negócios dos outros times nesta janela. */
  negocios?: Record<string, number>
  /** Os últimos, do mais antigo ao mais recente. */
  movimentos: Movimento[]
}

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

/** A riqueza que faz os salários de quem joga em cada liga somarem a parte deles nos orçamentos dela. */
export function riquezaDasLigas(mundo: Mundo): Mercado['riqueza'] {
  const ligaDo = new Map(mundo.times.map((t) => [t.id, t.ligaId]))
  const comTime = mundo.jogadores.filter((j) => ligaDo.has(j.timeId))
  const somarNaLiga = <T,>(itens: T[], liga: (x: T) => string, valor: (x: T) => number) => {
    const soma = new Map<string, number>()
    for (const x of itens) soma.set(liga(x), (soma.get(liga(x)) ?? 0) + valor(x))
    return soma
  }
  const orcamentos = somarNaLiga(mundo.times, (t) => t.ligaId, (t) => t.orcamento)
  const salarios = somarNaLiga(comTime, (j) => ligaDo.get(j.timeId)!, (j) => referencia(calcularOver(j)))
  return Object.fromEntries(mundo.ligas.map((l) => [l.id, salarios.has(l.id) ? (MERCADO.parteDosSalarios * (orcamentos.get(l.id) ?? 0)) / salarios.get(l.id)! : 1]))
}

export function criarMercado(mundo: Mundo, semente: string, temporada: number): Mercado {
  const ligaDo = new Map(mundo.times.map((t) => [t.id, t.ligaId]))
  const comTime = mundo.jogadores.filter((j) => ligaDo.has(j.timeId))
  const riqueza = riquezaDasLigas(mundo)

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
    preContratos: {}, naoRenovar: [], aVenda: [], conversas: {}, propostas: [], movimentos: [], cuido: false,
  }
}

/** Se o ano já entrou na parte final, em que os contratos que terminam valem menos. */
export function finalDoAno(c: Carreira): boolean {
  const semanas = semanasDoAno(c.mundo)
  return semanas - Math.floor(c.dia / DIAS_DA_SEMANA) <= MERCADO.parteFinalDoAno * semanas
}

/** A multa de um contrato novo, `vezes` o valor que um olheiro médio daria. */
export function multaDe(c: Carreira, j: Jogador, ligaId: string, anosRestantes: number, vezes: number): number {
  const { de, ate } = faixaPotencial(j, MERCADO.olheiroDaMulta)
  const over = calcularOver(j)
  return Math.round(vezes * valorDe({ salario: salarioNaLiga(c.mercado, over, ligaId), idade: j.idade, over, potencial: (de + ate) / 2, anosRestantes, acabando: false }))
}

/** Apaga o que estava em aberto no mercado sobre o jogador. */
export function semPendencias(c: Carreira, id: string): Carreira {
  const sem = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== id))
  const { mercado: m } = c
  return {
    ...c, mercado: {
      ...m, preContratos: sem(m.preContratos), conversas: sem(m.conversas), naoRenovar: m.naoRenovar.filter((x) => x !== id),
      aVenda: m.aVenda.filter((x) => x !== id), propostas: m.propostas.filter((p) => p.jogadorId !== id),
    },
  }
}

/** Ficam os últimos do mundo e, da temporada atual, todos os do meu time. */
const lembrar = (c: Carreira) => (m: Movimento, i: number, todos: Movimento[]) =>
  i >= todos.length - MERCADO.movimentosLembrados || ((m.de === c.timeId || m.para === c.timeId) && m.semana > (c.temporada.numero - 1) * semanasDoAno(c.mundo))
/** Anota que alguém mudou de time hoje. */
export const comMovimento = (c: Carreira, m: Omit<Movimento, 'semana'>): Carreira =>
  ({ ...c, mercado: { ...c.mercado, movimentos: [...c.mercado.movimentos, { semana: semanaAbsoluta(c), ...m }].filter(lembrar(c)) } })

/** Quem já acertou com o time para o ano que vem. */
export const chegando = (c: Carreira, timeId: string): Jogador[] => Object.entries(c.mercado.preContratos)
  .flatMap(([id, x]) => (x.timeId === timeId ? c.mundo.jogadores.find((j) => j.id === id) ?? [] : []))

/** Quanto por ano já está prometido a quem vai chegar e, com `noAnoQueVem`, sem os salários de quem vai sair. */
function jaPrometido(c: Carreira, timeId: string, noAnoQueVem: boolean): number {
  const { preContratos, contratos, naoRenovar } = c.mercado
  const chega = Object.values(preContratos).reduce((s, x) => s + (x.timeId === timeId ? x.contrato.salario : 0), 0)
  if (!noAnoQueVem) return chega
  return chega - c.mundo.jogadores.reduce((s, j) => {
    const contrato = j.timeId === timeId ? contratos[j.id] : undefined
    return contrato && (preContratos[j.id] || (contrato.fim <= c.temporada.numero && naoRenovar.includes(j.id))) ? s + contrato.salario : s
  }, 0)
}

/** Quanto por ano o time ainda pode assumir. */
export const folgaNaFolha = (c: Carreira, timeId: string, noAnoQueVem = false): number =>
  MERCADO.folhaMaxima * orcamentoDe(c, timeId) - gastoAnual(c, timeId) - jaPrometido(c, timeId, noAnoQueVem)

/** Quanto por ano sobra para a próxima temporada só com o que já está certo: a base, quem tem contrato além deste ano e quem vai chegar. */
export function folgaFirme(c: Carreira, timeId: string): number {
  let certo = custoDaBase(c, timeDe(c, timeId)) + (timeId === c.timeId ? custoDaStaff(c) : 0)
  for (const j of [...c.mundo.jogadores, ...(c.base?.jovens ?? [])]) {
    const x = j.timeId === timeId ? c.mercado.contratos[j.id] : undefined
    if (x && x.fim > c.temporada.numero && !c.mercado.preContratos[j.id]) certo += x.salario
  }
  return MERCADO.folhaMaxima * orcamentoDe(c, timeId) - certo - jaPrometido(c, timeId, false)
}

/** Quanto o clube perde ao ficar sem o jogador. `potencial`: a estimativa de quem avalia, nunca o verdadeiro. Livre, não custa nada. */
export function valorDeMercado(c: Carreira, j: Jogador, potencial: number): number {
  const time = c.mundo.times.find((t) => t.id === j.timeId)
  const contrato = c.mercado.contratos[j.id]
  if (!time || !contrato) return 0
  const over = calcularOver(j)
  return valorDe({
    salario: salarioNaLiga(c.mercado, over, time.ligaId), idade: j.idade, over, potencial,
    anosRestantes: contrato.fim - c.temporada.numero, acabando: finalDoAno(c),
  })
}

const timeDe = (c: Carreira, timeId: string): Time => c.mundo.times.find((t) => t.id === timeId)!
export const orcamentoDaPlanilha = (c: Carreira, timeId: string): number => timeDe(c, timeId).orcamento

const salariosPorTime = (c: Carreira) => {
  const soma = new Map<string, number>()
  // Quem desceu para a academy continua com o contrato.
  for (const j of [...c.mundo.jogadores, ...(c.base?.jovens ?? [])]) soma.set(j.timeId, (soma.get(j.timeId) ?? 0) + (c.mercado.contratos[j.id]?.salario ?? 0))
  return soma
}

function custoDaBase(c: Carreira, time: Time): number {
  const categorias = c.base?.times[time.id]
  return categorias ? CATEGORIAS_BASE.reduce((s, x) => s + (categorias[x] ? Math.round(MERCADO.base[x].manter * time.orcamento) : 0), 0) : 0
}

/** Salários e base, no ritmo de hoje. No meu time, a staff também. Roda centenas de vezes na virada do ano: só olha o time pedido. */
export function gastoAnual(c: Carreira, timeId: string): number {
  let soma = custoDaBase(c, timeDe(c, timeId)) + (timeId === c.timeId ? custoDaStaff(c) : 0)
  for (const j of c.mundo.jogadores) if (j.timeId === timeId) soma += c.mercado.contratos[j.id]?.salario ?? 0
  for (const j of c.base?.jovens ?? []) if (j.timeId === timeId) soma += c.mercado.contratos[j.id]?.salario ?? 0
  return soma
}

/** Se o time pode assumir um gasto agora e outro por ano. Reduzir a folha é sempre permitido. */
export function podePagar(c: Carreira, timeId: string, p: { agora: number; porAno: number }, noAnoQueVem = false): 'sim' | 'caixa' | 'folha' {
  if (p.agora > 0 && p.agora > c.mercado.caixa[timeId]!) return 'caixa'
  if (p.porAno > 0 && p.porAno > folgaNaFolha(c, timeId, noAnoQueVem)) return 'folha'
  return 'sim'
}

/** A parte de uma semana em um valor por ano. Somadas, as semanas dão o valor exato, sem centavos. */
export const parcela = (porAno: number, semana: number, semanas: number) => Math.round((porAno * semana) / semanas) - Math.round((porAno * (semana - 1)) / semanas)
/** O que falta pagar no ano depois de tantas semanas. */
const resto = (porAno: number, pagas: number, semanas: number) => porAno - Math.round((porAno * pagas) / semanas)

/** Na virada de domingo: nos outros times, entra uma parte do orçamento e saem os salários e a base. O meu recebe só a cota da liga e paga também a staff. */
export function pagarSemana(c: Carreira): Carreira {
  const semanas = semanasDoAno(c.mundo)
  const semana = Math.ceil(c.dia / DIAS_DA_SEMANA)
  const salarios = salariosPorTime(c)
  const caixa = { ...c.mercado.caixa }
  for (const t of c.mundo.times) {
    if (t.id === c.timeId) continue
    caixa[t.id] = (caixa[t.id] ?? 0) + parcela(t.orcamento, semana, semanas) - parcela((salarios.get(t.id) ?? 0) + custoDaBase(c, t), semana, semanas)
  }
  c = { ...c, mercado: { ...c.mercado, caixa } }
  const meu = c.mundo.times.find((t) => t.id === c.timeId)
  if (!meu) return c
  c = lancar(c, 'cota', parcela(cotaAnual(c), semana, semanas))
  c = lancar(c, 'salarios', -parcela(salarios.get(meu.id) ?? 0, semana, semanas))
  c = lancar(c, 'staff', -parcela(custoDaStaff(c), semana, semanas))
  return lancar(c, 'base', -parcela(custoDaBase(c, meu), semana, semanas))
}

const faltaNoAno = (c: Carreira) => {
  const semanas = semanasDoAno(c.mundo)
  const pagas = Math.min(semanas, Math.floor(c.dia / DIAS_DA_SEMANA))
  return (porAno: number) => resto(porAno, pagas, semanas)
}
/** A cota e os patrocínios que ainda entram no ano, sem bônus. */
export function receitasQueFaltam(c: Carreira): number {
  const falta = faltaNoAno(c)
  return falta(cotaAnual(c)) + c.financas!.patrocinios.reduce((s, p) => s + falta(p.fixo), 0)
}

/** O que os pagamentos ainda mudam no caixa do meu time até o fim do ano, no ritmo de hoje. */
export function pagamentosQueFaltam(c: Carreira): number {
  const meu = timeDe(c, c.timeId)
  const falta = faltaNoAno(c)
  return receitasQueFaltam(c) - falta(salariosPorTime(c).get(meu.id) ?? 0) - falta(custoDaStaff(c)) - falta(custoDaBase(c, meu))
}

/** No fim do ano, o que passa de um orçamento fica com a organização. O do meu time sai em `fecharAnoDasFinancas`. */
export const recolherSobra = (c: Carreira): Mercado['caixa'] =>
  ({ ...c.mercado.caixa, ...Object.fromEntries(c.mundo.times.filter((t) => t.id !== c.timeId).map((t) => [t.id, Math.min(c.mercado.caixa[t.id] ?? 0, t.orcamento)])) })
