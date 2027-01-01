import { escalarTitulares } from '../motor/escalar'
import { regrasDaFase } from '../motor/regras'
import type { ConfigSerie } from '../motor/serie'
import type { Competicao, FaseCompeticao, Mundo } from '../tipos'
import { diaDaSerie, DIAS_DA_SEMANA, distribuirDias } from './agenda'
import { semEstatisticas, somarSerie, type Estatisticas } from './estatisticas'
import { FORMATOS, type ConfigFase, type Serie } from './formatos/formato'
import { pontosAnteriores, type PontosRanking } from './ranking'
import type { ResumoSerie } from './simularSerie'
import { resolverVagas, separarRegioes } from './vagas'
import { escalar, type Sala } from './vestiario'

export interface EstadoFase {
  faseId: string
  /** Na ordem de entrada: o primeiro é o cabeça de chave. */
  times: string[]
  series: Serie[]
  /** Só com a fase encerrada. */
  classificacao: string[] | null
}

export interface EstadoCompeticao {
  /** faseId -> times que entram direto. Nulo enquanto as competições anteriores não terminam. */
  entradas: Record<string, string[]> | null
  /** Só as fases que já começaram a ser definidas. */
  fases: EstadoFase[]
  classificacao: string[] | null
  estatisticas: Estatisticas
}

export interface Temporada {
  numero: number
  semente: string
  /** O que os dois anos anteriores valem no ranking deste. */
  pontosAnteriores: PontosRanking
  competicoes: Record<string, EstadoCompeticao>
}

export interface EnderecoSerie { competicaoId: string; faseId: string; serieId: string }

export const sementeDoAno = (semente: string, numero: number) => `${semente}:${numero}`

export const diasDoAno = (mundo: Mundo) => Math.max(...mundo.calendario.map((p) => p.fim)) * DIAS_DA_SEMANA

export const semanasDoAno = (mundo: Mundo) => diasDoAno(mundo) / DIAS_DA_SEMANA
/** A semana de hoje, contando desde a primeira da carreira. */
export const semanaAbsoluta = (c: { mundo: Mundo; temporada: Temporada; dia: number }) =>
  (c.temporada.numero - 1) * semanasDoAno(c.mundo) + Math.floor(c.dia / DIAS_DA_SEMANA) + 1

/** `anteriores` vai da mais antiga à mais recente. */
export function criarTemporada(mundo: Mundo, numero: number, semente: string, anteriores: Temporada[]): Temporada {
  return abrirCompeticoes(mundo, {
    numero, semente, pontosAnteriores: pontosAnteriores(mundo, anteriores),
    competicoes: Object.fromEntries(mundo.competicoes.map((c) => [c.id, { entradas: null, fases: [], classificacao: null, estatisticas: semEstatisticas() }])),
  })
}

export function seriesDoDia(t: Temporada, dia: number): (EnderecoSerie & { serie: Serie })[] {
  return Object.entries(t.competicoes).flatMap(([competicaoId, c]) =>
    c.fases.flatMap((f) => f.series.filter((s) => s.dia === dia).map((serie) => ({ competicaoId, faseId: f.faseId, serieId: serie.id, serie }))))
}

function localizar(mundo: Mundo, t: Temporada, e: EnderecoSerie) {
  const competicao = mundo.competicoes.find((c) => c.id === e.competicaoId)
  const fase = competicao?.fases.find((f) => f.id === e.faseId)
  const serie = t.competicoes[e.competicaoId]?.fases.find((f) => f.faseId === e.faseId)?.series.find((s) => s.id === e.serieId)
  if (!competicao || !fase || !serie) throw new Error(`A série "${e.competicaoId}, ${e.faseId}, ${e.serieId}" não existe.`)
  return { competicao, fase, serie }
}

/** Sem `sala`, todos estão neutros. */
export function configDaSerie(mundo: Mundo, t: Temporada, e: EnderecoSerie, sala?: Pick<Sala, 'vestiario' | 'meuTime'>): ConfigSerie {
  const { competicao, fase, serie } = localizar(mundo, t, e)
  const regras = regrasDaFase(mundo, competicao, fase, serie.decisiva)
  const escalacao = (id: string) => (sala ? escalar(mundo, sala.vestiario, id, sala.meuTime) : escalarTitulares(mundo, id))
  return {
    semente: `${t.semente}:${e.competicaoId}:${e.faseId}:${e.serieId}`,
    mundo: { ...mundo, regras },
    escalacoes: { a: escalacao(serie.a), b: escalacao(serie.b) },
    melhorDe: regras.melhorDe,
    patch: sala?.vestiario.patch.efeitos ?? {},
    decisivo: competicao.ligaId === undefined || fase.recebe !== undefined,
    escolheNoPrimeiro: 'a',
  }
}

/** Joga as séries do dia que ainda não têm resultado. */
export function jogarDia(
  mundo: Mundo, t: Temporada, dia: number, jogar: (c: ConfigSerie, e: EnderecoSerie) => ResumoSerie, sala?: Pick<Sala, 'vestiario' | 'meuTime'>,
): Temporada {
  return seriesDoDia(t, dia).filter((x) => !x.serie.resultado)
    .reduce((atual, { serie: _, ...e }) => registrarSerie(mundo, atual, e, jogar(configDaSerie(mundo, atual, e, sala), e)), t)
}

