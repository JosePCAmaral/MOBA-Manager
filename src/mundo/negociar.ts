import { BASE, MERCADO } from '../motor/constantes'
import { qualidadeDaStaff } from '../motor/escalar'
import { calcularOver } from '../motor/jogador'
import { regrasDaLiga } from '../motor/regras'
import { criarRng, sortear, sortearEntre } from '../motor/rng'
import type { Jogador, Posicao } from '../tipos'
import { liberar, taparBuracos } from './base'
import type { Carreira } from './carreira'
import { chegando, comMovimento, finalDoAno, folgaFirme, multaDe, podePagar, salarioNaLiga, semPendencias, valorDeMercado, type Contrato, type Conversa } from './contratos'
import { lancar, motivoDoSaldo, movimentar } from './financas'
import { overDaEscalacao } from './desempenho'
import { faixaPotencial, janelaAberta, proximaJanela, ultimaAbertura } from './staff'
import { diasDoAno } from './temporada'
import { escalarNaCarreira, semTitular } from './vestiario'

export type NivelDaMulta = 'baixa' | 'normal' | 'alta'
export interface Termos { salario: number; anos: 1 | 2 | 3; multa: NivelDaMulta; titularidade: boolean }
export interface Filtros {
  texto: string; posicao?: Posicao; ligaId?: string; idadeMaxima?: number; overMinimo?: number; precoMaximo?: number; situacao?: 'livre' | 'ultimoAno'
}
type SemSalario = Omit<Termos, 'salario'>

const timeDe = (c: Carreira, timeId: string) => c.mundo.times.find((t) => t.id === timeId)!
const ligaDe = (c: Carreira, timeId: string) => c.mundo.ligas.find((l) => l.id === timeDe(c, timeId).ligaId)!
const acharJogador = (c: Carreira, id: string): Jogador => {
  const j = c.mundo.jogadores.find((x) => x.id === id)
  if (!j) throw new Error(`O jogador "${id}" não existe.`)
  return j
}
const comMercado = (c: Carreira, parte: Partial<Carreira['mercado']>): Carreira => ({ ...c, mercado: { ...c.mercado, ...parte } })
const comConversa = (c: Carreira, id: string, conversa: Conversa) => comMercado(c, { conversas: { ...c.mercado.conversas, [id]: conversa } })
/** Fechar e abrir o jogo não muda a resposta: o acaso só depende do jogador, do time e da janela. */
const acaso = (c: Carreira, assunto: string, jogadorId: string, timeId: string) => criarRng(`${c.semente}:${assunto}:${jogadorId}:${timeId}:${ultimaAbertura(c)}`)

/** Se dá para trocar jogadores hoje. Com o ano terminado, só na próxima temporada. */
export const mercadoAberto = (c: Carreira) => c.dia < diasDoAno(c.mundo) && janelaAberta(c)

/** O valor do jogador aos olhos de um time: a estimativa vem do olheiro dele, nunca do potencial verdadeiro. */
export function valorPara(c: Carreira, j: Jogador, timeId: string): number {
  const { de, ate } = faixaPotencial(j, qualidadeDaStaff(c.mundo, timeId, 'olheiro'))
  return valorDeMercado(c, j, (de + ate) / 2)
}

const ehTitular = (c: Carreira, j: Jogador) => escalarNaCarreira(c, j.timeId).jogadores[j.posicao].id === j.id
export const ultimoAno = (c: Carreira, jogadorId: string) => (c.mercado.contratos[jogadorId]?.fim ?? Infinity) <= c.temporada.numero

/** O que o clube quer ao começar, e até onde ele desce. */
export function precoDoClube(c: Carreira, j: Jogador, paraTimeId: string): { pedido: number; minimo: number } {
  const minimo = Math.round(valorPara(c, j, j.timeId) * (ehTitular(c, j) ? 1 + MERCADO.clube.porTitular : 1))
  return { minimo, pedido: Math.round(minimo * sortearEntre(acaso(c, 'clube', j.id, paraTimeId), 1, MERCADO.clube.pedidoMaximo)) }
}

