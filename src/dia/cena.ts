import { PARTIDA } from '../motor/constantes'
import { ROTAS, type EstadoPartida, type EventoPartida, type Local, type Rota } from '../motor/estado'
import { criarRng, sortear, sortearEntre } from '../motor/rng'
import { POSICOES, type Lado, type Posicao } from '../tipos'
import { ACAMPAMENTOS, BASES, COVIL_BATEDOR, COVIL_DRAGAO, entre, girar, pontoDaRota, type Ponto } from './mapa'

export interface Marcador { lado: Lado; posicao: Posicao; x: number; y: number; morto: boolean }

/** Tudo o que a tela mostra em um instante. Só enfeita: o resultado já foi decidido pelo motor. */
export interface Cena {
  relogio: string
  abates: Record<Lado, number>
  ouro: Record<Lado, number>
  /** Torres de pé. */
  torres: Record<Lado, Record<Rota, number>>
  dragoes: Record<Lado, number>
  /** Monstros grandes de pé. */
  objetivos: ('dragao' | 'batedor' | 'colosso')[]
  /** Os cinco do azul e os cinco do vermelho, na ordem das posições. */
  marcadores: Marcador[]
  narracao: EventoPartida | null
}

const LADOS: Lado[] = ['azul', 'vermelho']
/** Fração do minuto em que a decisão acontece. */
const DECISAO = 0.5
/** Em minutos: a pausa entre dois eventos no mesmo lugar e em lugares diferentes. */
const [PERTO, LONGE] = [1, 5]
/** Duração da morte, em minutos, no começo e no fim do jogo. */
const MORTE = { minima: 10 / 60, maxima: 50 / 60, minutoMaxima: 35 }
/** Quanto tempo antes e depois de um evento o jogador não segue a rotina. */
const FOLGA = 0.3

interface Parada { t: number; em: Ponto }
interface Trajeto { paradas: Parada[]; mortes: [de: number, ate: number][] }
interface Roteiro { horarios: number[]; locais: (Ponto | null)[]; trajetos: Trajeto[] }

/** O estado nunca muda depois de pronto, então o roteiro dele pode ser guardado. */
const roteiros = new WeakMap<EstadoPartida, Roteiro>()
function roteiroDe(e: EstadoPartida): Roteiro {
  let r = roteiros.get(e)
  if (!r) {
    const h = calcularHorarios(e)
    const locais = e.eventos.map((x) => (x.local ? pontoDoEvento(e, x) : null))
    r = { horarios: h, locais, trajetos: montarTrajetos(e, h, locais) }
    roteiros.set(e, r)
  }
  return r
}

/** Até onde a animação pode ir: a decisão que espera resposta ou o fim da partida. */
export const fimDoTrecho = (e: EstadoPartida): number => e.minuto + (e.pendente ? DECISAO : 1)
/** Em que instante cada evento aparece. */
export const horarios = (e: EstadoPartida): readonly number[] => roteiroDe(e).horarios
/** Onde o evento acontece no mapa. */
export const localDoEvento = (e: EstadoPartida, indice: number): Ponto | null => roteiroDe(e).locais[indice] ?? null

export function montarCena(e: EstadoPartida, tempo: number): Cena {
  const roteiro = roteiroDe(e)
  const segundos = Math.floor(tempo * 60 + 1e-6)
  const doisDigitos = (n: number) => String(n).padStart(2, '0')
  const cena: Cena = {
    relogio: `${doisDigitos(Math.floor(segundos / 60))}:${doisDigitos(segundos % 60)}`,
    abates: { azul: 0, vermelho: 0 },
    ouro: { azul: ouroEm(e.ouroPorMinuto.azul, tempo), vermelho: ouroEm(e.ouroPorMinuto.vermelho, tempo) },
    torres: { azul: { topo: 3, meio: 3, baixo: 3 }, vermelho: { topo: 3, meio: 3, baixo: 3 } },
    dragoes: { azul: 0, vermelho: 0 },
    objetivos: [],
    marcadores: roteiro.trajetos.map((t, i) => {
      const [x, y] = posicaoEm(t.paradas, tempo)
      return { lado: LADOS[Math.floor(i / 5)]!, posicao: POSICOES[i % 5]!, x, y, morto: t.mortes.some(([de, ate]) => tempo >= de && tempo < ate) }
    }),
    narracao: null,
  }
  let proximoDragao: number = PARTIDA.dragao.inicio
  let proximoColosso: number = PARTIDA.colosso.inicio
  let batedorFeito = false
  for (const [i, x] of e.eventos.entries()) {
    if (roteiro.horarios[i]! > tempo) break
    cena.narracao = x
    if (x.tipo === 'abate') cena.abates[x.lado]++
    else if (x.tipo === 'torre') cena.torres[x.lado === 'azul' ? 'vermelho' : 'azul'][x.rota!]--
    else if (x.tipo === 'dragao') {
      cena.dragoes[x.lado]++
      proximoDragao = x.minuto + PARTIDA.dragao.intervalo
    } else if (x.tipo === 'colosso') proximoColosso = x.minuto + PARTIDA.colosso.intervalo
    else if (x.tipo === 'batedor') batedorFeito = true
  }
  if (tempo >= proximoDragao) cena.objetivos.push('dragao')
  if (!batedorFeito && tempo >= PARTIDA.batedor.inicio) cena.objetivos.push('batedor')
  if (tempo >= proximoColosso) cena.objetivos.push('colosso')
  return cena
}

