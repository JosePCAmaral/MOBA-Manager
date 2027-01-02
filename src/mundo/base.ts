import { BASE, ESTADO, GERACOES, MERCADO, STAFF } from '../motor/constantes'
import { qualidadeDaStaff } from '../motor/escalar'
import { calcularOver } from '../motor/jogador'
import { regrasDaLiga } from '../motor/regras'
import { criarRng, sortear } from '../motor/rng'
import { CATEGORIAS_BASE, POSICOES, type Atributo, type CategoriaBase, type Jogador, type Posicao } from '../tipos'
import type { Carreira } from './carreira'
import { competicaoEmAndamento, criarTemporadaDaBase, refazerVagas } from './competicoesDaBase'
import { chegando, comMovimento, folgaNaFolha, podePagar, salarioNaLiga, semPendencias, type Contrato } from './contratos'
import { lancar, motivoDoSaldo } from './financas'
import { focoDoTecnico, treinarSemana } from './evolucao'
import { completarLivres, contratoDeReferencia, criarJovem, nivelDaRegiao, porNoElenco, semSoloQ, tirarDoMundo } from './geracoes'
import { comHistorico, comProfissionais, completarSoloQ, podarSoloQ, regioesDaSoloQ } from './soloq'
import { fimDe, semanaAbsoluta, semanasDoAno, type Temporada } from './temporada'
import { estadoNeutro, semTitular, type EstadoJogador, type Foco } from './vestiario'

export interface NumerosSoloQ {
  pontos: number
  jogos: number
  vitorias: number
  abates: number
  mortes: number
  assistencias: number
  campeoes: Record<string, { jogos: number; vitorias: number }>
}

/** Quem ainda não está no elenco principal de ninguém. Na soloQ, `timeId` é vazio. */
export interface Jovem extends Jogador {
  categoria: CategoriaBase | 'soloq'
  progresso: Partial<Record<Atributo, number>>
  foco: Foco
  jogosNaSemana: number
  /** 0 a 1 */
  observado: number
  soloq: NumerosSoloQ
  /** Como ele estava quando desceu do time principal. */
  aoDescer?: Pick<EstadoJogador, 'forma' | 'moral' | 'energia' | 'ultimas'> & { semana: number }
}

export interface Base {
  jovens: Jovem[]
  /** timeId -> se cada categoria existe. Só times de tier 1. */
  times: Record<string, Record<CategoriaBase, boolean>>
  temporadas: Record<CategoriaBase, Temporada>
  /** Ids dos jovens que o olheiro acompanha. */
  observando: string[]
  /** jogadorId -> os números na soloQ de quem joga a liga principal da minha região. Falta nas carreiras de antes dele, até a próxima abertura. */
  profissionais?: Record<string, NumerosSoloQ>
  /** O que mudou na minha base na última virada do ano. */
  relatorio: { jovemId: string; nick: string; texto: 'subiu' | 'saiu' | 'assinou' }[]
  /** Observações que terminaram no último domingo. */
  completos: string[]
  /** Se cuidei da base neste ano. Se não, a direção completa as vagas na virada. */
  mexi: boolean
}

export interface Aposentado { jogadorId: string; nick: string; posicao: Posicao; timeId: string; idade: number; over: number; temporada: number }

/** O que a tela pode pedir. */
export type AcaoDaBase = { tipo: 'subir'; id: string; para: 'academy' | 'principal' } | { tipo: 'assinar'; id: string; para: CategoriaBase } | { tipo: 'descer'; id: string } | { tipo: 'dispensar'; id: string }
  | { tipo: 'criar'; categoria: CategoriaBase } | { tipo: 'encerrar'; categoria: CategoriaBase }

const NOME: Record<CategoriaBase, string> = { academy: 'academy', trainee: 'trainee' }