/** Guarda o resultado e abre o que depende dele: a próxima rodada, a próxima fase ou as próximas competições. */
export function registrarSerie(mundo: Mundo, t: Temporada, e: EnderecoSerie, r: ResumoSerie): Temporada {
  const { competicao, serie } = localizar(mundo, t, e)
  if (serie.resultado) throw new Error('Esta série já tem resultado.')
  const resultado = {
    placar: r.placar, vencedor: r.vencedor,
    jogos: r.jogos.map(({ vencedor, minutos, abates, campeoes }) => ({ vencedor, minutos, abates, campeoes })),
  }
  const estado = t.competicoes[e.competicaoId]!
  const fases = estado.fases.map((f) =>
    f.faseId === e.faseId ? { ...f, series: f.series.map((s) => (s.id === e.serieId ? { ...s, resultado } : s)) } : f)
  const novo = seguirCompeticao(mundo, t, competicao, { ...estado, fases, estatisticas: somarSerie(estado.estatisticas, r) })
  const depois = { ...t, competicoes: { ...t.competicoes, [e.competicaoId]: novo } }
  return novo.classificacao ? abrirCompeticoes(mundo, depois) : depois
}

export function configDaFase(mundo: Mundo, t: Temporada, c: Competicao, f: FaseCompeticao): ConfigFase {
  const regiao = new Map(mundo.ligas.map((l) => [l.id, l.regiaoId]))
  return {
    tipo: f.tipo, grupos: f.grupos, avancam: f.avancam, semente: `${t.semente}:${c.id}:${f.id}`,
    regioes: Object.fromEntries(mundo.times.map((x) => [x.id, regiao.get(x.ligaId)!])),
  }
}

/** Cria as séries que já dá para definir, encerra as fases completas e abre as que esperavam por elas. */
function seguirCompeticao(mundo: Mundo, t: Temporada, c: Competicao, estado: EstadoCompeticao): EstadoCompeticao {
  const fases = [...estado.fases]
  for (const f of c.fases) {
    const config = configDaFase(mundo, t, c, f)
    let i = fases.findIndex((x) => x.faseId === f.id)
    if (i < 0) {
      const anterior = f.recebe === undefined ? null : fases.find((x) => x.faseId === f.recebe)
      if (anterior === undefined || anterior?.classificacao === null) continue
      const recebidos = anterior ? anterior.classificacao!.slice(0, c.fases.find((x) => x.id === f.recebe)!.avancam) : []
      const diretos = estado.entradas![f.id]!
      const times = [...diretos, ...recebidos]
      // Só quem chega de fora é rearrumado: depois de uma fase inteira do torneio, vale a classificação dela.
      const arrumar = c.ligaId === undefined && diretos.length > 0
      i = fases.push({ faseId: f.id, times: arrumar ? separarRegioes(times, f, config) : times, series: [], classificacao: null }) - 1
    }
    const atual = fases[i]!
    if (atual.classificacao) continue
    const formato = FORMATOS[f.tipo]
    const novas = formato.proximas(atual.times, atual.series, config)
    const blocos = distribuirDias(formato.rodadas(atual.times, config), f.semana, f.semanas, f.dias)
    const series = [...atual.series, ...novas.map((s): Serie => ({ ...s, dia: diaDaSerie(blocos[s.rodada - 1]!, s.lugar.numero, s.lugar.total) }))]
    const acabou = series.every((s) => s.resultado)
    fases[i] = { ...atual, series, classificacao: acabou ? formato.classificar(atual.times, series, config) : null }
  }
  const encerrada = fases.length === c.fases.length && fases.every((f) => f.classificacao)
  // Quem chegou à última fase vem primeiro, seguido dos eliminados nas anteriores.
  const classificacao = encerrada ? [...new Set([...fases].reverse().flatMap((f) => f.classificacao!))] : null
  return { ...estado, fases, classificacao }
}

/** A primeira semana da competição. */
export const inicioDe = (c: Competicao) => Math.min(...c.fases.map((f) => f.semana))
/** A última semana da competição. */
export const fimDe = (c: Competicao) => Math.max(...c.fases.map((f) => f.semana + f.semanas - 1))

/** Abre as competições cujas anteriores, no calendário, já terminaram. */
export function abrirCompeticoes(mundo: Mundo, t: Temporada): Temporada {
  const competicoes = { ...t.competicoes }
  for (const c of mundo.competicoes) {
    const estado = t.competicoes[c.id]!
    const esperando = mundo.competicoes.some((x) => fimDe(x) < inicioDe(c) && !t.competicoes[x.id]!.classificacao)
    if (estado.entradas || esperando) continue
    competicoes[c.id] = seguirCompeticao(mundo, t, c, { ...estado, entradas: resolverVagas(mundo, t, c) })
  }
  return { ...t, competicoes }
}