/** O ponto `m - 1` do histórico é o ouro no fim do minuto `m`. */
function ouroEm(historico: number[], tempo: number): number {
  const m = Math.floor(tempo)
  const no = (minuto: number) => (minuto < 1 ? 0 : (historico[Math.min(minuto, historico.length) - 1] ?? 0))
  return Math.round(no(m - 1) + (no(m) - no(m - 1)) * (tempo - m))
}

// ---------- quando ----------

/** Espalha os eventos pelo minuto. O que veio antes da decisão aparece antes dela, com ou sem resposta. */
function calcularHorarios(e: EstadoPartida): number[] {
  const h: number[] = []
  for (let i = 0; i < e.eventos.length; ) {
    const minuto = e.eventos[i]!.minuto
    let fim = i
    while (fim < e.eventos.length && e.eventos[fim]!.minuto === minuto) fim++
    // A queda do Núcleo fica para o último instante, com tempo de os vencedores chegarem.
    const acaba = e.eventos[fim - 1]!.tipo === 'fim'
    if (acaba) fim--
    const decisao = e.eventos.findIndex((x, k) => k >= i && k < fim && x.tipo === 'decisao')
    const espera = e.pendente !== null && e.minuto === minuto
    if (decisao < 0) espalhar(e, h, i, fim, minuto + 0.15, minuto + (espera ? 0.4 : acaba ? 0.75 : 0.9))
    else {
      espalhar(e, h, i, decisao, minuto + 0.15, minuto + 0.4)
      let depois = decisao
      while (depois < fim && (e.eventos[depois]!.tipo === 'decisao' || e.eventos[depois]!.tipo === 'execucao')) {
        h.push(minuto + DECISAO + (depois - decisao + 1) * 0.005)
        depois++
      }
      espalhar(e, h, depois, fim, minuto + (acaba ? 0.65 : 0.7), minuto + (acaba ? 0.78 : 0.95))
    }
    if (acaba) {
      h.push(minuto + 0.96)
      fim++
    }
    i = fim
  }
  return h
}

/** Eventos no mesmo lugar saem quase juntos; entre lugares diferentes há tempo de chegar. */
function espalhar(e: EstadoPartida, h: number[], de: number, ate: number, inicio: number, fim: number) {
  const pesos: number[] = []
  for (let i = de; i < ate; i++) pesos.push(i === de ? 0 : e.eventos[i]!.local === e.eventos[i - 1]!.local ? PERTO : LONGE)
  const total = pesos.reduce((s, p) => s + p, 0)
  const unidade = total === 0 ? 0 : Math.min(0.035, (fim - inicio) / total)
  let t = inicio
  for (const p of pesos) h.push((t += p * unidade))
}

// ---------- onde ----------

/** Eventos do mesmo minuto no mesmo lugar dividem o ponto. */
function pontoDoEvento(e: EstadoPartida, x: EventoPartida): Ponto {
  switch (x.local!) {
    case 'dragao': return COVIL_DRAGAO
    case 'batedor': case 'colosso': return COVIL_BATEDOR
    case 'baseAzul': return entre(BASES.azul, [200, 200], 0.12)
    case 'baseVermelho': return entre(BASES.vermelho, [200, 200], 0.12)
    default: return frente(e, x.local as Rota, x.minuto)
  }
}