const timeDe = (c: Carreira, timeId: string) => c.mundo.times.find((t) => t.id === timeId)!
const ligaDe = (c: Carreira, timeId: string) => c.mundo.ligas.find((l) => l.id === timeDe(c, timeId).ligaId)!
const elencoDe = (c: Carreira, timeId: string) => c.mundo.jogadores.filter((j) => j.timeId === timeId)
export const jovensDe = (c: Carreira, timeId: string, cat: CategoriaBase): Jovem[] => (c.base?.jovens ?? []).filter((j) => j.timeId === timeId && j.categoria === cat)
const comJovens = (c: Carreira, jovens: Jovem[]): Carreira => ({ ...c, base: { ...c.base!, jovens } })
const mudarJovem = (c: Carreira, id: string, extra: Partial<Jovem>) => comJovens(c, c.base!.jovens.map((j) => (j.id === id ? { ...j, ...extra } : j)))
const semJovem = (c: Carreira, id: string) => comJovens(c, c.base!.jovens.filter((j) => j.id !== id))

/** Por que não cabe mais um no elenco principal. */
export function motivoDoElenco(c: Carreira, timeId: string, j: Jovem): string | null {
  const liga = ligaDe(c, timeId)
  const elenco = [...elencoDe(c, timeId), ...chegando(c, timeId)]
  if (j.idade < BASE.idadeDoPrincipal) return `Só dá para subir ao time principal a partir dos ${BASE.idadeDoPrincipal} anos.`
  if (elenco.length >= BASE.elencoMaximo) return `O elenco principal já tem ${BASE.elencoMaximo} jogadores, contando quem vai chegar.`
  const limite = regrasDaLiga(c.mundo, liga.id).estrangeiros
  if (j.regiaoId !== liga.regiaoId && elenco.filter((x) => x.regiaoId !== liga.regiaoId).length >= limite) return `O elenco já tem ${limite} estrangeiros, o limite da liga.`
  // Quem desceu com contrato já pesa na folha.
  const porAno = c.mercado.contratos[j.id] ? 0 : salarioNaLiga(c.mercado, calcularOver(j), liga.id)
  return podePagar(c, timeId, { agora: 0, porAno }) === 'sim' ? null : `O salário passaria de ${Math.round(MERCADO.folhaMaxima * 100)}% do orçamento com salários e base.`
}

const semVaga = (c: Carreira, timeId: string, cat: CategoriaBase) =>
  jovensDe(c, timeId, cat).length >= BASE.tamanho[cat] ? `O ${NOME[cat]} já tem ${BASE.tamanho[cat]} jovens, o máximo.`.replace('O academy', 'A academy') : null
const naoExiste = (cat: CategoriaBase) => (cat === 'academy' ? 'Seu time não tem academy.' : 'Seu time não tem trainee.')

