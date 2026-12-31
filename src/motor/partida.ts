import { POSICOES, type Lado, type Posicao } from '../tipos'
import { efeitoDraft, type Composicao } from './composicao'
import { DECISOES, PARTIDA, TRACOS_JOGADA } from './constantes'
import { bonusDefesa, chanceTroca, montarDecisao, resolverPosturas, trocaPorTorre, valeNucleo, type Decisao, type Opcao, type TipoDecisao } from './decisoes'
import type { Politica } from './decisoesIA'
import { outroLado } from './draft'
import {
  campeaoDe, chanceJogada, forcaJogada, jogadorDe, ROTAS, rotaLateral, rotaMaisAberta, TODOS,
  type ConfigPartida, type EstadoPartida, type EventoPartida, type Jogada, type Local, type Rota, type StatsJogador,
} from './estado'
import { criarRegistro, registrarDecisao, registrarDisputa } from './fatores'
import { indexar, obterCampeao } from './indice'
import { multiplicadorMaestria } from './jogador'
import { chanceDisputa, sortearVariacao } from './rendimento'
import { criarRng, escolherPeso, sortear, sortearEntre, type Rng } from './rng'

export type { ConfigPartida, EstadoPartida, EventoPartida, Local, StatsJogador } from './estado'

const LADOS: Lado[] = ['azul', 'vermelho']
const POSICOES_DA_ROTA: Record<Rota, Posicao[]> = { topo: ['topo'], meio: ['meio'], baixo: ['atirador', 'suporte'] }
const NOME_ROTA: Record<Rota, string> = { topo: 'do topo', meio: 'do meio', baixo: 'de baixo' }
const PESO_ABATE: Record<Posicao, number> = { topo: 2, cacador: 2.2, meio: 3, atirador: 3.4, suporte: 0.6 }
const PESO_MORTE: Record<Posicao, number> = { topo: 1, cacador: 1, meio: 0.95, atirador: 0.9, suporte: 1.25 }

const criarTorres = () => ({ topo: 3, meio: 3, baixo: 3 })

export function criarPartida(config: ConfigPartida): EstadoPartida {
  const indice = indexar(config.mundo)
  const time = (l: Lado) =>
    Object.fromEntries(POSICOES.map((p) => [p, obterCampeao(indice, config.campeoes[l][p])])) as Composicao
  const [azul, vermelho] = [time('azul'), time('vermelho')]
  const r = criarRng(`${config.semente}:variacao`)
  const variacoes: Record<string, number> = {}
  for (const l of LADOS) {
    for (const p of POSICOES) {
      const j = config.escalacoes[l].jogadores[p]
      variacoes[j.id] = sortearVariacao(j, r)
    }
  }
  return {
    config,
    minuto: 0,
    ouro: { azul: 0, vermelho: 0 },
    historicoOuro: [],
    ouroPorMinuto: { azul: [], vermelho: [] },
    torres: { azul: criarTorres(), vermelho: criarTorres() },
    dragoes: { azul: 0, vermelho: 0 },
    proximoDragao: PARTIDA.dragao.inicio,
    batedorFeito: false,
    proximoColosso: PARTIDA.colosso.inicio,
    colossoAte: { azul: 0, vermelho: 0 },
    variacoes,
    draft: {
      azul: efeitoDraft(azul, vermelho, config.mundo.sinergias, indice.referencia),
      vermelho: efeitoDraft(vermelho, azul, config.mundo.sinergias, indice.referencia),
    },
    proximoPonto: 0,
    ultimaDecisao: -99,
    totalDecisoes: 0,
    decisoes: [],
    aposLuta: null,
    stats: LADOS.flatMap((l) =>
      POSICOES.map((p): StatsJogador => ({
        jogadorId: config.escalacoes[l].jogadores[p].id,
        campeaoId: config.campeoes[l][p],
        abates: 0, mortes: 0, assistencias: 0, ouro: 0, farm: 0,
      })),
    ),
    eventos: [],
    pendente: null,
    vencedor: null,
    registro: criarRegistro(),
  }
}

/** Cópia do que muda durante o jogo. A configuração é só leitura e continua compartilhada. */
function copiar(e: EstadoPartida): EstadoPartida {
  const { config, ...resto } = e
  return { config, ...structuredClone(resto) }
}

// ---------- ações sobre o estado (usadas só em cópias) ----------

const statsDe = (e: EstadoPartida, l: Lado, p: Posicao) =>
  e.stats[(l === 'azul' ? 0 : POSICOES.length) + POSICOES.indexOf(p)]!