/** Onde os dois times se encontram na rota: avança para o lado de quem perdeu mais torres nela. */
function frente(e: EstadoPartida, rota: Rota, minuto: number): Ponto {
  // Só conta o que caiu antes deste minuto, para a frente não mudar no meio dele.
  const caidas = (lado: Lado) => e.eventos.filter((x) => x.tipo === 'torre' && x.rota === rota && x.lado !== lado && x.minuto < minuto).length
  const oscila = sortearEntre(criarRng(`${e.config.semente}:frente:${rota}:${minuto}`), -0.05, 0.05)
  return pontoDaRota(rota, 0.5 + (caidas('vermelho') - caidas('azul')) * 0.09 + oscila)
}

/** Lugar de cada um em volta do ponto: o azul do lado da base azul, e o vermelho, do outro. */
function emVolta([x, y]: Ponto, lado: Lado, p: Posicao, raio = 20): Ponto {
  const angulo = ((lado === 'azul' ? 135 : -45) + (POSICOES.indexOf(p) - 2) * 36) * (Math.PI / 180)
  return dentro([x + Math.cos(angulo) * raio, y + Math.sin(angulo) * raio])
}
const dentro = ([x, y]: Ponto): Ponto => [Math.min(384, Math.max(16, x)), Math.min(384, Math.max(16, y))]

const ROTA_DA_POSICAO: Record<Posicao, Rota> = { topo: 'topo', cacador: 'meio', meio: 'meio', atirador: 'baixo', suporte: 'baixo' }

/** O que o jogador faz quando nada está acontecendo com ele. */
function rotina(e: EstadoPartida, lado: Lado, p: Posicao, minuto: number): Ponto {
  const { semente } = e.config
  const r = criarRng(`${semente}:rotina:${lado}:${p}:${minuto}`)
  const treme = ([x, y]: Ponto): Ponto => dentro([x + sortearEntre(r, -7, 7), y + sortearEntre(r, -7, 7)])
  // Com o tempo, os times passam a andar juntos.
  const grupo = criarRng(`${semente}:grupo:${lado}:${minuto}`)
  if (p !== 'topo' && sortear(grupo) < (minuto - 14) / 22) {
    const rota = ROTAS[Math.floor(sortear(grupo) * ROTAS.length)]!
    return treme(emVolta(frente(e, rota, minuto), lado, p, 26))
  }
  if (p === 'cacador') {
    const acampamento = ACAMPAMENTOS[Math.floor(sortear(r) * ACAMPAMENTOS.length)]!
    return treme(lado === 'azul' ? acampamento : girar(acampamento))
  }
  return treme(emVolta(frente(e, ROTA_DA_POSICAO[p], minuto), lado, p, 17))
}

// ---------- caminhos ----------

const EQUIPE_DO_OBJETIVO: Partial<Record<EventoPartida['tipo'], readonly Posicao[]>> = {
  dragao: ['cacador', 'meio', 'atirador', 'suporte'],
  batedor: ['topo', 'cacador', 'meio', 'suporte'],
  colosso: POSICOES,
  fim: POSICOES,
}
const POSICOES_DA_ROTA: Record<Rota, readonly Posicao[]> = { topo: ['topo'], meio: ['meio'], baixo: ['atirador', 'suporte'] }

function participa(x: EventoPartida, lado: Lado, p: Posicao, id: string): boolean {
  if (x.tipo === 'abate') return x.jogadorId === id || x.vitimaId === id || x.ajudantesIds!.includes(id)
  if (x.lado !== lado) return false
  return x.tipo === 'torre' ? POSICOES_DA_ROTA[x.rota!].includes(p) : (EQUIPE_DO_OBJETIVO[x.tipo]?.includes(p) ?? false)
}

function montarTrajetos(e: EstadoPartida, h: number[], locais: (Ponto | null)[]): Trajeto[] {
  const decisoes = new Set(e.eventos.filter((x) => x.tipo === 'decisao').map((x) => x.minuto))
  if (e.pendente) decisoes.add(e.minuto)
  return LADOS.flatMap((lado) => POSICOES.map((p) => montarTrajeto(e, h, locais, decisoes, lado, p)))
}

