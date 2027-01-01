import { politicaIA, type Estilo, type Politica } from '../motor/decisoesIA'
import {
  aplicarAcao, distribuirPosicoes, iniciarDraft, outroLado, proximaAcao, type ContextoDraft, type EstadoDraft,
} from '../motor/draft'
import { escolherIA } from '../motor/draftIA'
import { escalarTitulares } from '../motor/escalar'
import { gerarOpinioes, type Opiniao } from '../motor/opinioes'
import { avancar, criarPartida, decidir, type EstadoPartida } from '../motor/partida'
import { regrasDaLiga } from '../motor/regras'
import { criarRng, sortear } from '../motor/rng'
import {
  bloqueados, criarSerie, definirLados, escalacoesDoJogo, escolhaIA, jogoDecisivo, ladoDaEquipe, quemEscolhe, registrarJogo,
  registrarPedido, sementeDoJogo, trocarTitular, vencedorDaSerie, type ConfigSerie, type EscolhaInicial, type EstadoSerie, type LadosDoJogo,
} from '../motor/serie'
import { resumirJogo, type ResumoJogo } from '../mundo/simularSerie'
import type { Escalacao, Lado, Mundo, Posicao, Regras } from '../tipos'

export type ModoDraft = 'jogado' | 'simulado'
export type ModoPartida = 'jogada' | 'assistida' | 'direta'

export interface Preparo {
  semente: string
  meuTime: string
  rival: string
  modoDraft: ModoDraft
  modoPartida: ModoPartida
  estilo: Estilo
  relogio: boolean
}

export type Acao =
  | { tipo: 'lados'; escolha: EscolhaInicial }
  | { tipo: 'campeao'; id: string }
  | { tipo: 'simularDraft' }
  | { tipo: 'trocarPosicoes'; de: Posicao; para: Posicao }
  | { tipo: 'confirmarPosicoes' }
  | { tipo: 'decidir'; opcaoId: string }
  | { tipo: 'decidirPeloEstilo'; estilo: Estilo }
  | { tipo: 'irAoFim'; estilo: Estilo }
  | { tipo: 'trocarTitular'; jogadorId: string }
  | { tipo: 'proximoJogo'; modoDraft: ModoDraft; modoPartida: ModoPartida }

export type Fase = 'lados' | 'draft' | 'posicoes' | 'partida' | 'resultado' | 'fim'

/** Uma série em andamento. Preparo e ações bastam para refazer todo o resto. */
export interface Dia {
  preparo: Preparo
  acoes: Acao[]
  fase: Fase
  modoDraft: ModoDraft
  modoPartida: ModoPartida
  serie: EstadoSerie
  /** Os jogos terminados, com os números que a carreira guarda. */
  resumos: ResumoJogo[]
  sementeJogo: string
  /** O que o rival já decidiu, quando é ele quem escolhe primeiro. */
  escolhaRival: EscolhaInicial | null
  lados: LadosDoJogo | null
  draft: EstadoDraft | null
  opinioes: Opiniao[]
  posicoes: Record<Lado, Record<Posicao, string>> | null
  partida: EstadoPartida | null
}

/** O que a carreira define. Nas escalações, o meu time é o `a`. */
export type SerieOficial = Pick<ConfigSerie, 'melhorDe' | 'decisivo' | 'escolheNoPrimeiro' | 'escalacoes' | 'patch'> & { regras: Regras }

/** Sem `oficial`, é um amistoso: valem as regras da liga do meu time, e a primeira escolha é sorteada. */
export function criarDia(mundo: Mundo, preparo: Preparo, oficial?: SerieOficial): Dia {
  if (preparo.meuTime === preparo.rival) throw new Error('Escolha dois times diferentes.')
  const meuTime = mundo.times.find((t) => t.id === preparo.meuTime)
  if (!meuTime) throw new Error(`O time "${preparo.meuTime}" não existe.`)
  const regras = oficial?.regras ?? regrasDaLiga(mundo, meuTime.ligaId)
  const serie = criarSerie({
    semente: preparo.semente,
    mundo: { ...mundo, regras },
    escalacoes: oficial?.escalacoes ?? { a: escalarTitulares(mundo, preparo.meuTime), b: escalarTitulares(mundo, preparo.rival) },
    melhorDe: oficial?.melhorDe ?? regras.melhorDe,
    patch: oficial?.patch ?? {},
    decisivo: oficial?.decisivo ?? false,
    escolheNoPrimeiro: oficial?.escolheNoPrimeiro ?? (sortear(criarRng(`${preparo.semente}:sorteio`)) < 0.5 ? 'a' : 'b'),
  })
  return iniciarJogo({ preparo, acoes: [], modoDraft: preparo.modoDraft, modoPartida: preparo.modoPartida, serie, resumos: [] })
}