const nomeTime = (e: EstadoPartida, l: Lado) =>
  e.config.mundo.times.find((t) => t.id === e.config.escalacoes[l].timeId)?.nome ?? (l === 'azul' ? 'Azul' : 'Vermelho')
const anotar = (e: EstadoPartida, evento: Omit<EventoPartida, 'minuto'>) => e.eventos.push({ minuto: e.minuto, ...evento })

function darOuro(e: EstadoPartida, l: Lado, p: Posicao, valor: number) {
  statsDe(e, l, p).ouro += valor
  e.ouro[l] += valor
}
const darOuroTime = (e: EstadoPartida, l: Lado, valor: number) => {
  for (const p of POSICOES) darOuro(e, l, p, valor / POSICOES.length)
}

const baseDe = (l: Lado): Local => (l === 'azul' ? 'baseAzul' : 'baseVermelho')

function abater(e: EstadoPartida, lado: Lado, r: Rng, atacantes: readonly Posicao[], alvos: readonly Posicao[], local: Local): Posicao {
  const rival = outroLado(lado)
  const autor = escolherPeso(r, [...atacantes], (p) => PESO_ABATE[p])
  const maisRico = POSICOES.reduce((a, b) => (statsDe(e, rival, b).ouro > statsDe(e, rival, a).ouro ? b : a))
  const vitima = escolherPeso(r, [...alvos], (p) => {
    let peso = PESO_MORTE[p]
    if (campeaoDe(e, rival, p).traco === 'sobrevivente') peso *= TRACOS_JOGADA.sobrevivente
    const guardado = p === maisRico && POSICOES.some((q) => q !== p && campeaoDe(e, rival, q).traco === 'guardiao')
    return guardado ? peso * TRACOS_JOGADA.guardiao : peso
  })
  const { presente, chegada, inicio, minutoAgrupado } = PARTIDA.assistencia
  const agrupamento = inicio + (1 - inicio) * Math.min(1, e.minuto / minutoAgrupado)
  const ajudantes = POSICOES.filter(
    (p) => p !== autor && sortear(r) < (atacantes.includes(p) ? presente : chegada[p] * agrupamento),
  )
  statsDe(e, lado, autor).abates++
  statsDe(e, rival, vitima).mortes++
  darOuro(e, lado, autor, PARTIDA.ouroAbate)
  for (const p of ajudantes) {
    statsDe(e, lado, p).assistencias++
    darOuro(e, lado, p, PARTIDA.ouroAssistencias / ajudantes.length)
  }
  const [a, v] = [jogadorDe(e, lado, autor), jogadorDe(e, rival, vitima)]
  anotar(e, {
    tipo: 'abate', lado, local, texto: `${a.nick} abateu ${v.nick}.`, jogadorId: a.id, vitimaId: v.id,
    ajudantesIds: ajudantes.map((p) => jogadorDe(e, lado, p).id),
  })
  return vitima
}

/** Troca de abates em uma luta. Quem vence sempre sai com mais. */
function lutar(e: EstadoPartida, vencedor: Lado, r: Rng, pv: readonly Posicao[], pp: readonly Posicao[], local: Local, maximo = 4) {
  const rival = outroLado(vencedor)
  const executores = pv.filter((p) => campeaoDe(e, vencedor, p).traco === 'executor').length
  let ganhos = 1 + Math.floor(sortear(r) * maximo)
  if (executores > 0 && sortear(r) < TRACOS_JOGADA.executor) ganhos++
  ganhos = Math.min(ganhos, pp.length)
  const perdas = Math.min(Math.floor(sortear(r) * ganhos), pv.length)

  let alvos = [...pp]
  for (let i = 0; i < ganhos; i++) {
    const v = abater(e, vencedor, r, pv, alvos, local)
    alvos = alvos.filter((p) => p !== v)
  }
  alvos = [...pv]
  for (let i = 0; i < perdas; i++) {
    const v = abater(e, rival, r, pp, alvos, local)
    alvos = alvos.filter((p) => p !== v)
  }
  if (ganhos >= 2) {
    anotar(e, { tipo: 'luta', lado: vencedor, local, texto: `${nomeTime(e, vencedor)} venceu a luta por ${ganhos} a ${perdas}.` })
  }
  if (ganhos - perdas >= 3) e.aposLuta = { lado: vencedor, minuto: e.minuto + DECISOES.espacoMinimo }
  if (e.minuto >= PARTIDA.inicioInvestidas && ganhos - perdas >= 2 && sortear(r) < PARTIDA.avancoAposLuta) avancarBase(e, vencedor)
}