/** O texto que a tela mostra quando a ação não dá. Nulo: pode. */
export function motivoParaNao(c: Carreira, acao: AcaoDaBase): string | null {
  const categorias = c.base?.times[c.timeId]
  if (!categorias) return 'Seu time não tem categorias de base.'
  if (acao.tipo === 'criar') {
    if (categorias[acao.categoria]) return `Seu time já tem ${NOME[acao.categoria]}.`
    const saldo = motivoDoSaldo(c)
    if (saldo !== null) return saldo
    const { orcamento } = timeDe(c, c.timeId)
    const { criar, manter } = MERCADO.base[acao.categoria]
    const pode = podePagar(c, c.timeId, { agora: criar * orcamento, porAno: manter * orcamento })
    return pode === 'caixa' ? 'O caixa não cobre o custo de abrir.' : pode === 'folha' ? `A base passaria de ${Math.round(MERCADO.folhaMaxima * 100)}% do orçamento com salários e base.` : null
  }
  if (acao.tipo === 'encerrar') {
    if (!categorias[acao.categoria]) return naoExiste(acao.categoria)
    const jogando = competicaoEmAndamento(c, acao.categoria)
    if (jogando) return `"${jogando.nome}" só termina na semana ${fimDe(jogando)}.`
    const preso = jovensDe(c, c.timeId, acao.categoria).find((j) => c.mercado.contratos[j.id])
    return preso ? `${preso.nick} tem contrato com o time principal. Suba ${preso.nick} antes.` : null
  }
  if (acao.tipo === 'descer') {
    const j = elencoDe(c, c.timeId).find((x) => x.id === acao.id)
    if (!j) return 'Este jogador não está no seu time principal.'
    if (c.mercado.preContratos[j.id]) return `${j.nick} já acertou com outro time para a próxima temporada.`
    if (c.mercado.propostas.some((p) => p.jogadorId === j.id)) return `Responda antes à proposta por ${j.nick}.`
    if (!categorias.academy) return naoExiste('academy')
    if (j.idade > BASE.idadeMaxima.academy) return `Só dá para ir à academy até os ${BASE.idadeMaxima.academy} anos.`
    if (!elencoDe(c, c.timeId).some((x) => x !== j && x.posicao === j.posicao)) return 'Não há mais ninguém nesta posição no time principal.'
    return semVaga(c, c.timeId, 'academy')
  }
  if (acao.tipo === 'assinar') {
    const talento = c.base!.jovens.find((x) => x.id === acao.id && x.categoria === 'soloq')
    if (!talento) return 'Este jogador não está mais na soloQ.'
    if (talento.regiaoId !== ligaDe(c, c.timeId).regiaoId) return 'A base só recebe talentos da sua região.'
    if (!categorias[acao.para]) return naoExiste(acao.para)
    if (talento.idade > BASE.idadeMaxima[acao.para]) return `O ${NOME[acao.para]} só recebe até os ${BASE.idadeMaxima[acao.para]} anos.`.replace('O academy', 'A academy')
    return semVaga(c, c.timeId, acao.para)
  }
  const { id } = acao
  const j = c.base!.jovens.find((x) => x.id === id && x.timeId === c.timeId)
  if (!j) return 'Este jogador não está na sua base.'
  if (acao.tipo === 'dispensar') return c.mercado.contratos[j.id] ? `${j.nick} tem contrato com o time principal até a temporada ${c.mercado.contratos[j.id]!.fim}.` : null
  if (acao.para === 'principal') return motivoDoElenco(c, c.timeId, j)
  if (j.categoria === 'academy') return `${j.nick} já está na academy.`
  return categorias.academy ? semVaga(c, c.timeId, 'academy') : naoExiste('academy')
}

/** Confere a ação e anota que eu cuidei da base neste ano: na virada, ninguém completa as vagas por mim. */
function agirNaBase(c: Carreira, acao: AcaoDaBase, fazer: () => Carreira): Carreira {
  const motivo = motivoParaNao(c, acao)
  if (motivo !== null) throw new Error(motivo)
  const feito = fazer()
  return { ...feito, base: { ...feito.base!, mexi: true } }
}

function porNoPrincipal(c: Carreira, j: Jovem, timeId: string): Carreira {
  const contrato = c.mercado.contratos[j.id] ?? contratoDeReferencia(c, calcularOver(j), timeId, BASE.anosAoSubir)
  const { semana, ...antes } = j.aoDescer ?? { semana: 0 }
  const descansou = 'energia' in antes ? { ...antes, energia: Math.min(0, antes.energia + ESTADO.energiaDoDomingo * (semanaAbsoluta(c) - semana)) } : {}
  return porNoElenco(semJovem(c, j.id), { ...j, timeId }, contrato, { progresso: j.progresso, foco: j.foco, ...descansou })
}

export const subir = (c: Carreira, jovemId: string, para: 'academy' | 'principal'): Carreira => agirNaBase(c, { tipo: 'subir', id: jovemId, para }, () =>
  (para === 'academy' ? mudarJovem(c, jovemId, { categoria: 'academy' }) : porNoPrincipal(c, c.base!.jovens.find((j) => j.id === jovemId)!, c.timeId)))

/** Do time principal para a academy. O contrato continua valendo. */
export const descer = (c: Carreira, jogadorId: string): Carreira => agirNaBase(c, { tipo: 'descer', id: jogadorId }, () => {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)!
  const { progresso, foco, jogosNaSemana, forma, moral, energia, ultimas } = c.vestiario.jogadores[jogadorId]!
  const contrato = c.mercado.contratos[jogadorId]!
  const fora = tirarDoMundo(c, new Set([jogadorId]))
  const jovem: Jovem = { ...j, categoria: 'academy', progresso, foco, jogosNaSemana, observado: 1, soloq: semSoloQ(), aoDescer: { forma, moral, energia, ultimas, semana: semanaAbsoluta(c) } }
  const conversa = c.mercado.conversas[jogadorId]
  return { ...comJovens(fora, [...fora.base!.jovens, jovem]), mercado: { ...fora.mercado, contratos: { ...fora.mercado.contratos, [jogadorId]: contrato }, ...(conversa && { conversas: { ...fora.mercado.conversas, [jogadorId]: conversa } }) } }
})