/** O pedido do clube nesta altura da conversa. Uma conversa só com o jogador ainda não tem pedido. */
export const pedidoDoClube = (c: Carreira, jogadorId: string): number =>
  c.mercado.conversas[jogadorId]?.pedido || precoDoClube(c, acharJogador(c, jogadorId), c.timeId).pedido

/** O salário por ano que o jogador pede a um time, com estes termos. */
export function salarioPedido(c: Carreira, j: Jogador, timeId: string, t: SemSalario): number {
  const { doAtual, variacao, titularidade, semClube, porMulta, porAno } = MERCADO.jogador
  const desconto = j.timeId !== '' ? 1 : c.mercado.semTime?.includes(j.id) ? semClube.parado : semClube.recente
  const base = Math.max(desconto * salarioNaLiga(c.mercado, calcularOver(j), timeDe(c, timeId).ligaId), doAtual * (c.mercado.contratos[j.id]?.salario ?? 0))
  const nivel = { baixa: 0, normal: 1, alta: 2 }[t.multa]
  // Quem é novo prefere contrato curto, e quem já passou do auge, longo.
  const anos = (t.anos - 1) * (j.idade <= porAno.novoAte ? porAno.peso : j.idade >= porAno.velhoDesde ? -porAno.peso : 0)
  return Math.round(base * sortearEntre(acaso(c, 'jogador', j.id, timeId), variacao.de, variacao.ate) * (t.titularidade ? 1 - titularidade : 1) * (1 + porMulta * nivel) * (1 + anos))
}
export const pedidoDoJogador = (c: Carreira, jogadorId: string, t: SemSalario): number => salarioPedido(c, acharJogador(c, jogadorId), c.timeId, t)
/** Ele aceita um pouco menos do que pede, e quanto ninguém sabe. */
const aceitaSalario = (c: Carreira, j: Jogador, timeId: string, t: Termos) =>
  t.salario >= salarioPedido(c, j, timeId, t) * (1 - MERCADO.jogador.descontoMaximo * sortear(acaso(c, 'desconto', j.id, timeId)))

/** Se o jogador acha o time à altura dele. Sem clube, ele aceita descer mais. */
export const aceitaOTime = (c: Carreira, j: Jogador, timeId: string, overDoTime = overDaEscalacao(escalarNaCarreira(c, timeId))) =>
  calcularOver(j) <= overDoTime + (j.timeId === '' ? MERCADO.recusa.livre : MERCADO.recusa.comTime)

/** A última temporada de um contrato novo. Assinado na parte final do ano, ele conta a partir da seguinte. */
export const fimDoContrato = (c: Carreira, anos: number) => c.temporada.numero + anos - (finalDoAno(c) ? 0 : 1)

export function montarContrato(c: Carreira, j: Jogador, timeId: string, t: Termos, fim: number): Contrato {
  return { salario: t.salario, fim, multa: multaDe(c, j, timeDe(c, timeId).ligaId, fim - c.temporada.numero, MERCADO.multa[t.multa]), titularidade: t.titularidade }
}

/** Por que o elenco principal não recebe mais este jogador. Conta quem já acertou para o ano que vem. */
export function semLugar(c: Carreira, j: Jogador, timeId: string): string | null {
  const elenco = [...c.mundo.jogadores.filter((x) => x.timeId === timeId), ...chegando(c, timeId)]
  if (elenco.length >= BASE.elencoMaximo) return `O elenco já tem ${BASE.elencoMaximo} jogadores, contando quem vai chegar.`
  const liga = ligaDe(c, timeId)
  const limite = regrasDaLiga(c.mundo, liga.id).estrangeiros
  if (j.regiaoId !== liga.regiaoId && elenco.filter((x) => x.regiaoId !== liga.regiaoId).length >= limite) return `O elenco já tem ${limite} estrangeiros, o limite da liga.`
  return null
}