function derrubarTorre(e: EstadoPartida, lado: Lado, rota: Rota) {
  const rival = outroLado(lado)
  if (e.torres[rival][rota] === 0) return
  e.torres[rival][rota]--
  darOuroTime(e, lado, PARTIDA.ouroTorre)
  anotar(e, { tipo: 'torre', lado, rota, local: rota, texto: `${nomeTime(e, lado)} derrubou uma torre na rota ${NOME_ROTA[rota]}.` })
}

/** Avança na rota mais aberta: derruba a próxima torre ou, sem torres, o Núcleo. */
function avancarBase(e: EstadoPartida, lado: Lado) {
  if (e.vencedor) return
  const rota = rotaMaisAberta(e, lado)
  if (e.torres[outroLado(lado)][rota] > 0) return derrubarTorre(e, lado, rota)
  e.vencedor = lado
  anotar(e, { tipo: 'fim', lado, local: baseDe(outroLado(lado)), texto: `${nomeTime(e, lado)} destruiu o Núcleo e venceu a partida!` })
}

const torreLateral = (e: EstadoPartida, lado: Lado) => derrubarTorre(e, lado, rotaLateral(e, lado))

function pegarDragao(e: EstadoPartida, lado: Lado) {
  e.dragoes[lado]++
  e.proximoDragao = e.minuto + PARTIDA.dragao.intervalo
  anotar(e, { tipo: 'dragao', lado, local: 'dragao', texto: `${nomeTime(e, lado)} fez o ${e.dragoes[lado]}º dragão.` })
}

function pegarBatedor(e: EstadoPartida, lado: Lado) {
  e.batedorFeito = true
  anotar(e, { tipo: 'batedor', lado, local: 'batedor', texto: `${nomeTime(e, lado)} fez o Batedor.` })
  torreLateral(e, lado)
}

function pegarColosso(e: EstadoPartida, lado: Lado) {
  e.proximoColosso = e.minuto + PARTIDA.colosso.intervalo
  e.colossoAte[lado] = e.minuto + PARTIDA.colosso.duracao
  darOuroTime(e, lado, PARTIDA.colosso.ouro)
  anotar(e, { tipo: 'colosso', lado, local: 'colosso', texto: `${nomeTime(e, lado)} derrotou o Colosso.` })
}

// ---------- ciclo de um minuto ----------

/** `valor` é o ouro em jogo, usado para explicar o resultado no fim da partida. */
function disputar(e: EstadoPartida, r: Rng, azul: Jogada, vermelho: Jogada, valor = 0): Lado {
  if (valor > 0) registrarDisputa(e, azul, vermelho, valor)
  return sortear(r) < chanceJogada(e, 'azul', azul, vermelho) ? 'azul' : 'vermelho'
}
const todos = (tipo?: TipoDecisao): Jogada => ({ posicoes: TODOS, ...(tipo && { tipo }) })

function renda(e: EstadoPartida, r: Rng) {
  for (const l of LADOS) {
    for (const p of POSICOES) {
      const j = jogadorDe(e, l, p)
      const farm = (j.atributos.farm * multiplicadorMaestria(j.maestrias[e.config.campeoes[l][p]] ?? 0)) / 99
      const ouro = PARTIDA.rendaMinima + (PARTIDA.rendaMaxima - PARTIDA.rendaMinima) * farm * PARTIDA.pesoFarm[p] * sortearEntre(r, 0.85, 1.15)
      darOuro(e, l, p, ouro)
      statsDe(e, l, p).farm += Math.round((ouro * PARTIDA.pesoFarm[p]) / (PARTIDA.ouroPorMinion * 2))
    }
  }
}

