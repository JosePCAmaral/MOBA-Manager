import type { Competicao, FaseCompeticao, Mundo, Posicao } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira, EnderecoFase } from './carreira'
import { montarTabela, type LinhaTabela } from './classificacao'
import type { NumerosCampeao, NumerosJogador } from './estatisticas'
import { desenharChave, type CasaDaChave } from './formatos/chave'
import { FORMATOS, type Serie } from './formatos/formato'
import { dividirEmGrupos } from './formatos/grupos'
import { configDaFase, inicioDe, type EstadoFase, type Temporada } from './temporada'

/** Quem é, mesmo que já tenha saído do time, esteja na base ou tenha parado de jogar. Nulo se a carreira não lembra mais. */
export function acharPessoa(c: Carreira, id: string): { nick: string; timeId: string; posicao: Posicao } | null {
  const pessoa = c.mundo.jogadores.find((j) => j.id === id) ?? c.base?.jovens.find((j) => j.id === id) ?? c.aposentados.find((a) => a.jogadorId === id)
  return pessoa ? { nick: pessoa.nick, timeId: pessoa.timeId, posicao: pessoa.posicao } : null
}

/** A tabela de cada grupo da fase, do primeiro ao último. Nula em chaves, que não têm tabela. */
export function tabelaDaFase(mundo: Mundo, t: Temporada, e: EnderecoFase): LinhaTabela[][] | null {
  const competicao = mundo.competicoes.find((c) => c.id === e.competicaoId)!
  const fase = competicao.fases.find((f) => f.id === e.faseId)!
  const estado = estadoDaFase(t, e)
  if (!estado || !temTabela(fase)) return null
  const config = configDaFase(mundo, t, competicao, fase)
  const { semente } = config
  if (fase.tipo === 'suico') {
    // O suíço tem desempate próprio, e o mata-mata segue essa ordem.
    const ordem = FORMATOS.suico.classificar(estado.times, estado.series.filter((s) => s.resultado), config)
    return [montarTabela(estado.times, estado.series, semente).sort((x, y) => ordem.indexOf(x.timeId) - ordem.indexOf(y.timeId))]
  }
  return dividirEmGrupos(estado.times, fase.grupos).map((times, i) => montarTabela(times, estado.series.filter((s) => s.grupo === i), semente))
}

/** Se os times da liga disputam alguma coisa. Ligas sem jogos existem só para treinos e amistosos. */
export const ligaTemJogos = (mundo: Mundo, ligaId: string) =>
  mundo.competicoes.some((c) => c.ligaId === ligaId || c.fases.some((f) => f.vagas.some((v) => v.ligaId === ligaId)))

export const temTabela = (f: FaseCompeticao) => f.tipo === 'todosContraTodos' || f.tipo === 'suico'

export const estadoDaFase = (t: Temporada, e: EnderecoFase): EstadoFase | undefined =>
  t.competicoes[e.competicaoId]?.fases.find((f) => f.faseId === e.faseId)

const inicio = (series: Serie[]) => Math.min(...series.map((s) => s.dia))

/** A fase em que meu time está: a primeira ainda em disputa ou, sem nenhuma, a última que ele jogou. */
export function minhaFase(c: Carreira): EnderecoFase | null {
  const minhas = Object.entries(c.temporada.competicoes)
    .flatMap(([competicaoId, x]) => x.fases.map((f) => ({ competicaoId, f })))
    .filter(({ f }) => f.series.length > 0 && f.times.includes(c.timeId))
    .sort((x, y) => inicio(x.f.series) - inicio(y.f.series))
  const atual = minhas.find(({ f }) => !f.classificacao) ?? minhas.at(-1)
  return atual ? { competicaoId: atual.competicaoId, faseId: atual.f.faseId } : null
}

/** Em que lugar o time terminou a competição, a partir de 1. Nulo se ela não acabou ou se ele não jogou. */
export function colocacao(t: Temporada, competicaoId: string, timeId: string): number | null {
  const lugar = t.competicoes[competicaoId]?.classificacao?.indexOf(timeId) ?? -1
  return lugar < 0 ? null : lugar + 1
}

/** Em que lugar o time terminou uma fase encerrada. Com grupos, vale o lugar no grupo dele, a partir do 0. */
export function lugarNaFase(mundo: Mundo, t: Temporada, e: EnderecoFase, timeId: string): { lugar: number; grupo: number | null } | null {
  const { grupos } = mundo.competicoes.find((c) => c.id === e.competicaoId)!.fases.find((f) => f.id === e.faseId)!
  const { times, classificacao } = estadoDaFase(t, e)!
  if (!classificacao?.includes(timeId)) return null
  if (grupos === 1) return { lugar: classificacao.indexOf(timeId) + 1, grupo: null }
  const divididos = dividirEmGrupos(times, grupos)
  const grupo = divididos.findIndex((g) => g.includes(timeId))
  return { lugar: classificacao.filter((x) => divididos[grupo]!.includes(x)).indexOf(timeId) + 1, grupo }
}