const paraSoloQ = (c: Carreira, id: string) => mudarJovem(c, id, { categoria: 'soloq', timeId: '', foco: { tipo: 'tecnico' } })

export const dispensar = (c: Carreira, jovemId: string): Carreira => agirNaBase(c, { tipo: 'dispensar', id: jovemId }, () => paraSoloQ(c, jovemId))

/** O talento da soloQ entra na minha base. */
export const assinar = (c: Carreira, jovemId: string, para: CategoriaBase): Carreira => agirNaBase(c, { tipo: 'assinar', id: jovemId, para }, () => {
  const feito = mudarJovem(c, jovemId, { categoria: para, timeId: c.timeId, observado: 1 })
  const sem = (lista: string[]) => lista.filter((id) => id !== jovemId)
  return { ...feito, base: { ...feito.base!, observando: sem(feito.base!.observando), completos: sem(feito.base!.completos) } }
})

const comCategoria = (c: Carreira, cat: CategoriaBase, existe: boolean) =>
  refazerVagas({ ...c, base: { ...c.base!, times: { ...c.base!.times, [c.timeId]: { ...c.base!.times[c.timeId]!, [cat]: existe } } } }, cat)

/** Abre vazia. Ela entra na próxima competição. */
export const criarCategoria = (c: Carreira, cat: CategoriaBase): Carreira => agirNaBase(c, { tipo: 'criar', categoria: cat }, () => {
  const custo = Math.round(MERCADO.base[cat].criar * timeDe(c, c.timeId).orcamento)
  return comCategoria(lancar(c, 'base', -custo), cat, true)
})

/** Fecha a categoria, e quem ficou nela vai para a soloQ. */
export const encerrarCategoria = (c: Carreira, cat: CategoriaBase): Carreira => agirNaBase(c, { tipo: 'encerrar', categoria: cat }, () =>
  comCategoria(jovensDe(c, c.timeId, cat).reduce((x, j) => paraSoloQ(x, j.id), c), cat, false))

export function definirFocoDoJovem(c: Carreira, jovemId: string, foco: Foco): Carreira {
  if (!c.base?.jovens.some((j) => j.id === jovemId && j.timeId === c.timeId)) throw new Error(`"${jovemId}" não está na sua base.`)
  if (foco.tipo === 'campeao' && !c.mundo.campeoes.some((x) => x.id === foco.campeaoId)) throw new Error(`O campeão "${foco.campeaoId}" não existe.`)
  return mudarJovem(c, jovemId, { foco })
}

/** Completa a categoria com talentos gerados: primeiro as posições vazias, depois as que têm menos gente. */
function completarCategoria(c: Carreira, timeId: string, cat: CategoriaBase, idades: { de: number; ate: number }): Carreira {
  const { regiaoId } = ligaDe(c, timeId)
  for (let jovens = jovensDe(c, timeId, cat); jovens.length < BASE.inicial; jovens = jovensDe(c, timeId, cat)) {
    const quantos = (p: Posicao) => jovens.filter((j) => j.posicao === p).length
    const posicao = POSICOES.reduce((m, p) => (quantos(p) < quantos(m) ? p : m))
    const idade = idades.de + Math.floor(sortear(criarRng(`${c.semente}:idade:${c.proximoId}`)) * (idades.ate - idades.de + 1))
    const { jovem, carreira } = criarJovem(c, { regiaoId, posicao, idade, categoria: cat, timeId })
    const pronto: Jovem = timeId === c.timeId ? { ...jovem, observado: 1 } : jovem
    c = comJovens(carreira, [...c.base!.jovens, pronto])
  }
  return c
}