function montarTrajeto(e: EstadoPartida, h: number[], locais: (Ponto | null)[], decisoes: Set<number>, lado: Lado, p: Posicao): Trajeto {
  const { id } = e.config.escalacoes[lado].jogadores[p]
  const base = dentro(emVolta(BASES[lado], lado, p, 14))

  const duracao = (t: number) => MORTE.minima + (MORTE.maxima - MORTE.minima) * Math.min(1, t / MORTE.minutoMaxima)
  const abates = e.eventos.flatMap((x, i) => (x.tipo === 'abate' && participa(x, lado, p, id) ? [{ t: h[i]!, local: x.local!, morre: x.vitimaId === id }] : []))
  const presencas: (Parada & { morre: boolean; local: Local })[] = []
  e.eventos.forEach((x, i) => {
    if (!participa(x, lado, p, id)) return
    const t = h[i]!
    // A torres e objetivos só vai quem está vivo e tem tempo de chegar.
    if (x.tipo !== 'abate') {
      if (abates.some((a) => a.morre && a.t < t && t < a.t + duracao(a.t) + 0.2)) return
    }
    if (x.tipo !== 'abate' && x.tipo !== 'fim') {
      if (abates.some((a) => a.local !== x.local && Math.abs(a.t - t) < 0.2)) return
      const antes = presencas.at(-1)
      if (antes && antes.local !== x.local && t - antes.t < 0.2) return
    }
    presencas.push({ t, em: emVolta(locais[i]!, lado, p), morre: x.vitimaId === id, local: x.local! })
  })

  const mortes: [number, number][] = []
  const paradas: Parada[] = [{ t: 0, em: base }]
  const decide = (de: number, ate: number) => decisoes.has(Math.floor(de)) && de <= Math.floor(de) + DECISAO && Math.floor(de) + DECISAO < ate
  let caiu = false
  presencas.forEach((x, i) => {
    const proxima = presencas[i + 1]
    paradas.push({ t: x.t, em: x.em })
    caiu ||= x.morre
    // Quem cai em uma troca de abates só some depois da própria parte na luta.
    if (!caiu || (proxima && proxima.local === x.local && proxima.t - x.t < 0.12)) return
    caiu = false
    const de = x.t + 0.01
    const volta = x.t + duracao(x.t)
    // Enquanto está fora, fica parado onde caiu, e só muda de lugar ao voltar.
    const voltar = (t: number, em: Ponto) => {
      mortes.push([de, t])
      paradas.push({ t: de, em: x.em }, { t: t - 1e-6, em: x.em }, { t, em })
    }
    if (!proxima || proxima.t - volta > 0.35 || (proxima.t > volta && decide(volta, proxima.t))) voltar(volta, base)
    else {
      // O motor já o colocou em outra jogada: volta direto para perto dela.
      voltar(Math.max(de + (proxima.t - de) * 0.5, proxima.t - 0.05), proxima.em)
    }
  })

  /** O instante da decisão usa só o que já aconteceu, para não mudar com a resposta. */
  const seguirRotina = (t: number, semente: number, decisao: boolean) => {
    if (mortes.some(([de, ate]) => t >= de && t <= ate)) return
    if (presencas.some((x) => (decisao ? t - x.t : Math.abs(t - x.t)) < (decisao ? 0.12 : FOLGA) && (!decisao || x.t < t))) {
      if (decisao) paradas.push({ t, em: presencas.findLast((x) => x.t < t)!.em })
      return
    }
    const volta = mortes.findLast(([, ate]) => ate < t)?.[1] ?? 0
    paradas.push({ t, em: entre(base, rotina(e, lado, p, semente), Math.min(1, (t - volta) / 0.6)) })
  }
  const fim = fimDoTrecho(e)
  for (let m = 1; m <= Math.ceil(fim); m++) {
    seguirRotina(m, m, false)
    if (decisoes.has(m)) seguirRotina(m + DECISAO, m, true)
  }
  paradas.sort((a, b) => a.t - b.t)
  return { paradas, mortes }
}

function posicaoEm(paradas: Parada[], tempo: number): Ponto {
  let [de, ate] = [0, paradas.length - 1]
  if (tempo >= paradas[ate]!.t) return paradas[ate]!.em
  while (ate - de > 1) {
    const meio = (de + ate) >> 1
    if (paradas[meio]!.t <= tempo) de = meio
    else ate = meio
  }
  const [a, b] = [paradas[de]!, paradas[ate]!]
  return entre(a.em, b.em, (tempo - a.t) / (b.t - a.t))
}