const SEM_FOLHA = `Os salários passariam de ${Math.round(MERCADO.folhaMaxima * 100)}% do orçamento.`
const CONVERSA_TERMINOU = 'A conversa terminou. Dá para tentar de novo quando a próxima janela abrir.'
/** O salário mais baixo que pode dar certo. */
const menorSalario = (c: Carreira, j: Jogador) =>
  Math.min(...([1, 3] as const).map((anos) => salarioPedido(c, j, c.timeId, { anos, multa: 'baixa', titularidade: true }))) * (1 - MERCADO.jogador.descontoMaximo)

/** Como dá para contratar o jogador hoje. Com o clube acertado, é compra. Nulo: de nenhum jeito. */
export function caminho(c: Carreira, j: Jogador): 'livre' | 'compra' | 'preContrato' | null {
  if (mercadoAberto(c)) return j.timeId === '' ? 'livre' : 'compra'
  return podePreContrato(c, j) ? 'preContrato' : null
}
/** No último ano, na parte final dele, o jogador pode acertar com outro time sem o clube receber. */
export const podePreContrato = (c: Carreira, j: Jogador) => j.timeId !== '' && ultimoAno(c, j.id) && finalDoAno(c)

/** O texto que a tela mostra no lugar de negociar. Nulo: pode. */
export function impedimento(c: Carreira, jogadorId: string): string | null {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)
  if (!j) return 'Este jogador não está mais em atividade.'
  if (j.timeId === c.timeId) return `${j.nick} já está no seu time.`
  const acerto = c.mercado.preContratos[j.id]
  if (acerto) return `${j.nick} já acertou com ${acerto.timeId === c.timeId ? 'o seu time' : timeDe(c, acerto.timeId).nome} para a próxima temporada.`
  const conversa = c.mercado.conversas[j.id]
  if (conversa?.encerrada) return CONVERSA_TERMINOU
  const saldo = motivoDoSaldo(c)
  if (saldo !== null) return saldo
  const como = caminho(c, j)
  if (!como) {
    const janela = proximaJanela(c)
    return !janela ? 'O calendário desta carreira não tem janela de contratação.' : janela.aberta ? 'O ano terminou. O mercado volta na próxima temporada.'
      : `A janela abre na semana ${janela.semana}${janela.anoQueVem ? ' da próxima temporada' : ''}.`
  }
  if (!aceitaOTime(c, j, c.timeId)) return `${j.nick} procura um time mais forte.`
  const lugar = semLugar(c, j, c.timeId)
  if (lugar) return lugar
  const sai = podePreContrato(c, j)
  if (como === 'compra' && !sai && !conversa?.acordo && Math.min(pedidoDoClube(c, j.id) * MERCADO.clube.aceitaDesde, c.mercado.contratos[j.id]?.multa ?? Infinity) > c.mercado.caixa[c.timeId]!) return 'O caixa não cobre o que o clube pede.'
  return podePagar(c, c.timeId, { agora: 0, porAno: menorSalario(c, j) }, sai) === 'sim' ? null : SEM_FOLHA
}

export type RespostaDoClube = 'aceita' | 'contraproposta' | 'encerrada'
export type RespostaDoJogador = 'aceita' | 'querMais' | 'encerrada'

/** Uma oferta pelo passe. A partir da multa, o clube não tem escolha. */
export function proporAoClube(c: Carreira, jogadorId: string, valor: number): { carreira: Carreira; resposta: RespostaDoClube } {
  const j = acharJogador(c, jogadorId)
  const motivo = impedimento(c, jogadorId)
  if (motivo !== null) throw new Error(motivo)
  if (caminho(c, j) !== 'compra') throw new Error('Não há clube com quem negociar agora.')
  if (valor > c.mercado.caixa[c.timeId]!) throw new Error('O caixa não cobre a oferta.')
  c = comMercado(c, { cuido: true })
  const { minimo } = precoDoClube(c, j, c.timeId)
  const conversa = { ...(c.mercado.conversas[jogadorId] ?? { rodadas: 0, acordo: null, encerrada: false }), pedido: pedidoDoClube(c, jogadorId) }
  if (conversa.acordo !== null) return { carreira: c, resposta: 'aceita' }
  const { aceitaDesde, ofensa, rodadas, desce } = MERCADO.clube
  if (valor >= c.mercado.contratos[jogadorId]!.multa || valor >= aceitaDesde * conversa.pedido) return { carreira: comConversa(c, jogadorId, { ...conversa, rodadas: 0, acordo: valor }), resposta: 'aceita' }
  const feitas = conversa.rodadas + 1
  if (valor < ofensa * conversa.pedido || feitas >= rodadas) return { carreira: comConversa(c, jogadorId, { ...conversa, rodadas: feitas, encerrada: true }), resposta: 'encerrada' }
  const novo = Math.round(conversa.pedido - (conversa.pedido - minimo) * desce)
  return { carreira: comConversa(c, jogadorId, { ...conversa, rodadas: feitas, pedido: novo }), resposta: 'contraproposta' }
}