function iniciarJogo(d: Pick<Dia, 'preparo' | 'acoes' | 'modoDraft' | 'modoPartida' | 'serie' | 'resumos'>): Dia {
  return {
    preparo: d.preparo, acoes: d.acoes, modoDraft: d.modoDraft, modoPartida: d.modoPartida, serie: d.serie, resumos: d.resumos,
    fase: 'lados',
    sementeJogo: sementeDoJogo(d.serie),
    escolhaRival: quemEscolhe(d.serie) === 'b' ? escolhaIA(d.serie) : null,
    lados: null, draft: null, opinioes: [], posicoes: null, partida: null,
  }
}

export function meuLado(d: Dia): Lado {
  if (!d.lados) throw new Error('Os lados ainda não foram definidos.')
  return ladoDaEquipe(d.lados, 'a')
}

export function contextoDraft(d: Dia): ContextoDraft {
  if (!d.lados) throw new Error('Os lados ainda não foram definidos.')
  const { mundo, patch } = d.serie.config
  return { mundo, patch, escalacoes: escalacoesDoJogo(d.serie, d.lados) }
}

const qualidade = (e: Escalacao) => (e.tecnico + e.analista) / 2
const politicaDe = (d: Dia, equipe: 'a' | 'b', estilo: Estilo): Politica => politicaIA(estilo, qualidade(d.serie.config.escalacoes[equipe]))
export const politicaMinha = (d: Dia, estilo: Estilo): Politica => politicaDe(d, 'a', estilo)

/** O estilo do rival muda de um jogo para outro. */
function politicaRival(d: Dia): Politica {
  const estilos: Estilo[] = ['agressivo', 'medio', 'passivo']
  return politicaDe(d, 'b', estilos[Math.floor(sortear(criarRng(`${d.sementeJogo}:estiloRival`)) * estilos.length)]!)
}

const sorteDoDraft = (d: Dia, passo: number) => criarRng(`${d.sementeJogo}:draft:${passo}`)

/** O que a comissão técnica escolheria agora. */
export const sugestaoIA = (d: Dia): string => escolherIA(d.draft!, contextoDraft(d), sorteDoDraft(d, d.draft!.passo))

/** Joga as vezes do rival, ou as dos dois, até a minha vez ou o fim do draft. */
function seguirDraft(d: Dia, tudo: boolean): Dia {
  const ctx = contextoDraft(d)
  const eu = meuLado(d)
  let draft = d.draft!
  for (let vez = proximaAcao(draft, ctx.mundo.regras); vez; vez = proximaAcao(draft, ctx.mundo.regras)) {
    if (!tudo && vez.lado === eu) return { ...d, draft, opinioes: gerarOpinioes(draft, ctx, `${d.sementeJogo}:draft:${draft.passo}`) }
    draft = aplicarAcao(draft, escolherIA(draft, ctx, sorteDoDraft(d, draft.passo)), ctx)
  }
  const posicionar = (l: Lado) => distribuirPosicoes(draft.picks[l], ctx.escalacoes[l], ctx.mundo.campeoes)
  return { ...d, draft, opinioes: [], fase: 'posicoes', posicoes: { azul: posicionar('azul'), vermelho: posicionar('vermelho') } }
}

function comecarPartida(d: Dia): Dia {
  const { escalacoes, mundo, patch } = contextoDraft(d)
  const partida = avancar(criarPartida({
    semente: d.sementeJogo, mundo, escalacoes, patch, campeoes: d.posicoes!, decisivo: jogoDecisivo(d.serie),
  }))
  const pronto = encerrarSeAcabou({ ...d, fase: 'partida', partida })
  return d.modoPartida === 'direta' ? irAoFim(pronto, d.preparo.estilo) : pronto
}