function eventosComuns(e: EstadoPartida, r: Rng) {
  if (sortear(r) < PARTIDA.chanceAbate) {
    const rota = ROTAS[Math.floor(sortear(r) * ROTAS.length)]!
    const posicoes = sortear(r) < 0.5 ? POSICOES_DA_ROTA[rota] : [...POSICOES_DA_ROTA[rota], 'cacador' as const]
    abater(e, disputar(e, r, { posicoes }, { posicoes }, 450), r, posicoes, posicoes, rota)
  }

  if (e.minuto >= PARTIDA.inicioTorres) {
    const lado = disputar(e, r, todos(), todos())
    const demolidores = POSICOES.filter((p) => campeaoDe(e, lado, p).traco === 'demolidor').length
    const colosso = e.minuto <= e.colossoAte[lado] ? PARTIDA.colosso.chanceTorre : 0
    const chance = PARTIDA.chanceTorre * (1 + TRACOS_JOGADA.demolidor * demolidores) + colosso
    if (sortear(r) < chance) {
      registrarDisputa(e, todos(), todos(), PARTIDA.ouroTorre)
      torreComum(e, lado, r)
    }
  }

  // Objetivos que ninguém transformou em decisão são disputados normalmente.
  if (e.minuto >= e.proximoDragao + PARTIDA.dragao.espera) pegarDragao(e, disputar(e, r, todos('dragao'), todos('dragao'), 700))
  if (!e.batedorFeito && e.minuto >= PARTIDA.batedor.fim) pegarBatedor(e, disputar(e, r, todos('batedor'), todos('batedor'), 650))
  if (e.minuto >= e.proximoColosso + PARTIDA.colosso.espera) pegarColosso(e, disputar(e, r, todos('colosso'), todos('colosso'), 1900))

  investida(e, r)
}

/** Torres externas e internas caem em qualquer rota; a última de cada rota só cai em investidas. */
function torreComum(e: EstadoPartida, lado: Lado, r: Rng) {
  const t = e.torres[outroLado(lado)]
  const abertas = ROTAS.filter((x) => t[x] > 1)
  if (abertas.length > 0) derrubarTorre(e, lado, abertas[Math.floor(sortear(r) * abertas.length)]!)
}

function investida(e: EstadoPartida, r: Rng) {
  if (e.vencedor || e.minuto < PARTIDA.inicioInvestidas) return
  const final = e.minuto >= PARTIDA.minutoFinal
  const chance =
    PARTIDA.chanceInvestida +
    (e.minuto - PARTIDA.inicioInvestidas) * PARTIDA.crescimentoInvestida +
    Math.max(0, e.minuto - PARTIDA.minutoAcelera) * PARTIDA.crescimentoFinal
  if (!final && sortear(r) >= chance) return
  const lado = disputar(e, r, todos(), todos(), 1500)
  if (final) {
    while (!e.vencedor) avancarBase(e, lado)
    return
  }
  const defesa: Jogada = { posicoes: TODOS, tipo: 'defesa', bonus: PARTIDA.bonusDefesaBase }
  if (sortear(r) < chanceJogada(e, lado, todos('cerco'), defesa)) avancarBase(e, lado)
}

// ---------- pontos de ação ----------

type TipoIniciado = Exclude<TipoDecisao, 'defesa'>

function escolherDecisao(e: EstadoPartida, r: Rng): Decisao | null {
  const m = e.minuto
  if (e.totalDecisoes >= DECISOES.maximo || m - e.ultimaDecisao < DECISOES.espacoMinimo) return null

  if (e.aposLuta && m >= e.aposLuta.minuto) {
    const { lado, minuto } = e.aposLuta
    e.aposLuta = null
    // Só vale logo depois da luta, e sem gastar as decisões do fim do jogo.
    if (m === minuto && m >= 10 && e.totalDecisoes - e.proximoPonto < 1) return montarDecisao(e, 'aposLuta', lado)
  }

  if (m < (DECISOES.minutos[e.proximoPonto] ?? Infinity)) return null
  e.proximoPonto++
  if (m === 1) return montarDecisao(e, 'planoInicial', 'azul')

  // Quem está mais forte toma a iniciativa com mais frequência.
  const iniciativa = disputar(e, r, todos(), todos())
  const podeCercar = (l: Lado) => e.torres[outroLado(l)][rotaMaisAberta(e, l)] <= 1
  const candidatos: [TipoIniciado, number][] = [
    ['dragao', m >= e.proximoDragao ? 4 : 0],
    ['batedor', !e.batedorFeito && m >= PARTIDA.batedor.inicio && m <= PARTIDA.batedor.fim ? 3 : 0],
    ['emboscada', m >= 4 && m <= 13 ? 2 : 0],
    ['mergulho', m >= 8 && m <= 20 ? 1 : 0],
    ['pressaoLateral', m >= 15 && m <= 35 ? 1.5 : 0],
    ['colosso', m >= e.proximoColosso ? 4 : 0],
    ['cerco', podeCercar(iniciativa) ? 4 : 0],
    ['lutaDecisiva', m >= 25 ? 2 : 0],
  ]
  const [tipo] = escolherPeso(r, candidatos.filter(([, peso]) => peso > 0), ([, peso]) => peso)
  return montarDecisao(e, tipo, iniciativa)
}

