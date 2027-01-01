import { criarDia, type Dia, type Preparo } from '../dia/dia'
import { CARREIRA } from '../motor/constantes'
import type { ConfigSerie } from '../motor/serie'
import type { Mundo } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Aposentado, Base } from './base'
import { criarMercado, recolherSobra, type Mercado } from './contratos'
import { aplicarSerie } from './desempenho'
import { semEstatisticas } from './estatisticas'
import type { Serie } from './formatos/formato'
import { virarSemana } from './semana'
import { inverterSerie, simularSerie, type ResumoSerie } from './simularSerie'
import { configDaSerie, criarTemporada, diasDoAno, jogarDia, registrarSerie, semanaAbsoluta, seriesDoDia, type EnderecoSerie, type Temporada } from './temporada'
import { treinarEmEquipe } from './treinos'
import { criarVestiario, oversDe, salaDe, type Vestiario } from './vestiario'

export interface Carreira {
  versao: number
  id: string
  manager: string
  timeId: string
  semente: string
  mundo: Mundo
  /** O dia de hoje, a partir de 0. Os anteriores estão completos. */
  dia: number
  temporada: Temporada
  vestiario: Vestiario
  /** As duas últimas, sem estatísticas, da mais antiga à mais recente. */
  anteriores: Temporada[]
  /** `campeoes`: competicaoId -> timeId */
  historico: { temporada: number; campeoes: Record<string, string> }[]
  mercado: Mercado
  /** Nula enquanto as categorias de base não existem. */
  base: Base | null
  aposentados: Aposentado[]
  /** O número do próximo jogador criado. Nunca volta. */
  proximoId: number
}

export type EnderecoFase = Pick<EnderecoSerie, 'competicaoId' | 'faseId'>
export type Parada =
  | { tipo: 'minhaSerie'; endereco: EnderecoSerie }
  | { tipo: 'faseEncerrada'; fases: EnderecoFase[] }
  | { tipo: 'fimDoAno' }

export type MinhaSerie = EnderecoSerie & { serie: Serie }

const sementeDoAno = (semente: string, numero: number) => `${semente}:${numero}`

export function criarCarreira(mundo: Mundo, p: Pick<Carreira, 'id' | 'manager' | 'timeId' | 'semente'>): Carreira {
  if (!mundo.times.some((t) => t.id === p.timeId)) throw new Error(`O time "${p.timeId}" não existe.`)
  return {
    versao: CARREIRA.versaoSave, id: p.id, manager: p.manager, timeId: p.timeId, semente: p.semente, mundo, dia: 0,
    temporada: criarTemporada(mundo, 1, sementeDoAno(p.semente, 1), []), vestiario: criarVestiario(mundo), anteriores: [], historico: [],
    mercado: criarMercado(mundo, p.semente, 1), base: null, aposentados: [], proximoId: 1,
  }
}

/** A série do meu time marcada para hoje e ainda sem resultado. */
export const minhaSerieDeHoje = (c: Carreira): MinhaSerie | null =>
  seriesDoDia(c.temporada, c.dia).find(({ serie }) => !serie.resultado && (serie.a === c.timeId || serie.b === c.timeId)) ?? null

/** A próxima série já definida do meu time. Nula se não há nenhuma, ou se o adversário ainda depende de outros jogos. */
export function proximaSerie(c: Carreira): MinhaSerie | null {
  for (let dia = c.dia; dia < diasDoAno(c.mundo); dia++) {
    const minha = minhaSerieDeHoje({ ...c, dia })
    if (minha) return minha
  }
  return null
}

const enderecoDe = ({ competicaoId, faseId, serieId }: EnderecoSerie): EnderecoSerie => ({ competicaoId, faseId, serieId })

/** As fases encerradas neste dia que interessam: as que joguei e as que dão o campeão da minha liga ou de um torneio. */
function encerradasNoDia(c: Carreira, dia: number): EnderecoFase[] {
  const minhaLiga = c.mundo.times.find((t) => t.id === c.timeId)!.ligaId
  return c.mundo.competicoes.flatMap((comp) =>
    c.temporada.competicoes[comp.id]!.fases
      .filter((f) => f.classificacao && Math.max(...f.series.map((s) => s.dia)) === dia)
      .filter((f) => f.times.includes(c.timeId)
        || (f.faseId === comp.fases.at(-1)!.id && (comp.ligaId === undefined || comp.ligaId === minhaLiga)))
      .map((f) => ({ competicaoId: comp.id, faseId: f.faseId })))
}

/**
 * Faz o treino marcado para hoje, joga as séries dos outros times e passa ao dia seguinte. Se a minha está sem resultado, só avisa.
 * `jogar` existe para os testes trocarem o motor.
 */
