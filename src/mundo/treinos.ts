import { ESTADO, EVOLUCAO, MAESTRIA, TREINO } from '../motor/constantes'
import { regrasDaLiga } from '../motor/regras'
import type { ConfigSerie } from '../motor/serie'
import { POSICOES } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { overDaEscalacao, somarMaestria } from './desempenho'
import { limite } from './formatos/suico'
import { simularSerie, type ResumoSerie } from './simularSerie'
import { configDaSerie, semanaAbsoluta, seriesDoDia } from './temporada'
import { escalarNaCarreira, limitarEnergia, treinarEntrosamento, type Intensidade, type TreinoEquipe, type Vestiario } from './vestiario'

export interface AgendaDeTreinos {
  treinos: Pick<TreinoEquipe, 'dia' | 'rivalId'>[]
  /** Por que não há nada marcado. Nulo se há, ou se os treinos da semana já foram feitos. */
  motivo: 'semDia' | 'semRival' | 'descanso' | null
}

const regiaoDe = (c: Carreira, timeId: string) => {
  const { ligaId } = c.mundo.times.find((t) => t.id === timeId)!
  return c.mundo.ligas.find((l) => l.id === ligaId)!.regiaoId
}
const segundaDe = (dia: number) => dia - (dia % DIAS_DA_SEMANA)
const over = (c: Carreira, timeId: string) => overDaEscalacao(escalarNaCarreira(c, timeId))

/** O torneio em que o time está agora, com a região que o recebe. Vale desde que as vagas saem até acabar a fase em que ele caiu. */
export function campDe(c: Carreira, timeId: string): { competicaoId: string; sede: string | null } | null {
  const torneio = c.mundo.competicoes.find((x) => {
    const estado = c.temporada.competicoes[x.id]
    if (x.ligaId !== undefined || !estado?.entradas || estado.classificacao) return false
    return x.fases.some((f) => {
      const aberta = estado.fases.find((e) => e.faseId === f.id)
      return aberta ? !aberta.classificacao && aberta.times.includes(timeId) : estado.entradas![f.id]?.includes(timeId)
    })
  })
  if (!torneio) return null
  const { sedes = [] } = torneio
  return { competicaoId: torneio.id, sede: sedes[(c.temporada.numero - 1) % sedes.length] ?? null }
}

/** Quem pode treinar com o meu time neste dia, do mais forte ao mais fraco. */
export function adversariosPossiveis(c: Carreira, dia: number): string[] {
  const meuCamp = campDe(c, c.timeId)
  const regiao = meuCamp ? meuCamp.sede : regiaoDe(c, c.timeId)
  const fora = new Set([c.timeId])
  const ocupar = (d: number, so: (s: { a: string; b: string }) => boolean) => {
    for (const { serie } of seriesDoDia(c.temporada, d)) if (so(serie)) fora.add(serie.a).add(serie.b)
  }
  ocupar(dia, () => true)
  for (let d = dia; d < segundaDe(dia) + DIAS_DA_SEMANA; d++) ocupar(d, (s) => s.a === c.timeId || s.b === c.timeId)
  return c.mundo.times.filter((t) => {
    if (fora.has(t.id)) return false
    const camp = campDe(c, t.id)
    return camp ? camp.competicaoId === meuCamp?.competicaoId : regiaoDe(c, t.id) === regiao
  }).map(({ id }) => ({ id, over: over(c, id) })).sort((x, y) => y.over - x.over || (x.id < y.id ? -1 : 1)).map((x) => x.id)
}

/** Com quem dá para treinar nos dias de treino que restam nesta semana ou, sem nenhum, nos da próxima. Do mais forte ao mais fraco. */
export function rivaisDaSemana(c: Carreira): string[] {
  const dias = TREINO.dias[2].map((d) => segundaDe(c.dia) + d)
  const restam = dias.filter((d) => d >= c.dia)
  const rivais = new Set((restam.length > 0 ? restam : dias.map((d) => d + DIAS_DA_SEMANA)).flatMap((d) => adversariosPossiveis(c, d)))
  return [...rivais].map((id) => ({ id, over: over(c, id) })).sort((x, y) => y.over - x.over || (x.id < y.id ? -1 : 1)).map((x) => x.id)
}