function premiar(e: EstadoPartida, lado: Lado, d: Decisao, r: Rng) {
  const temIniciativa = lado === d.iniciativa
  switch (d.tipo) {
    case 'planoInicial':
      return darOuroTime(e, lado, 500)
    case 'emboscada':
      return darOuroTime(e, lado, 400)
    case 'dragao':
      return pegarDragao(e, lado)
    case 'batedor':
      return pegarBatedor(e, lado)
    case 'colosso':
      return pegarColosso(e, lado)
    case 'lutaDecisiva':
      darOuroTime(e, lado, 500)
      return avancarBase(e, lado)
    case 'pressaoLateral':
    case 'mergulho':
      return temIniciativa ? torreLateral(e, lado) : darOuroTime(e, lado, 400)
    case 'aposLuta':
      if (!temIniciativa) return darOuroTime(e, lado, 400)
      if (e.minuto >= e.proximoColosso) return pegarColosso(e, lado)
      if (e.minuto >= e.proximoDragao) pegarDragao(e, lado)
      return torreComum(e, lado, r)
    case 'cerco':
    case 'defesa':
      return temIniciativa ? avancarBase(e, lado) : darOuroTime(e, lado, 400)
  }
}

function compensar(e: EstadoPartida, lado: Lado, d: Decisao, r: Rng) {
  if (sortear(r) >= chanceTroca(e, lado)) {
    abater(e, outroLado(lado), r, TODOS, TODOS, rotaLateral(e, lado))
    return
  }
  if (!trocaPorTorre(d.tipo)) return darOuroTime(e, lado, d.valores[lado].compensacao)
  torreLateral(e, lado)
  darOuroTime(e, lado, DECISOES.ouroTrocaTorre)
}

/** Times que se comunicam mal às vezes executam a jogada com atraso. */
function falhaExecucao(e: EstadoPartida, lado: Lado, r: Rng): number {
  const { comunicacaoMinima, chanceMaxima, perda } = PARTIDA.falhaExecucao
  const media = POSICOES.reduce((s, p) => s + jogadorDe(e, lado, p).atributos.comunicacao, 0) / POSICOES.length
  const falhou = sortear(r) < Math.max(0, (comunicacaoMinima - media) / comunicacaoMinima) * chanceMaxima
  if (falhou) anotar(e, { tipo: 'execucao', lado, texto: `Faltou comunicação: ${nomeTime(e, lado)} demorou para executar a jogada.` })
  return falhou ? -perda : 0
}

function localDaLuta(e: EstadoPartida, d: Decisao, vencedora: Opcao): Local {
  switch (d.tipo) {
    case 'dragao': case 'batedor': case 'colosso': return d.tipo
    case 'emboscada': return vencedora.posicoes.includes('topo') ? 'topo' : 'baixo'
    case 'mergulho': case 'pressaoLateral': return rotaLateral(e, d.iniciativa)
    case 'cerco': case 'defesa': return baseDe(outroLado(d.iniciativa))
    default: return 'meio'
  }
}