/** Cada time de tier 1 começa com as duas categorias completas. A minha e a soloQ vêm primeiro, e ficam com os nomes do pack. */
export function criarBase(c: Carreira): Carreira {
  const tier1 = new Set(c.mundo.ligas.filter((l) => l.tier === 1).map((l) => l.id))
  const times = c.mundo.times.filter((t) => tier1.has(t.ligaId)).map((t) => t.id).sort((a, b) => Number(b === c.timeId) - Number(a === c.timeId))
  c = {
    ...c, base: {
      jovens: [], times: Object.fromEntries(times.map((id) => [id, { academy: true, trainee: true }])),
      temporadas: {} as Base['temporadas'], observando: [], relatorio: [], completos: [], mexi: false,
    },
  }
  for (const id of times) {
    for (const cat of CATEGORIAS_BASE) c = completarCategoria(c, id, cat, BASE.idadeInicial[cat])
    if (id === times[0]) c = regioesDaSoloQ(c).reduce(completarSoloQ, c)
  }
  return abrirTemporadas(comProfissionais(completarLivres(comHistorico(c, (j) => j.timeId === c.timeId))))
}

const abrirTemporadas = (c: Carreira): Carreira =>
  ({ ...c, base: { ...c.base!, temporadas: { academy: criarTemporadaDaBase(c, 'academy'), trainee: criarTemporadaDaBase(c, 'trainee') } } })

/** A semana de treino de quem está na base e na soloQ: a conta do time principal, sem cansaço. */
export function treinarBase(c: Carreira, semana: number): Carreira {
  if (!c.base) return c
  const campeoes = new Map(c.mundo.campeoes.map((x) => [x.id, x]))
  const tecnicos = new Map(c.mundo.times.map((t) => [t.id, qualidadeDaStaff(c.mundo, t.id, 'tecnico')]))
  const jogaram = new Set(c.base.jovens.filter((j) => j.jogosNaSemana > 0).map((j) => `${j.timeId} ${j.categoria}`))
  return comJovens(c, c.base.jovens.map((j): Jovem => {
    const semente = `${c.temporada.semente}:semana:${semana}:${j.id}`
    const tecnico = tecnicos.get(j.timeId) ?? STAFF.padrao
    const usos = Object.fromEntries(Object.keys(j.maestrias).map((id) => [id, semana]))
    const e: EstadoJogador = { ...estadoNeutro(), progresso: j.progresso, jogosNaSemana: j.jogosNaSemana, foco: j.foco, usos }
    const foco = j.foco.tipo === 'tecnico' ? focoDoTecnico(j, e, tecnico, semente).foco : j.foco
    const { jogador, estado } = treinarSemana(j, { ...e, foco }, {
      tecnico, timeJogou: jogaram.has(`${j.timeId} ${j.categoria}`), semana, semanasDoAno: semanasDoAno(c.mundo), campeoes, semente,
    })
    return { ...j, atributos: jogador.atributos, maestrias: jogador.maestrias, progresso: estado.progresso, jogosNaSemana: 0 }
  }))
}

/** Deixa a base: os mais novos voltam à soloQ, os bons ficam livres, e os outros deixam o jogo. */
function sair(c: Carreira, j: Jovem): Carreira {
  if (j.idade <= BASE.idadeMaximaDaSoloQ) return paraSoloQ(c, j.id)
  const { [j.id]: _, ...contratos } = c.mercado.contratos
  const fora = { ...semJovem(c, j.id), mercado: { ...c.mercado, contratos } }
  return calcularOver(j) >= nivelDaRegiao(c.mundo, j.regiaoId) - BASE.livreAbaixo ? porNoElenco(fora, { ...j, timeId: '' }, null) : fora
}

/** O jogador fica sem time e sem contrato. */
export function liberar(c: Carreira, id: string): Carreira {
  c = semTitular(semPendencias(c, id), id)
  const { [id]: _, ...contratos } = c.mercado.contratos
  return { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === id ? { ...j, timeId: '' } : j)) }, mercado: { ...c.mercado, contratos } }
}