/** Como o jogador deve começar a próxima semana com este treino. Conta os jogos e os treinos em equipe que faltam, com séries de tamanho médio. */
export function previsaoDeEnergia(c: Carreira, jogadorId: string, treino: Intensidade | 'descanso'): 'cheia' | 'sobe' | 'igual' | 'cai' {
  const titular = Object.values(escalarNaCarreira(c, c.timeId).jogadores).some((j) => j.id === jogadorId)
  const agora = c.vestiario.jogadores[jogadorId]!.energia
  let gasto = treino === 'descanso' ? 0 : ESTADO.energiaDoTreino[treino]
  if (titular) {
    gasto += agendaDeTreinos(c).treinos.length * TREINO.energia
    for (let d = c.dia; d < segundaDe(c.dia) + DIAS_DA_SEMANA; d++) {
      for (const s of seriesDoDia(c.temporada, d)) {
        if (s.serie.resultado || (s.serie.a !== c.timeId && s.serie.b !== c.timeId)) continue
        const { melhorDe } = configDaSerie(c.mundo, c.temporada, s)
        gasto += ((melhorDe + (melhorDe + 1) / 2) / 2) * ESTADO.energiaPorJogo
      }
    }
  }
  const depois = agora - gasto + ESTADO.energiaDoDomingo
  if (depois >= 0) return 'cheia'
  // Meio ponto de energia não se vê na tela.
  const margem = -ESTADO.energiaMinima / 200
  return depois > agora + margem ? 'sobe' : depois < agora - margem ? 'cai' : 'igual'
}

/** Se o meu time está vivo em uma fase que marca as séries aos poucos: pode aparecer uma que a previsão de energia não conta. */
export function podeSurgirSerie(c: Carreira): boolean {
  return c.mundo.competicoes.some((x) => x.fases.some((f) => {
    const estado = c.temporada.competicoes[x.id]?.fases.find((e) => e.faseId === f.id)
    if (f.tipo === 'todosContraTodos' || !estado || estado.classificacao || !estado.times.includes(c.timeId)) return false
    const minhas = estado.series.filter((s) => s.resultado && (s.a === c.timeId || s.b === c.timeId))
    const vitorias = minhas.filter((s) => s.resultado!.vencedor === (s.a === c.timeId ? 'a' : 'b')).length
    const derrotas = minhas.length - vitorias
    if (f.tipo !== 'suico') return derrotas < (f.tipo === 'eliminacao' ? 1 : 2)
    const precisa = limite(estado.times)
    return vitorias < precisa && derrotas < precisa
  }))
}

/** O que está marcado de hoje até domingo. A tela e o jogo usam a mesma conta. */
export function agendaDeTreinos(c: Carreira): AgendaDeTreinos {
  const segunda = segundaDe(c.dia)
  const { planoTreinos, treinos } = c.vestiario
  const feitos = treinos.filter((t) => t.dia >= segunda && t.dia < c.dia)
  const diasDeSerie = new Set(Array.from({ length: DIAS_DA_SEMANA }, (_, i) => segunda + i)
    .filter((d) => seriesDoDia(c.temporada, d).some(({ serie: s }) => s.a === c.timeId || s.b === c.timeId)))
  const quantidade = planoTreinos.quantidade === 'tecnico' ? quantosDoTecnico(c, diasDeSerie.size) : planoTreinos.quantidade
  if (quantidade === 0) return { treinos: [], motivo: 'descanso' }
  const faltam = quantidade - feitos.length
  if (faltam <= 0) return { treinos: [], motivo: null }

  const livres = TREINO.dias[quantidade].map((d) => segunda + d).filter((d) => d >= c.dia && !diasDeSerie.has(d))
  // Os dias em que o adversário escolhido pode vêm antes.
  const semEscolhido = (x: { rivais: string[] }) => (planoTreinos.rivalId !== null && x.rivais.includes(planoTreinos.rivalId) ? 0 : 1)
  const marcados = livres.map((dia) => ({ dia, rivais: adversariosPossiveis(c, dia) })).filter((x) => x.rivais.length > 0)
    .sort((x, y) => semEscolhido(x) - semEscolhido(y)).slice(0, faltam).sort((x, y) => x.dia - y.dia)
  if (marcados.length === 0) return { treinos: [], motivo: feitos.length > 0 ? null : livres.length === 0 ? 'semDia' : 'semRival' }

  const recentes = treinos.filter((t) => t.dia >= segunda - TREINO.semanasSemRepetir * DIAS_DA_SEMANA).map((t) => t.rivalId)
  return {
    motivo: null,
    treinos: marcados.map(({ dia, rivais }) => {
      const rivalId = escolherRival(c, rivais, recentes)
      recentes.push(rivalId)
      return { dia, rivalId }
    }),
  }
}