function encerrarSeAcabou(d: Dia): Dia {
  const p = d.partida!
  if (!p.vencedor) return d
  const resumo = resumirJogo(p, d.lados!, d.draft!.bans)
  const { vencedor, minutos, abates } = resumo
  const serie = registrarJogo(d.serie, {
    lados: d.lados!,
    campeoes: p.config.campeoes,
    vencedor, minutos, abates,
  })
  return { ...d, serie, resumos: [...d.resumos, resumo], fase: vencedorDaSerie(serie) ? 'fim' : 'resultado' }
}

function responder(d: Dia, minha: (d: Dia) => string): Dia {
  const p = d.partida!
  const eu = meuLado(d)
  const rival = outroLado(eu)
  const escolhas = { [eu]: minha(d), [rival]: politicaRival(d)(p.pendente!, rival, p) } as Record<Lado, string>
  return encerrarSeAcabou({ ...d, partida: avancar(decidir(p, escolhas)) })
}

const responderPeloEstilo = (d: Dia, estilo: Estilo) =>
  responder(d, (x) => politicaMinha(x, estilo)(x.partida!.pendente!, meuLado(x), x.partida!))

function irAoFim(d: Dia, estilo: Estilo): Dia {
  while (d.fase === 'partida') d = responderPeloEstilo(d, estilo)
  return d
}

const FASE_DA_ACAO: Record<Acao['tipo'], Fase> = {
  lados: 'lados', campeao: 'draft', simularDraft: 'draft', trocarPosicoes: 'posicoes', confirmarPosicoes: 'posicoes',
  decidir: 'partida', decidirPeloEstilo: 'partida', irAoFim: 'partida', trocarTitular: 'resultado', proximoJogo: 'resultado',
}

/** Aplica uma ação minha e tudo o que o rival faz em seguida. Não muda o dia recebido. */
export function agir(anterior: Dia, a: Acao): Dia {
  if (FASE_DA_ACAO[a.tipo] !== anterior.fase) throw new Error(`A ação "${a.tipo}" não vale na fase "${anterior.fase}".`)
  const d = { ...anterior, acoes: [...anterior.acoes, a] }
  switch (a.tipo) {
    case 'lados': {
      const lados = d.escolhaRival ? definirLados('b', d.escolhaRival, a.escolha) : definirLados('a', a.escolha, escolhaIA(d.serie, a.escolha))
      const pronto: Dia = { ...d, lados, fase: 'draft', draft: iniciarDraft(lados.primeiro, bloqueados(d.serie)) }
      return d.modoDraft === 'simulado' ? comecarPartida(seguirDraft(pronto, true)) : seguirDraft(pronto, false)
    }
    case 'campeao': {
      const draft = aplicarAcao(d.draft!, a.id, contextoDraft(d))
      const serie = d.opinioes.reduce(
        (s, o) => (o.autor.tipo === 'jogador' ? registrarPedido(s, o.autor.jogadorId, o.campeaoId === a.id) : s),
        d.serie,
      )
      return seguirDraft({ ...d, draft, serie }, false)
    }
    case 'simularDraft':
      return comecarPartida(seguirDraft(d, true))
    case 'trocarPosicoes': {
      const eu = meuLado(d)
      const minhas = d.posicoes![eu]
      return { ...d, posicoes: { ...d.posicoes!, [eu]: { ...minhas, [a.de]: minhas[a.para], [a.para]: minhas[a.de] } } }
    }
    case 'confirmarPosicoes':
      return comecarPartida(d)
    case 'decidir':
      return responder(d, () => a.opcaoId)
    case 'decidirPeloEstilo':
      return responderPeloEstilo(d, a.estilo)
    case 'irAoFim':
      return irAoFim(d, a.estilo)
    case 'trocarTitular':
      return { ...d, serie: trocarTitular(d.serie, 'a', a.jogadorId) }
    case 'proximoJogo':
      return iniciarJogo({ ...d, modoDraft: a.modoDraft, modoPartida: a.modoPartida })
  }
}