/** Se, assinando hoje, ele já vem. Senão, chega na próxima temporada, e um acordo com o clube não vale mais. */
export const chegaAgora = (c: Carreira, jogadorId: string): boolean =>
  mercadoAberto(c) && (acharJogador(c, jogadorId).timeId === '' || (c.mercado.conversas[jogadorId]?.acordo ?? null) !== null)

/** Se um contrato novo deixa sem folha quem já acertou de chegar na próxima temporada. */
const tiraDeQuemChega = (c: Carreira, j: Jogador, salario: number) =>
  chegando(c, j.timeId).length > 0 && salario - (ultimoAno(c, j.id) ? 0 : c.mercado.contratos[j.id]!.salario) > folgaFirme(c, j.timeId)

/** Por que o dinheiro não dá para estes termos. Nulo: dá. */
export function motivoDosTermos(c: Carreira, jogadorId: string, salario: number): string | null {
  const j = acharJogador(c, jogadorId)
  const meu = j.timeId === c.timeId
  const agora = !meu && chegaAgora(c, jogadorId)
  const acordo = agora ? c.mercado.conversas[jogadorId]?.acordo ?? 0 : 0
  if (meu && tiraDeQuemChega(c, j, salario)) return `Faltaria folha para a chegada de ${chegando(c, c.timeId).map((x) => x.nick).join(' e ')} na próxima temporada.`
  const pode = podePagar(c, c.timeId, { agora: acordo, porAno: salario - (meu ? c.mercado.contratos[jogadorId]?.salario ?? 0 : 0) }, !meu && !agora)
  return pode === 'sim' ? null : pode === 'caixa' ? 'O caixa não cobre o que você acertou com o clube.' : SEM_FOLHA
}

/** Uma tentativa com o jogador: aceita, pede mais ou, na última, encerra. */
function tentar(c: Carreira, j: Jogador, t: Termos): { carreira: Carreira; resposta: RespostaDoJogador } {
  if (aceitaSalario(c, j, c.timeId, t)) return { carreira: c, resposta: 'aceita' }
  const conversa = c.mercado.conversas[j.id] ?? { rodadas: 0, pedido: 0, acordo: null, encerrada: false }
  const rodadas = conversa.rodadas + 1
  const encerrada = rodadas >= MERCADO.jogador.tentativas
  return { carreira: comConversa(c, j.id, { ...conversa, rodadas, encerrada }), resposta: encerrada ? 'encerrada' : 'querMais' }
}

/** Com o acordo do clube ou sem clube, ele chega hoje. No fim do contrato, sem acordo, chega na virada do ano. */
export function proporAoJogador(c: Carreira, jogadorId: string, t: Termos): { carreira: Carreira; resposta: RespostaDoJogador } {
  const j = acharJogador(c, jogadorId)
  const acordo = c.mercado.conversas[jogadorId]?.acordo ?? null
  const agora = chegaAgora(c, jogadorId)
  const motivo = impedimento(c, jogadorId) ?? (agora || podePreContrato(c, j) ? motivoDosTermos(c, jogadorId, t.salario) : 'Falta o acordo com o clube.')
  if (motivo !== null) throw new Error(motivo)
  const r = tentar(comMercado(c, { cuido: true }), j, t)
  if (r.resposta !== 'aceita') return r
  c = r.carreira
  if (agora) return { carreira: transferir(c, { jogadorId, para: c.timeId, valor: acordo ?? 0, contrato: montarContrato(c, j, c.timeId, t, fimDoContrato(c, t.anos)) }), resposta: 'aceita' }
  const contrato = montarContrato(c, j, c.timeId, t, c.temporada.numero + t.anos)
  return { carreira: acertarPreContrato(c, jogadorId, c.timeId, contrato), resposta: 'aceita' }
}