const comContrato = (c: Carreira, id: string, contrato: Contrato): Carreira => {
  const limpa = semPendencias(c, id)
  return { ...limpa, mercado: { ...limpa.mercado, contratos: { ...limpa.mercado.contratos, [id]: contrato }, ...(limpa.mercado.semTime && { semTime: limpa.mercado.semTime.filter((x) => x !== id) }) } }
}

const doMelhor = (a: Jogador, b: Jogador) => calcularOver(b) - calcularOver(a) || (a.id < b.id ? -1 : 1)

/** Quem já supera o reserva da posição sobe, e o elenco volta ao tamanho de sempre sem o pior reserva. */
function subirNaIA(c: Carreira, timeId: string): Carreira {
  for (const j of c.base!.jovens.filter((x) => x.timeId === timeId).sort(doMelhor)) {
    const elenco = elencoDe(c, timeId)
    const [titular, reserva] = elenco.filter((x) => x.posicao === j.posicao).sort(doMelhor)
    const over = calcularOver(j)
    const serve = !titular || over > calcularOver(reserva ?? titular) || (!reserva && elenco.length < BASE.elencoDaIA && over >= calcularOver(titular) - BASE.abaixoDoTitular)
    if (!serve || motivoDoElenco(c, timeId, j) !== null) continue
    c = subirDaBase(c, timeId, j.id)
  }
  return c
}

/** Um jovem de outro time sobe, e o elenco volta ao tamanho de sempre. */
export const subirDaBase = (c: Carreira, timeId: string, jovemId: string): Carreira => cortarExcesso(porNoPrincipal(c, c.base!.jovens.find((j) => j.id === jovemId)!, timeId), timeId)

/** O pior reserva de um time da IA com gente demais. Com `novo`, como se ele já tivesse chegado. No meu time, só eu dispenso. */
export function quemSobra(c: Carreira, timeId: string, novo?: Jogador): Jogador | null {
  if (timeId === c.timeId) return null
  const elenco = [...elencoDe(c, timeId), ...(novo ? [novo] : [])]
  if (elenco.length <= BASE.elencoDaIA) return null
  const nota = (x: Jogador) => calcularOver(x) + (x.idade <= BASE.idadeDePromessa ? BASE.bonusDePromessa : 0)
  return POSICOES.flatMap((p) => elenco.filter((x) => x.posicao === p).sort(doMelhor).slice(1)).filter((x) => !c.mercado.preContratos[x.id]).reduce<Jogador | null>((m, x) => (m === null || nota(x) < nota(m) ? x : m), null)
}

/** Um time da IA com gente demais libera o pior reserva. */
export function cortarExcesso(c: Carreira, timeId: string): Carreira {
  for (let sobra = quemSobra(c, timeId); sobra; sobra = quemSobra(c, timeId)) c = liberar(c, sobra.id)
  return c
}