/** Cada casa da chave com a série dela, se já existe. Antes de a fase começar, os times são nulos. Vazia em fases por pontos. */
export function chaveDaFase(mundo: Mundo, t: Temporada, e: EnderecoFase): (CasaDaChave & { serie?: Serie })[] {
  const competicao = mundo.competicoes.find((c) => c.id === e.competicaoId)!
  const fase = competicao.fases.find((f) => f.id === e.faseId)!
  if (temTabela(fase)) return []
  const config = configDaFase(mundo, t, competicao, fase)
  const estado = estadoDaFase(t, e)
  if (!estado) return desenharChave(Array.from({ length: fase.times }, (_, i) => String(i)), [], config).map((casa) => ({ ...casa, a: null, b: null }))
  return desenharChave(estado.times, estado.series, config).map((casa) => {
    const serie = estado.series.find((s) => s.id === casa.id)
    // A série já criada diz quem é quem.
    return serie ? { ...casa, a: serie.a, b: serie.b, serie } : casa
  })
}

/** Os campeões de cada ano, do primeiro ao atual: competicaoId -> timeId. No atual, só as competições que já acabaram. */
export const campeoesPorAno = (c: Carreira): Carreira['historico'] => [
  ...c.historico,
  { temporada: c.temporada.numero, campeoes: Object.fromEntries(Object.entries(c.temporada.competicoes).flatMap(([id, x]) => (x.classificacao ? [[id, x.classificacao[0]!]] : []))) },
]

/** O que o time ganhou na carreira, com os torneios primeiro. */
export function titulosDoTime(c: Carreira, timeId: string): { nome: string; temporadas: number[] }[] {
  const anos = campeoesPorAno(c)
  return [...c.mundo.competicoes].sort((x, y) => Number(x.ligaId !== undefined) - Number(y.ligaId !== undefined))
    .map((x) => ({ nome: x.nome, temporadas: anos.filter((a) => a.campeoes[x.id] === timeId).map((a) => a.temporada) }))
    .filter((x) => x.temporadas.length > 0)
}

export const comecou = (c: Competicao, dia: number) => dia >= (inicioDe(c) - 1) * DIAS_DA_SEMANA

/** As etapas da liga no ano, em ordem. */
export const etapasDaLiga = (mundo: Mundo, ligaId: string) =>
  mundo.competicoes.filter((c) => c.ligaId === ligaId).sort((x, y) => inicioDe(x) - inicioDe(y))

/** A última etapa que já começou ou, antes de todas, a primeira. */
export function etapaAtual(mundo: Mundo, ligaId: string, dia: number): Competicao {
  const etapas = etapasDaLiga(mundo, ligaId)
  return etapas.findLast((c) => comecou(c, dia)) ?? etapas[0]!
}

/** A primeira fase ainda em disputa ou, com tudo encerrado, a última. */
export function faseAtual(c: Competicao, t: Temporada): FaseCompeticao {
  return c.fases.find((f) => !estadoDaFase(t, { competicaoId: c.id, faseId: f.id })?.classificacao) ?? c.fases.at(-1)!
}

/** Abaixo disto, a média diz pouco: quem jogou menos fica depois dos outros. */
export const JOGOS_PARA_LIDERAR = 5

export type LinhaJogador = NumerosJogador & { id: string; kda: number }
export type LinhaCampeao = NumerosCampeao & { id: string; taxa: number }

export function listarJogadores(numeros: Record<string, NumerosJogador>, ordem: 'jogos' | 'abates' | 'mortes' | 'assistencias' | 'kda'): LinhaJogador[] {
  const linhas = Object.entries(numeros).map(([id, n]) => ({ ...n, id, kda: (n.abates + n.assistencias) / Math.max(1, n.mortes) }))
  return ordenar(linhas, ordem, ordem === 'kda' ? (x) => x.jogos : null, (x) => x.abates)
}

export function listarCampeoes(numeros: Record<string, NumerosCampeao>, ordem: 'escolhas' | 'bans' | 'taxa'): LinhaCampeao[] {
  const linhas = Object.entries(numeros).map(([id, n]) => ({ ...n, id, taxa: n.escolhas > 0 ? n.vitorias / n.escolhas : 0 }))
  return ordenar(linhas, ordem, ordem === 'taxa' ? (x) => x.escolhas : null, (x) => x.escolhas)
}

function ordenar<T extends { id: string }, K extends keyof T>(linhas: T[], ordem: K, jogos: ((x: T) => number) | null, desempate: (x: T) => number): T[] {
  const poucos = (x: T) => (jogos && jogos(x) < JOGOS_PARA_LIDERAR ? 1 : 0)
  return linhas.sort((x, y) => poucos(x) - poucos(y) || Number(y[ordem]) - Number(x[ordem]) || desempate(y) - desempate(x) || (x.id < y.id ? -1 : 1))
}