export function acertarPreContrato(c: Carreira, jogadorId: string, timeId: string, contrato: Contrato): Carreira {
  const limpa = semPendencias(c, jogadorId)
  return comMercado(limpa, { preContratos: { ...limpa.mercado.preContratos, [jogadorId]: { timeId, contrato } } })
}

/** O texto no lugar do botão de renovar. Nulo: pode. */
export function podeRenovar(c: Carreira, jogadorId: string): string | null {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)
  const contrato = c.mercado.contratos[jogadorId]
  if (j?.timeId !== c.timeId || !contrato) return 'Este jogador não tem contrato com o seu time.'
  const acerto = c.mercado.preContratos[jogadorId]
  if (acerto) return `${j.nick} já acertou com ${timeDe(c, acerto.timeId).nome} para a próxima temporada.`
  if (contrato.fim > c.temporada.numero + 1) return `O contrato vai até a temporada ${contrato.fim}. Dá para renovar a partir do penúltimo ano.`
  if (!aceitaOTime(c, j, c.timeId)) return `${j.nick} procura um time mais forte e não quer renovar.`
  return c.mercado.conversas[jogadorId]?.encerrada ? CONVERSA_TERMINOU : null
}
export const fimDaRenovacao = (c: Carreira, jogadorId: string, anos: number) => Math.max(c.mercado.contratos[jogadorId]!.fim, c.temporada.numero) + anos

function comContratoNovo(c: Carreira, jogadorId: string, contrato: Contrato): Carreira {
  const limpa = semPendencias(c, jogadorId)
  const { presencas: _, ...estado } = limpa.vestiario.jogadores[jogadorId]!
  return {
    ...comMercado(limpa, { contratos: { ...limpa.mercado.contratos, [jogadorId]: contrato } }),
    vestiario: { ...limpa.vestiario, jogadores: { ...limpa.vestiario.jogadores, [jogadorId]: estado } },
  }
}

/** Os anos somam ao contrato de hoje, e o salário novo vale já. */
export function renovar(c: Carreira, jogadorId: string, t: Termos): { carreira: Carreira; resposta: RespostaDoJogador } {
  const motivo = podeRenovar(c, jogadorId) ?? motivoDosTermos(c, jogadorId, t.salario)
  if (motivo !== null) throw new Error(motivo)
  const j = acharJogador(c, jogadorId)
  const r = tentar(c, j, t)
  if (r.resposta !== 'aceita') return r
  return { carreira: comContratoNovo(c, jogadorId, montarContrato(c, j, c.timeId, t, fimDaRenovacao(c, jogadorId, t.anos))), resposta: 'aceita' }
}

const marcar = (lista: string[], id: string, sim: boolean) => (sim ? [...lista.filter((x) => x !== id), id] : lista.filter((x) => x !== id))

/** Quem cuida das contratações do meu time: eu ou a direção. */
export const cuidarDasContratacoes = (c: Carreira, eu: boolean): Carreira => comMercado(c, { cuido: eu })

export function naoRenovar(c: Carreira, jogadorId: string, sim: boolean): Carreira {
  if (acharJogador(c, jogadorId).timeId !== c.timeId) throw new Error(`"${jogadorId}" não está no seu time.`)
  return comMercado(c, { naoRenovar: marcar(c.mercado.naoRenovar, jogadorId, sim) })
}