/** O que escolhi, se ele puder. Senão, o de força mais próxima que não treinou comigo há pouco ou, sem nenhum, o que treinou há mais tempo. */
function escolherRival(c: Carreira, rivais: string[], recentes: string[]): string {
  const { rivalId } = c.vestiario.planoTreinos
  if (rivalId !== null && rivais.includes(rivalId)) return rivalId
  const novos = rivais.filter((r) => !recentes.includes(r))
  const ultimoTreino = (id: string) => recentes.lastIndexOf(id)
  if (novos.length === 0) return rivais.reduce((m, x) => (ultimoTreino(x) < ultimoTreino(m) ? x : m))
  const meu = over(c, c.timeId)
  const distancia = (id: string) => Math.abs(over(c, id) - meu)
  return novos.map((id) => ({ id, d: distancia(id) })).reduce((m, x) => (x.d < m.d ? x : m)).id
}

function quantosDoTecnico(c: Carreira, seriesNaSemana: number): 0 | 1 | 2 {
  const { jogadores } = escalarNaCarreira(c, c.timeId)
  const energia = POSICOES.reduce((n, p) => n + c.vestiario.jogadores[jogadores[p].id]!.energia, 0) / POSICOES.length
  return energia < EVOLUCAO.tecnico.energiaDeDescanso ? 0 : seriesNaSemana === 0 ? 2 : 1
}

export function definirTreinos(c: Carreira, plano: Vestiario['planoTreinos']): Carreira {
  if (plano.rivalId !== null && (plano.rivalId === c.timeId || !c.mundo.times.some((t) => t.id === plano.rivalId))) {
    throw new Error(`Não dá para treinar com "${plano.rivalId}".`)
  }
  return { ...c, vestiario: { ...c.vestiario, planoTreinos: plano } }
}

/** Faz o treino marcado para hoje, se houver. Só o meu time muda: nada conta para tabela, estatísticas, forma ou moral. */
export function treinarEmEquipe(c: Carreira, jogar: (x: ConfigSerie) => ResumoSerie = simularSerie): Carreira {
  // A terça, a quarta e a quinta são conferidas antes, para não montar a agenda nos outros dias.
  if (!TREINO.dias[2].some((d) => d === c.dia % DIAS_DA_SEMANA)) return c
  const hoje = agendaDeTreinos(c).treinos.find((t) => t.dia === c.dia)
  if (!hoje) return c
  const escalacoes = { a: escalarNaCarreira(c, c.timeId), b: escalarNaCarreira(c, hoje.rivalId) }
  const regras = regrasDaLiga(c.mundo, c.mundo.times.find((t) => t.id === c.timeId)!.ligaId)
  const r = jogar({
    semente: `${c.temporada.semente}:treino:${c.dia}`, mundo: { ...c.mundo, regras }, escalacoes, melhorDe: regras.melhorDe,
    patch: c.vestiario.patch.efeitos, decisivo: false, escolheNoPrimeiro: 'a',
  })

  const jogadores = { ...c.vestiario.jogadores }
  const maestrias = new Map<string, Record<string, number>>()
  const porJogo = MAESTRIA.porJogoDeTreino * (MAESTRIA.analista.minimo + (MAESTRIA.analista.ganho * escalacoes.a.analista) / 99)
  for (const p of POSICOES) {
    const j = escalacoes.a.jogadores[p]
    const e = jogadores[j.id]!
    const minhas = { ...j.maestrias }
    const usos = { ...e.usos }
    for (const campeao of r.jogos.map((x) => x.campeoes.a[p]).filter(Boolean)) {
      minhas[campeao] = somarMaestria(minhas[campeao] ?? 0, porJogo)
      usos[campeao] = semanaAbsoluta(c)
    }
    maestrias.set(j.id, minhas)
    jogadores[j.id] = { ...e, usos, energia: limitarEnergia(e.energia - TREINO.energia) }
  }
  const diferenca = overDaEscalacao(escalacoes.b) - overDaEscalacao(escalacoes.a)
  const fator = Math.min(TREINO.fator.maximo, Math.max(TREINO.fator.minimo, 1 + diferenca / TREINO.fator.escala))
  const meu = c.vestiario.times[c.timeId]!
  const treino: TreinoEquipe = {
    ...hoje, placar: [r.placar.a, r.placar.b], campeoes: [...new Set(r.jogos.flatMap((x) => Object.values(x.campeoes.a)))],
  }
  return {
    ...c,
    mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (maestrias.has(j.id) ? { ...j, maestrias: maestrias.get(j.id)! } : j)) },
    vestiario: {
      ...c.vestiario, jogadores,
      times: { ...c.vestiario.times, [c.timeId]: { ...meu, entrosamento: treinarEntrosamento(meu.entrosamento, fator) } },
      treinos: [...c.vestiario.treinos, treino].slice(-TREINO.guardados),
    },
  }
}
