import { BASE, MERCADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { criarRng, sortear, sortearEntre } from '../motor/rng'
import { POSICOES, type Jogador, type Posicao } from '../tipos'
import { cortarExcesso, motivoDoElenco, quemSobra, subirDaBase } from './base'
import type { Carreira } from './carreira'
import { finalDoAno, folgaNaFolha, type Contrato, type PropostaRecebida } from './contratos'
import { noVermelho, orcamentoDe } from './financas'
import {
  aceitaOTime, acertarPreContrato, fimDoContrato, montarContrato, podePreContrato, precoDoClube, renovarElenco, salarioPedido, semLugar, transferir, valorPara, type Termos,
} from './negociar'
import { janelaAberta, ultimaAbertura } from './staff'
import { diasDoAno, semanaAbsoluta, semanasDoAno } from './temporada'

const comMercado = (c: Carreira, parte: Partial<Carreira['mercado']>): Carreira => ({ ...c, mercado: { ...c.mercado, ...parte } })
const anosPelaIdade = (j: Jogador) => MERCADO.ia.anosPorIdade.find((x) => j.idade <= x.ate)!.anos
const termosDaIA = (j: Jogador): Omit<Termos, 'salario'> => ({ anos: anosPelaIdade(j), multa: 'normal', titularidade: false })

/** O contrato que o time daria ao jogador. `fim` já vem contado. */
function contratoDaIA(c: Carreira, j: Jogador, timeId: string, fim: number): Contrato {
  const t = termosDaIA(j)
  return montarContrato(c, j, timeId, { ...t, salario: salarioPedido(c, j, timeId, t) }, fim)
}

/** O melhor de cada posição e a força do time, sem olhar a forma do dia. */
interface Forca { over: number; titulares: Record<Posicao, number> }
function forcaDe(c: Carreira, timeId: string): Forca {
  const titulares = Object.fromEntries(POSICOES.map((p) => [p, 0])) as Record<Posicao, number>
  for (const j of c.mundo.jogadores) if (j.timeId === timeId) titulares[j.posicao] = Math.max(titulares[j.posicao], calcularOver(j))
  return { titulares, over: POSICOES.reduce((s, p) => s + titulares[p], 0) / POSICOES.length }
}

/** Na virada do ano, os outros times renovam com quem aceita ficar e cabe na folha. */
export const renovarDaIA = (c: Carreira): Carreira => c.mundo.times.reduce((x, t) => (t.id === c.timeId ? x : renovarElenco(x, t.id, { termos: termosDaIA, porReserva: MERCADO.ia.salarioDeReserva * t.orcamento })), c)

/** O meu time: se eu não cuido das contratações, a direção renova como os outros. */
export const renovarOsMeus = (c: Carreira, so?: string): Carreira => (c.mercado.cuido ? renovarElenco(c, c.timeId)
  : renovarElenco(c, c.timeId, { termos: termosDaIA, porReserva: MERCADO.ia.salarioDeReserva * orcamentoDe(c, c.timeId), so, ate: BASE.elencoDaIA }))

/** O quanto o time pode e quer pagar ao clube. */
const limiteDe = (c: Carreira, j: Jogador, timeId: string) => Math.min(c.mercado.caixa[timeId]!, MERCADO.ia.pagaAte * valorPara(c, j, timeId))
/** A folha com o jogador, já sem o reserva que sai para ele entrar. `folga`: a do time hoje. */
const cabe = (c: Carreira, j: Jogador, timeId: string, folga: number) =>
  salarioPedido(c, j, timeId, termosDaIA(j)) <= folga + (c.mercado.contratos[quemSobra(c, timeId, j)?.id ?? '']?.salario ?? 0) && semLugar(c, j, timeId) === null

/** Quem chegou ao meu time nesta janela só recebe proposta de compra na próxima: comprar e revender no mesmo dia não é negócio. */
export const chegouNestaJanela = (c: Carreira, jogadorId: string): boolean => {
  const abertura = ultimaAbertura(c)
  return c.mercado.movimentos.some((m) => m.jogadorId === jogadorId && m.para === c.timeId && m.semana >= abertura)
}
const dispenseiNesteAno = (c: Carreira, jogadorId: string) =>
  c.mercado.movimentos.some((m) => m.jogadorId === jogadorId && m.de === c.timeId && m.para === '' && m.semana > (c.temporada.numero - 1) * semanasDoAno(c.mundo))

/** O estado de um domingo de mercado. `restam`: quantos pedidos pelos meus jogadores ainda podem chegar hoje. */
interface Domingo { c: Carreira; restam: number; moveram: Set<string> }

/** Um time procura um reforço: na base dele, entre os livres e, se for de tier 1, nos outros times. */
function reforcar(d: Domingo, timeId: string, tier1: boolean): Domingo {
  const { c } = d
  const { over: meuOver, titulares } = forcaDe(c, timeId)
  const folga = folgaNaFolha(c, timeId)
  const ganho = (j: Jogador) => calcularOver(j) - titulares[j.posicao]
  const { ganhoMinimo, veterano } = MERCADO.ia
  const interesse = (j: Jogador) => ganho(j) - (j.idade >= veterano.desde ? veterano.menos : 0)
  const doMaiorGanho = <J extends Jogador>(lista: J[]) => lista.map((j) => ({ j, g: interesse(j) })).sort((a, b) => b.g - a.g || (a.j.id < b.j.id ? -1 : 1)).map((x) => x.j)
  const fechar = (feita: Carreira, j: Jogador): Domingo => {
    const pronta = cortarExcesso(feita, timeId)
    return { ...d, c: comMercado(pronta, { negocios: { ...pronta.mercado.negocios, [timeId]: (pronta.mercado.negocios?.[timeId] ?? 0) + 1 } }), moveram: new Set([...d.moveram, j.id]) }
  }

  const daBase = doMaiorGanho((c.base?.jovens ?? []).filter((j) => j.timeId === timeId && ganho(j) >= ganhoMinimo)).find((j) => motivoDoElenco(c, timeId, j) === null)
  if (daBase) return fechar(subirDaBase(c, timeId, daBase.id), daBase)

  const aVenda = new Set(c.mercado.aVenda)
  const servem = doMaiorGanho(c.mundo.jogadores.filter((j) => j.timeId !== timeId && !d.moveram.has(j.id) && !c.mercado.preContratos[j.id]
    && (tier1 || j.timeId === '') && interesse(j) >= (aVenda.has(j.id) ? 0 : ganhoMinimo) && aceitaOTime(c, j, timeId, meuOver)
    && !(j.timeId === c.timeId && chegouNestaJanela(c, j.id)) && !(timeId === c.timeId && dispenseiNesteAno(c, j.id))))
  const contratar = (j: Jogador, valor: number, pelaMulta = false) => fechar(transferir(c, { jogadorId: j.id, para: timeId, valor, pelaMulta, contrato: contratoDaIA(c, j, timeId, fimDoContrato(c, anosPelaIdade(j))) }), j)
  const livre = servem.find((j) => j.timeId === '' && cabe(c, j, timeId, folga))
  if (livre) return contratar(livre, 0)

  for (const j of servem) {
    // A direção do meu time só compra para uma posição que ficou bem fraca. O resto é decisão minha.
    if (timeId === c.timeId && ganho(j) < MERCADO.ia.compraDaDirecao) continue
    if (j.timeId === '' || (j.timeId === c.timeId && d.restam === 0) || !cabe(c, j, timeId, folga)) continue
    const limite = limiteDe(c, j, timeId)
    const { minimo, pedido } = precoDoClube(c, j, timeId)
    const { multa } = c.mercado.contratos[j.id]!
    if (j.timeId !== c.timeId) {
      const preco = Math.min(multa, Math.round(MERCADO.clube.aceitaDesde * pedido))
      if (preco <= limite) return contratar(j, preco)
      continue
    }
    // Os meus só saem sem eu aceitar pela multa.
    if (multa <= limite) return { ...contratar(j, multa, true), restam: d.restam - 1 }
    if (c.mercado.propostas.some((p) => p.jogadorId === j.id)) continue
    const { de, ate } = MERCADO.ia.oferta
    const valor = Math.round(minimo * sortearEntre(criarRng(`${c.semente}:oferta:${semanaAbsoluta(c)}:${j.id}:${timeId}`), de, ate))
    if (valor <= limite) return { ...d, restam: d.restam - 1, c: comProposta(c, { jogadorId: j.id, timeId, valor, tipo: 'compra' }) }
  }
  return d
}

const comProposta = (c: Carreira, p: Omit<PropostaRecebida, 'id' | 'ate'>): Carreira => {
  const ate = semanaAbsoluta(c)
  return comMercado(c, { propostas: [...c.mercado.propostas, { ...p, id: `${ate}:${p.jogadorId}:${p.timeId}`, ate }] })
}

/** O pré-contrato de um jogador meu, se o time ainda puder cumprir. */
function fecharPreContrato(c: Carreira, p: PropostaRecebida): Carreira {
  const j = c.mundo.jogadores.find((x) => x.id === p.jogadorId)
  if (j?.timeId !== c.timeId || c.mercado.preContratos[j.id] || !cabe(c, j, p.timeId, folgaNaFolha(c, p.timeId, true))) return semProposta(c, p.id)
  return acertarPreContrato(c, j.id, p.timeId, contratoDaIA(c, j, p.timeId, c.temporada.numero + anosPelaIdade(j)))
}
const semProposta = (c: Carreira, id: string) => comMercado(c, { propostas: c.mercado.propostas.filter((p) => p.id !== id) })

/** As propostas que venceram: a compra é recusada, e no pré-contrato o jogador acerta a saída, se ninguém renovar. */
function vencer(c: Carreira): Carreira {
  const vencidas = c.mercado.propostas.filter((p) => p.ate < semanaAbsoluta(c))
  for (const p of vencidas) {
    if (p.tipo === 'compra') { c = semProposta(c, p.id); continue }
    // No automático, a direção responde por mim: tenta renovar antes de deixar sair.
    if (!c.mercado.cuido) c = renovarOsMeus(c, p.jogadorId)
    c = (c.mercado.contratos[p.jogadorId]?.fim ?? 0) > c.temporada.numero ? semProposta(c, p.id) : fecharPreContrato(c, p)
  }
  return c
}

/** Alguém de fora tenta um jogador meu que está no fim do contrato. */
function procurarPreContrato(c: Carreira, ordem: { id: string; over: number }[]): Carreira {
  const meus = c.mundo.jogadores.filter((j) => j.timeId === c.timeId && podePreContrato(c, j) && !c.mercado.preContratos[j.id] && !c.mercado.propostas.some((p) => p.jogadorId === j.id))
  if (meus.length === 0) return c
  for (const { id, over } of ordem) {
    const { titulares } = forcaDe(c, id)
    const folga = folgaNaFolha(c, id, true)
    const j = meus.filter((x) => calcularOver(x) - titulares[x.posicao] >= MERCADO.ia.ganhoMinimo && aceitaOTime(c, x, id, over) && cabe(c, x, id, folga))
      .sort((a, b) => calcularOver(b) - calcularOver(a) || (a.id < b.id ? -1 : 1))[0]
    if (j) return comProposta(c, { jogadorId: j.id, timeId: id, valor: 0, tipo: 'preContrato' })
  }
  return c
}

/** Depois do domingo: vencem as propostas antigas e, com a janela aberta, cada time procura um reforço, do mais forte ao mais fraco. */
export function negociarDaIA(c: Carreira): Carreira {
  c = vencer(c)
  const aberta = janelaAberta({ ...c, dia: c.dia - 1 })
  if (!aberta && !finalDoAno(c)) return c
  const tier = new Map(c.mundo.ligas.map((l) => [l.id, l.tier]))
  const ordem = c.mundo.times.filter((t) => t.id !== c.timeId || (!c.mercado.cuido && !noVermelho(c))).map((t) => ({ id: t.id, over: forcaDe(c, t.id).over, tier1: tier.get(t.ligaId) === 1 }))
    .sort((a, b) => b.over - a.over || (a.id < b.id ? -1 : 1))
  const acabou = c.dia >= diasDoAno(c.mundo)
  const rng = criarRng(`${c.semente}:propostas:${semanaAbsoluta(c)}`)
  const { propostas, negociosPorJanela, negociosDaDirecao } = MERCADO.ia
  const querem = sortear(rng) < (c.mercado.aVenda.length > 0 ? propostas.comVenda : propostas.semVenda)
  const procuram = sortear(rng) < propostas.preContrato
  if (aberta) {
    let d: Domingo = { c, restam: acabou || !querem ? 0 : c.mercado.aVenda.length > 0 ? 2 : 1, moveram: new Set() }
    for (const t of ordem) if ((d.c.mercado.negocios?.[t.id] ?? 0) < (t.id === c.timeId ? negociosDaDirecao : negociosPorJanela)) d = reforcar(d, t.id, t.tier1)
    c = d.c
  }
  return procuram && !acabou && finalDoAno(c) ? procurarPreContrato(c, ordem.filter((t) => t.tier1 && t.id !== c.timeId)) : c
}

/** Com o saldo negativo há tempo demais, a direção vende quem vale mais entre os que têm outro na posição. Sem janela ou sem comprador, nada acontece. */
export function venderPelaDirecao(c: Carreira): Carreira {
  if (!janelaAberta({ ...c, dia: c.dia - 1 })) return c
  const meus = c.mundo.jogadores.filter((j) => j.timeId === c.timeId)
  const fila = meus.filter((j) => !c.mercado.preContratos[j.id] && meus.some((x) => x !== j && x.posicao === j.posicao))
    .map((j) => ({ j, valor: valorPara(c, j, c.timeId) })).sort((a, b) => b.valor - a.valor || (a.j.id < b.j.id ? -1 : 1))
  const times = c.mundo.times.filter((t) => t.id !== c.timeId).map((t) => ({ id: t.id, ...forcaDe(c, t.id) }))
  for (const { j, valor } of fila) {
    const comprador = times.filter((t) => c.mercado.caixa[t.id]! >= valor && cabe(c, j, t.id, folgaNaFolha(c, t.id)))
      .sort((a, b) => a.titulares[j.posicao] - b.titulares[j.posicao] || b.over - a.over || (a.id < b.id ? -1 : 1))[0]
    if (!comprador) continue
    const feita = transferir(c, { jogadorId: j.id, para: comprador.id, valor, pelaDirecao: true, contrato: contratoDaIA(c, j, comprador.id, fimDoContrato(c, anosPelaIdade(j))) })
    return cortarExcesso(feita, comprador.id)
  }
  return c
}

/** Aceitar, recusar ou pedir mais. O time pode desistir se o pedido passa do que ele paga, ou se ele já não pode cumprir. */
export function responderProposta(c: Carreira, id: string, resposta: 'aceitar' | 'recusar' | { pedir: number }): { carreira: Carreira; resposta: 'feito' | 'desistiu' } {
  const p = c.mercado.propostas.find((x) => x.id === id)
  if (!p) throw new Error('Esta proposta não vale mais.')
  const sem = semProposta(c, id)
  if (p.tipo === 'preContrato') {
    if (resposta !== 'aceitar') throw new Error('Um pré-contrato não pode ser recusado: renove com o jogador.')
    const carreira = fecharPreContrato(c, p)
    return { carreira, resposta: carreira.mercado.preContratos[p.jogadorId] ? 'feito' : 'desistiu' }
  }
  if (resposta === 'recusar') return { carreira: sem, resposta: 'feito' }
  const valor = typeof resposta === 'object' ? resposta.pedir : p.valor
  const j = c.mundo.jogadores.find((x) => x.id === p.jogadorId)
  const pode = j?.timeId === c.timeId && valor <= p.valor * MERCADO.ia.aceitaAMais && valor <= c.mercado.caixa[p.timeId]! && cabe(c, j, p.timeId, folgaNaFolha(c, p.timeId))
  if (!pode) return { carreira: sem, resposta: 'desistiu' }
  const feita = transferir(c, { jogadorId: j.id, para: p.timeId, valor, contrato: contratoDaIA(c, j, p.timeId, fimDoContrato(c, anosPelaIdade(j))) })
  return { carreira: cortarExcesso(feita, p.timeId), resposta: 'feito' }
}

export function porAVenda(c: Carreira, jogadorId: string, sim: boolean): Carreira {
  if (!c.mundo.jogadores.some((j) => j.id === jogadorId && j.timeId === c.timeId)) throw new Error(`"${jogadorId}" não está no seu time.`)
  const outros = c.mercado.aVenda.filter((x) => x !== jogadorId)
  return comMercado(c, { aVenda: sim ? [...outros, jogadorId] : outros })
}