/** A única que troca o time de alguém com contrato: move, cobra, paga, cobre a vaga de quem vendeu e anota. `vemDe`: de onde, se o contrato antigo já acabou. */
export function transferir(c: Carreira, p: { jogadorId: string; para: string; valor: number; contrato: Contrato; pelaMulta?: boolean; pelaDirecao?: boolean; vemDe?: string }): Carreira {
  const j = acharJogador(c, p.jogadorId)
  const de = j.timeId
  if (de === p.para) throw new Error(`"${j.id}" já está neste time.`)
  c = semTitular(semPendencias(c, j.id), j.id)
  const { presencas: _, ...estado } = c.vestiario.jogadores[j.id]!
  c = movimentar(c, p.para, 'contratacoes', -p.valor)
  if (de !== '') c = movimentar(c, de, 'vendas', p.valor)
  c = comMovimento({
    ...c,
    mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((x) => (x.id === j.id ? { ...x, timeId: p.para } : x)) },
    vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, [j.id]: { ...estado, moral: 0, semanasParado: 0, foco: { tipo: 'tecnico' }, intensidade: 'normal' } } },
    mercado: {
      ...c.mercado, contratos: { ...c.mercado.contratos, [j.id]: p.contrato },
      ...(c.mercado.semTime && { semTime: c.mercado.semTime.filter((x) => x !== j.id) }),
    },
  }, { jogadorId: j.id, nick: j.nick, de: p.vemDe ?? de, para: p.para, valor: p.valor, ...(p.pelaMulta && { pelaMulta: true }), ...(p.pelaDirecao && { pelaDirecao: true }) })
  return de === '' ? c : taparBuracos(c, de)
}

const TERMOS_DA_DIRECAO: SemSalario = { anos: 2, multa: 'normal', titularidade: false }

/** Um time renova, dos titulares aos reservas, quem está no último ano, aceita ficar e cabe na folha. `porReserva`: o salário mais alto de um reserva. `so`: apenas este jogador. `ate`: com tantos certos para o ano que vem, nenhum reserva renova. */
export function renovarElenco(c: Carreira, timeId: string, { termos = () => TERMOS_DA_DIRECAO, porReserva = Infinity, so, ate = Infinity }: { termos?: (j: Jogador) => SemSalario; porReserva?: number; so?: string | undefined; ate?: number } = {}): Carreira {
  const elenco = c.mundo.jogadores.filter((j) => j.timeId === timeId).sort((a, b) => calcularOver(b) - calcularOver(a) || (a.id < b.id ? -1 : 1))
  // Alguém pode ter acabado de se aposentar: uma posição sem ninguém não conta.
  const titulares = elenco.filter((j, i) => elenco.findIndex((x) => x.posicao === j.posicao) === i)
  const overDoTime = titulares.reduce((s, j) => s + calcularOver(j), 0) / titulares.length
  const fila = [...titulares, ...elenco.filter((j) => !titulares.includes(j))]
  for (const j of fila) {
    if ((so !== undefined && j.id !== so) || !ultimoAno(c, j.id) || c.mercado.preContratos[j.id] || c.mercado.naoRenovar.includes(j.id) || !aceitaOTime(c, j, timeId, overDoTime)) continue
    const t = termos(j)
    const salario = salarioPedido(c, j, timeId, t)
    if (!titulares.includes(j) && (salario > porReserva || elenco.filter((x) => !ultimoAno(c, x.id)).length >= ate)) continue
    if (tiraDeQuemChega(c, j, salario)) continue
    if (podePagar(c, timeId, { agora: 0, porAno: salario - c.mercado.contratos[j.id]!.salario }, true) !== 'sim') continue
    c = comContratoNovo(c, j.id, montarContrato(c, j, timeId, { ...t, salario }, c.temporada.numero + t.anos))
  }
  return c
}