export function avancarDia(c: Carreira, jogar: (config: ConfigSerie) => ResumoSerie = simularSerie): { carreira: Carreira; parada: Parada | null } {
  const paradaDaMinha = (x: Carreira): Parada | null => {
    const minha = minhaSerieDeHoje(x)
    return minha && { tipo: 'minhaSerie', endereco: enderecoDe(minha) }
  }
  const ultimo = diasDoAno(c.mundo)
  if (c.dia >= ultimo) return { carreira: c, parada: { tipo: 'fimDoAno' } }
  const hoje = paradaDaMinha(c)
  if (hoje) return { carreira: c, parada: hoje }

  c = treinarEmEquipe(c, jogar)
  const feitas: [ConfigSerie, ResumoSerie][] = []
  const temporada = jogarDia(c.mundo, c.temporada, c.dia, (config) => {
    const resumo = jogar(config)
    feitas.push([config, resumo])
    return resumo
  }, salaDe(c))
  // Só depois do dia inteiro: uma série não muda o estado de quem joga outra.
  const { mundo, vestiario } = feitas.reduce((s, [config, resumo]) => aplicarSerie(s, config, resumo, semanaAbsoluta(c)), salaDe(c))
  const jogado = { ...c, mundo, vestiario, temporada, dia: c.dia + 1 }
  const carreira = jogado.dia % DIAS_DA_SEMANA === 0 ? virarSemana(jogado) : jogado
  const fases = encerradasNoDia(carreira, c.dia)
  if (fases.length > 0) return { carreira, parada: { tipo: 'faseEncerrada', fases } }
  return { carreira, parada: carreira.dia >= ultimo ? { tipo: 'fimDoAno' } : paradaDaMinha(carreira) }
}

/** Começa a minha série de hoje, com as regras da fase. No dia de jogo, eu sou sempre a equipe `a`. */
export function criarMinhaSerie(c: Carreira, modos: Pick<Preparo, 'modoDraft' | 'modoPartida' | 'estilo' | 'relogio'>): Dia {
  const minha = minhaSerieDeHoje(c)
  if (!minha) throw new Error('Não há série do seu time hoje.')
  const { semente, mundo, melhorDe, decisivo, escolheNoPrimeiro, patch, escalacoes } = configDaSerie(c.mundo, c.temporada, minha, salaDe(c))
  const { a, b } = minha.serie
  const souA = a === c.timeId
  const quem = souA === (escolheNoPrimeiro === 'a') ? 'a' : 'b'
  return criarDia(c.mundo, { ...modos, semente, meuTime: c.timeId, rival: souA ? b : a }, {
    melhorDe, decisivo, escolheNoPrimeiro: quem, regras: mundo.regras, patch,
    escalacoes: souA ? escalacoes : { a: escalacoes.b, b: escalacoes.a },
  })
}

/** Guarda o resultado da minha série de hoje. O dia só termina ao avançar. */
export function registrarMinhaSerie(c: Carreira, d: Dia): Carreira {
  const minha = minhaSerieDeHoje(c)
  if (!minha || configDaSerie(c.mundo, c.temporada, minha).semente !== d.preparo.semente) throw new Error('Esta não é a série de hoje.')
  if (d.fase !== 'fim') throw new Error('A série ainda não terminou.')
  const { placar } = d.serie
  const resumo: ResumoSerie = { placar, vencedor: placar.a > placar.b ? 'a' : 'b', jogos: d.resumos }
  const { mundo, vestiario } = aplicarSerie(salaDe(c), d.serie.config, resumo, semanaAbsoluta(c), d.serie.moral)
  return { ...c, mundo, vestiario, temporada: registrarSerie(c.mundo, c.temporada, minha, minha.serie.a === c.timeId ? resumo : inverterSerie(resumo)) }
}

export function virarAno(c: Carreira): Carreira {
  if (c.dia < diasDoAno(c.mundo)) throw new Error('O ano ainda não terminou.')
  const { temporada } = c
  const campeoes = Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  const encerrada: Temporada = {
    ...temporada,
    competicoes: Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, { ...x, estatisticas: semEstatisticas() }])),
  }
  const anteriores = [...c.anteriores, encerrada].slice(-2)
  const numero = temporada.numero + 1
  const mundo = { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: j.idade + 1 })) }
  return {
    ...c, mundo, dia: 0, anteriores,
    // Os dias recomeçam, e um treino antigo pareceria desta semana.
    vestiario: { ...c.vestiario, treinos: [], overNoComeco: oversDe(mundo) },
    temporada: criarTemporada(mundo, numero, sementeDoAno(c.semente, numero), anteriores),
    mercado: { ...c.mercado, caixa: recolherSobra(mundo, c.mercado.caixa) },
    historico: [...c.historico, { temporada: temporada.numero, campeoes }],
  }
}