/** Ninguém fica sem jogador em uma posição: entra o melhor da base, o melhor livre que o time alcança e pode pagar ou, sem nenhum, alguém novo. */
export function taparBuracos(c: Carreira, timeId: string): Carreira {
  const elenco = elencoDe(c, timeId)
  const vazias = POSICOES.filter((p) => !elenco.some((j) => j.posicao === p))
  if (vazias.length === 0) return c
  const { id: ligaId, regiaoId } = ligaDe(c, timeId)
  const limite = regrasDaLiga(c.mundo, ligaId).estrangeiros
  const nivel = elenco.length === 0 ? nivelDaRegiao(c.mundo, regiaoId) : elenco.reduce((n, j) => n + calcularOver(j), 0) / elenco.length
  const { livreAcima, idadeDoNovo } = GERACOES.buraco
  for (const posicao of vazias) {
    const daBase = (c.base?.jovens ?? []).filter((j) => j.timeId === timeId && j.posicao === posicao && j.idade >= BASE.idadeDoPrincipal && motivoDoElenco(c, timeId, j) === null).sort(doMelhor)[0]
    if (daBase) {
      c = porNoPrincipal(c, daBase, timeId)
      continue
    }
    const deFora = elencoDe(c, timeId).filter((j) => j.regiaoId !== regiaoId).length
    const folga = folgaNaFolha(c, timeId)
    const livre = c.mundo.jogadores.filter((j) => j.timeId === '' && j.posicao === posicao).map((j) => ({ j, over: calcularOver(j) }))
      .filter(({ j, over }) => over <= nivel + livreAcima && (j.regiaoId === regiaoId || deFora < limite)
        && salarioNaLiga(c.mercado, over, ligaId) <= folga)
      .sort((a, b) => b.over - a.over || (a.j.id < b.j.id ? -1 : 1))[0]
    if (livre) {
      // Ele muda de time sem sair do lugar na lista: isto também acontece no meio do ano.
      c = { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === livre.j.id ? { ...j, timeId } : j)) } }
      c = comContrato(c, livre.j.id, contratoDeReferencia(c, livre.over, timeId, 2))
      if (timeId === c.timeId) c = comMovimento(c, { jogadorId: livre.j.id, nick: livre.j.nick, de: '', para: timeId, valor: 0 })
      continue
    }
    const { jovem, carreira } = criarJovem(c, { regiaoId, posicao, idade: idadeDoNovo, categoria: 'academy', timeId })
    // Sem ninguém ele não pode ficar: se a folha está no limite, o novo recebe o que couber.
    const contrato = contratoDeReferencia(c, calcularOver(jovem), timeId, 2)
    c = porNoElenco(carreira, jovem, { ...contrato, salario: Math.min(contrato.salario, Math.max(0, Math.floor(folgaNaFolha(c, timeId)))) })
  }
  return c
}

/** O que acontece na base de todos os times quando o ano vira, com as idades novas. As competições do ano abrem no fim, em `abrirBase`. */
export function virarBase(c: Carreira): Carreira {
  if (!c.base) return c
  const { mexi } = c.base
  let relatorio: Base['relatorio'] = []
  const anotar = (j: Jovem, texto: 'subiu' | 'saiu' | 'assinou') => { relatorio = [...relatorio, { jovemId: j.id, nick: j.nick, texto }] }
  for (const timeId of Object.keys(c.base.times)) {
    const meu = timeId === c.timeId
    const categorias = c.base!.times[timeId]!
    if (!meu || (!mexi && !c.mercado.cuido)) c = subirNaIA(c, timeId)
    for (const j of jovensDe(c, timeId, 'academy').filter((x) => x.idade > BASE.idadeMaxima.academy).sort(doMelhor)) {
      const sobe = meu && motivoDoElenco(c, timeId, j) === null
      if (meu) anotar(j, sobe ? 'subiu' : 'saiu')
      c = sobe ? porNoPrincipal(c, j, timeId) : sair(c, j)
    }
    for (const j of jovensDe(c, timeId, 'trainee').filter((x) => x.idade > BASE.idadeMaxima.trainee).sort(doMelhor)) {
      const sobe = categorias.academy && semVaga(c, timeId, 'academy') === null
      if (meu) anotar(j, sobe ? 'subiu' : 'saiu')
      c = sobe ? mudarJovem(c, j.id, { categoria: 'academy' }) : sair(c, j)
    }
    if (meu && mexi) continue
    const antes = new Set(c.base!.jovens.map((j) => j.id))
    for (const cat of CATEGORIAS_BASE) if (categorias[cat]) c = completarCategoria(c, timeId, cat, BASE.idadeDeChegada[cat])
    if (meu) for (const j of c.base!.jovens) if (j.timeId === timeId && !antes.has(j.id)) anotar(j, 'assinou')
  }
  c = regioesDaSoloQ(c).reduce((x, r) => podarSoloQ(x, r, 0), c)
  // A soloQ recomeça a cada temporada.
  c = comHistorico(c, (j) => j.categoria === 'soloq' || j.timeId === c.timeId)
  return { ...c, base: { ...c.base!, relatorio, mexi: false } }
}

/** As competições da base e a soloQ dos profissionais no ano novo, com os times já definidos. */
export const abrirBase = (c: Carreira): Carreira => (c.base ? abrirTemporadas(comProfissionais({ ...c, base: { ...c.base, profissionais: {} } })) : c)