/** Na virada: quem não renovou fica livre, e depois chegam os pré-contratos. Se não couber mais, o jogador fica livre. */
export function cumprirContratos(c: Carreira): Carreira {
  const acertos = Object.entries(c.mercado.preContratos)
  const antes = new Map(c.mundo.jogadores.map((j) => [j.id, j.timeId]))
  for (const j of c.mundo.jogadores) if (j.timeId !== '' && (ultimoAno(c, j.id) || c.mercado.preContratos[j.id])) c = liberar(c, j.id)
  // Na academy, quem tinha contrato do time principal continua como os outros jovens.
  const daBase = new Set((c.base?.jovens ?? []).map((j) => j.id))
  c = comMercado(c, { preContratos: {}, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).filter(([id, x]) => !daBase.has(id) || x.fim > c.temporada.numero)) })
  for (const [id, { timeId, contrato }] of acertos) {
    const j = c.mundo.jogadores.find((x) => x.id === id)
    if (!j || semLugar(c, j, timeId) !== null || podePagar(c, timeId, { agora: 0, porAno: contrato.salario }) !== 'sim') continue
    c = transferir(c, { jogadorId: id, para: timeId, valor: 0, contrato, vemDe: antes.get(id)! })
  }
  return c
}

/** O salário até o fim da temporada, pago agora. */
export const custoDeDispensar = (c: Carreira, jogadorId: string): number =>
  Math.round((c.mercado.contratos[jogadorId]?.salario ?? 0) * Math.max(0, 1 - c.dia / diasDoAno(c.mundo)))

/** O texto no lugar do botão de dispensar. Nulo: pode. */
export function motivoParaDispensar(c: Carreira, jogadorId: string): string | null {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)
  if (j?.timeId !== c.timeId) return 'Este jogador não está no seu time.'
  if (!c.mundo.jogadores.some((x) => x.timeId === c.timeId && x.posicao === j.posicao && x.id !== j.id)) return 'Para dispensar, tenha outro jogador na posição.'
  return custoDeDispensar(c, jogadorId) > c.mercado.caixa[c.timeId]! ? 'O caixa não cobre os salários até o fim do ano.' : null
}

/** O contrato acaba hoje, e o jogador fica sem time. */
export function dispensarDoTime(c: Carreira, jogadorId: string): Carreira {
  const motivo = motivoParaDispensar(c, jogadorId)
  if (motivo !== null) throw new Error(motivo)
  return comMovimento(liberar(lancar(c, 'dispensas', -custoDeDispensar(c, jogadorId)), jogadorId), { jogadorId, nick: acharJogador(c, jogadorId).nick, de: c.timeId, para: '', valor: 0 })
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Todos os que não são meus, do maior over ao menor. `fim`: a última temporada do contrato. */
export function buscar(c: Carreira, f: Filtros): { jogador: Jogador; valor: number; fim: number | null }[] {
  const ligaDo = new Map(c.mundo.times.map((t) => [t.id, t.ligaId]))
  // Quem está sem time aparece com as ligas da região dele.
  const regiaoDaLiga = c.mundo.ligas.find((l) => l.id === f.ligaId)?.regiaoId
  const texto = semAcento(f.texto.trim())
  return c.mundo.jogadores.filter((j) => j.timeId !== c.timeId && semAcento(j.nick).includes(texto)
    && (f.posicao === undefined || j.posicao === f.posicao) && (f.ligaId === undefined || (j.timeId === '' ? j.regiaoId === regiaoDaLiga : ligaDo.get(j.timeId) === f.ligaId))
    && (f.idadeMaxima === undefined || j.idade <= f.idadeMaxima)
    && (f.situacao === undefined || (f.situacao === 'livre' ? j.timeId === '' : j.timeId !== '' && ultimoAno(c, j.id))))
    .map((jogador) => ({ jogador, over: calcularOver(jogador) })).filter((x) => f.overMinimo === undefined || x.over >= f.overMinimo)
    .sort((a, b) => b.over - a.over || (a.jogador.id < b.jogador.id ? -1 : 1))
    .map(({ jogador }) => ({ jogador, valor: valorPara(c, jogador, c.timeId), fim: c.mercado.contratos[jogador.id]?.fim ?? null }))
    .filter((x) => f.precoMaximo === undefined || x.valor <= f.precoMaximo)
}