function resolver(e: EstadoPartida, d: Decisao, escolhas: Record<Lado, Opcao>) {
  const r = criarRng(`${e.config.semente}:decisao:${d.id}`)
  const res = resolverPosturas({ azul: escolhas.azul.postura, vermelho: escolhas.vermelho.postura })
  const falhas = { azul: falhaExecucao(e, 'azul', r), vermelho: falhaExecucao(e, 'vermelho', r) }
  const jogada = (l: Lado, extra = 0): Jogada => ({
    posicoes: escolhas[l].posicoes,
    tipo: d.visao[l],
    bonus: bonusDefesa(d.tipo, l, d.iniciativa) + d.situacao[l] + falhas[l] + extra,
  })

  if (res.luta) {
    registrarDisputa(e, jogada('azul'), jogada('vermelho'), Math.max(d.valores.azul.premio, d.valores.vermelho.premio) + DECISOES.valorLuta)
    const azul = forcaJogada(e, 'azul', jogada('azul'))
    const vermelho = forcaJogada(e, 'vermelho', jogada('vermelho'))
    const vencedor: Lado = sortear(r) < chanceDisputa(azul, vermelho) ? 'azul' : 'vermelho'
    const curta = d.tipo === 'planoInicial' || d.tipo === 'emboscada'
    lutar(e, vencedor, r, escolhas[vencedor].posicoes, escolhas[outroLado(vencedor)].posicoes, localDaLuta(e, d, escolhas[vencedor]), curta ? 1 : 4)
    if (!e.vencedor) premiar(e, vencedor, d, r)
  } else if (res.premio) {
    const atacante = res.premio
    const rival = outroLado(atacante)
    // O Núcleo nunca cai de graça: quem evita a luta ainda deixa alguém defendendo.
    const defesa: Jogada = { ...jogada(rival, DECISOES.penalidadeDefesaVazia), posicoes: TODOS }
    const segurou =
      valeNucleo(e, d.tipo, atacante, d.iniciativa) && sortear(r) >= chanceJogada(e, atacante, jogada(atacante), defesa)
    if (segurou) anotar(e, { tipo: 'luta', lado: rival, local: baseDe(rival), texto: `${nomeTime(e, rival)} segurou o Núcleo.` })
    else premiar(e, atacante, d, r)
  }
  for (const l of res.compensa) if (!e.vencedor) compensar(e, l, d, r)
  for (const l of res.ouro) if (!e.vencedor) darOuroTime(e, l, DECISOES.ouroCeder)
}

// ---------- interface pública ----------

/** Atualiza o último ponto dos históricos de ouro. */
function anotarOuro(e: EstadoPartida) {
  const i = e.historicoOuro.length - 1
  if (i < 0) return
  e.historicoOuro[i] = Math.round(e.ouro.azul - e.ouro.vermelho)
  for (const l of LADOS) e.ouroPorMinuto[l][i] = Math.round(e.ouro[l])
}

/** Muda o próprio estado: anda até a próxima decisão ou até o fim. */
function andar(e: EstadoPartida) {
  while (!e.vencedor && !e.pendente) {
    e.minuto++
    const r = criarRng(`${e.config.semente}:minuto:${e.minuto}`)
    renda(e, r)
    eventosComuns(e, r)
    e.historicoOuro.push(0)
    for (const l of LADOS) e.ouroPorMinuto[l].push(0)
    anotarOuro(e)
    if (!e.vencedor) e.pendente = escolherDecisao(e, r)
  }
}

function aplicar(e: EstadoPartida, escolhas: Record<Lado, string>) {
  const d = e.pendente
  if (!d) throw new Error('Não há decisão pendente.')
  const opcao = (l: Lado) => {
    const achada = d.opcoes[l].find((o) => o.id === escolhas[l])
    if (!achada) throw new Error(`A opção "${escolhas[l]}" não existe nesta decisão.`)
    return achada
  }
  const escolhidas = { azul: opcao('azul'), vermelho: opcao('vermelho') }
  e.pendente = null
  e.totalDecisoes++
  e.ultimaDecisao = e.minuto
  for (const l of LADOS) anotar(e, { tipo: 'decisao', lado: l, texto: `${nomeTime(e, l)}: ${escolhidas[l].texto}.` })
  registrarDecisao(e, d, escolhas)
  const antes = { ...e.ouro }
  resolver(e, d, escolhidas)
  const resumo = ({ texto, postura }: Opcao) => ({ texto, postura })
  e.decisoes.push({
    tipo: d.tipo,
    minuto: e.minuto,
    escolhas: { azul: resumo(escolhidas.azul), vermelho: resumo(escolhidas.vermelho) },
    ouro: { azul: Math.round(e.ouro.azul - antes.azul), vermelho: Math.round(e.ouro.vermelho - antes.vermelho) },
  })
  // A decisão acontece no mesmo minuto, então o último ponto do gráfico precisa incluí-la.
  anotarOuro(e)
}

export function avancar(e: EstadoPartida): EstadoPartida {
  const novo = copiar(e)
  andar(novo)
  return novo
}

export function decidir(e: EstadoPartida, escolhas: Record<Lado, string>): EstadoPartida {
  const novo = copiar(e)
  aplicar(novo, escolhas)
  return novo
}

export function simularPartida(config: ConfigPartida, politicas: Record<Lado, Politica>): EstadoPartida {
  const e = criarPartida(config)
  andar(e)
  while (e.pendente) {
    const d = e.pendente
    aplicar(e, { azul: politicas.azul(d, 'azul', e), vermelho: politicas.vermelho(d, 'vermelho', e) })
    andar(e)
  }
  return e
}
