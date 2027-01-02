import { agir, type Acao, type Dia, type Preparo } from '../dia/dia'
import { CARREIRA, DIA } from '../motor/constantes'
import { criarMinhaSerie, minhaSerieDeHoje, proximaSerie, type Carreira } from '../mundo/carreira'
import { completarCarreira, type CarreiraLida } from '../mundo/completar'
import { calcularRanking, pontosDoAno } from '../mundo/ranking'
import { configDaSerie, diasDoAno, semanaAbsoluta, seriesDoDia } from '../mundo/temporada'
import { escalarNaCarreira, salaDe } from '../mundo/vestiario'
import type { Jogador, Mundo, Regras } from '../tipos'

/** A minha série em andamento. O mundo e as regras vêm da carreira. */
export interface SaveSerie { versao: number; preparo: Preparo; acoes: Acao[] }

type Antiga2 = Pick<Carreira, 'temporada' | 'dia'> & { mundo: Omit<Mundo, 'patchSemanas'> & Partial<Pick<Mundo, 'patchSemanas'>> }

type Antiga3 = Omit<Carreira, 'mercado' | 'base' | 'financas' | 'aposentados' | 'proximoId' | 'mundo'> & {
  mundo: Omit<Mundo, 'jogadores' | 'regras' | 'nicks' | 'competicoesDaBase' | 'patrocinadores'> & Partial<Pick<Mundo, 'nicks' | 'competicoesDaBase'>> & {
    jogadores: (Omit<Jogador, 'regiaoId'> & { regiaoId?: string })[]
    regras: Omit<Regras, 'estrangeiros'> & { estrangeiros?: number }
  }
}

interface Antiga5 { vestiario: { planoTreinos: { quantidade: 'tecnico' | 0 | 1 | 2; rivalId: string | null }; treinos: object[] } }

export type Migracoes = Record<number, (antiga: never) => unknown>
/** Versão -> como passar dela para a seguinte. Ao mudar o formato da carreira, some 1 em CARREIRA.versaoSave e escreva a passagem aqui.
 * `mercado`, `base` e `financas` podem chegar nulos: `completarCarreira` só os cria depois da última passagem. */
export const MIGRACOES: Migracoes = {
  // A staff entrou nas planilhas. A carreira antiga segue sem ela, com a qualidade mediana de antes.
  1: (c: { mundo: object }) => ({ ...c, versao: 2, mundo: { ...c.mundo, staff: [] } }),
  // Forma, moral, energia e escalação entraram na carreira, todas neutras. Escrito por extenso: `criarVestiario` pode mudar depois.
  // As maestrias contam como usadas nesta semana. Sem isso, quase todas cairiam no primeiro domingo.
  2: (c: Antiga2) => ({
    ...c, versao: 3, mundo: { ...c.mundo, patchSemanas: c.mundo.patchSemanas ?? 4 },
    vestiario: {
      jogadores: Object.fromEntries(c.mundo.jogadores.map(({ id, maestrias }) => [id, {
        forma: 0, moral: 0, energia: 0, ultimas: [], progresso: {}, usos: Object.fromEntries(Object.keys(maestrias).map((x) => [x, semanaAbsoluta({ ...c, mundo: c.mundo as Mundo })])), semanasParado: 0, jogosNaSemana: 0, foco: { tipo: 'tecnico' }, intensidade: 'normal',
      }])),
      times: Object.fromEntries(c.mundo.times.map(({ id }) => [id, { entrosamento: 60, ultimaEscalacao: [] }])),
      titulares: {}, planoTreinos: { quantidade: 'tecnico', rivalId: null }, treinos: [],
      patch: { numero: 0, semana: 0, efeitos: {}, proximo: null }, trocasStaff: [], relatorio: [],
    },
  }),
  // Dinheiro, contratos, base e aposentados. As carreiras começadas logo antes já têm as colunas novas das planilhas.
  3: (c: Antiga3) => {
    const regiaoDaLiga = new Map(c.mundo.ligas.map((l) => [l.id, l.regiaoId]))
    const regiaoDoTime = new Map(c.mundo.times.map((t) => [t.id, regiaoDaLiga.get(t.ligaId)]))
    return {
      ...c, versao: 4, mercado: null, base: null, aposentados: [], proximoId: 1,
      mundo: {
        ...c.mundo, nicks: c.mundo.nicks ?? [], competicoesDaBase: c.mundo.competicoesDaBase ?? [],
        regras: { ...c.mundo.regras, estrangeiros: c.mundo.regras.estrangeiros ?? 2 },
        jogadores: c.mundo.jogadores.map((j) => ({ ...j, regiaoId: j.regiaoId ?? regiaoDoTime.get(j.timeId) ?? '' })),
      },
    }
  },
  // O extrato, a torcida e o que a org vende. Carreiras antigas usam marcas genéricas.
  4: (c: { mundo: object }) => ({ ...c, versao: 5, financas: null, mundo: { ...c.mundo, patrocinadores: [] } }),
  // Dois períodos de treino por dia. Quem não queria treinar contra outros times continua só com o individual.
  5: (c: Antiga5) => ({
    ...c, versao: 6, vestiario: {
      ...c.vestiario, sessoesFeitas: {},
      planoTreinos: { dias: c.vestiario.planoTreinos.quantidade === 0 ? Array.from({ length: 7 }, () => ['individual', 'individual']) : null, rivalId: c.vestiario.planoTreinos.rivalId },
      treinos: c.vestiario.treinos.map((t) => ({ ...t, periodo: 1 })),
    },
  }),
}

export class VersaoNova extends Error {}

/** Devolve a carreira na versão atual, ou lança erro se ela não puder ser usada. */
export function lerCarreira(dados: unknown, migracoes: Migracoes): Carreira {
  let c = dados as { versao: number }
  if (typeof c !== 'object' || c === null || !Number.isInteger(c.versao)) throw new Error('Não é uma carreira.')
  if (c.versao > CARREIRA.versaoSave) throw new VersaoNova()
  while (c.versao < CARREIRA.versaoSave) {
    const { versao } = c
    const passar = migracoes[versao]
    if (!passar) throw new Error(`Falta a passagem da versão ${versao}.`)
    c = passar(c as never) as { versao: number }
    if (c.versao !== versao + 1) throw new Error(`A passagem da versão ${versao} não chegou à seguinte.`)
  }
  return conferir(completarCarreira(c as CarreiraLida))
}

/** Usa os dados como o jogo usaria: o que estiver faltando aparece aqui, e não no meio da carreira. */
function conferir(c: Carreira): Carreira {
  const textos = [c.id, c.manager, c.timeId, c.semente, c.temporada.semente]
  if (textos.some((x) => typeof x !== 'string')) throw new Error('Faltam dados da carreira.')
  if (!Number.isInteger(c.temporada.numero) || !Number.isInteger(c.dia) || c.dia < 0 || c.dia > diasDoAno(c.mundo)) throw new Error('Data inválida.')
  const time = c.mundo.times.find((t) => t.id === c.timeId)
  if (!time || !Array.isArray(c.historico) || !Array.isArray(c.anteriores)) throw new Error('Faltam dados da carreira.')
  if (c.mundo.competicoes.some((x) => !c.temporada.competicoes[x.id]?.estatisticas)) throw new Error('Falta uma competição.')
  if (c.mundo.times.some((t) => !Number.isFinite(c.mercado.caixa[t.id]))) throw new Error('Falta o dinheiro de um time.')
  if (c.mundo.jogadores.some((j) => j.timeId !== '' && !Number.isFinite(c.mercado.contratos[j.id]?.salario))) throw new Error('Falta o contrato de um jogador.')
  if (!Number.isFinite(c.financas?.crescimento) || !Number.isFinite(c.financas?.saldoInicial)) throw new Error('Faltam as finanças.')
  if (!Array.isArray(c.aposentados) || !Number.isInteger(c.proximoId)) throw new Error('Faltam dados da carreira.')
  for (const t of c.mundo.times) escalarNaCarreira(c, t.id)
  calcularRanking(c.mundo, c.temporada)
  pontosDoAno(c.mundo, c.temporada, time.ligaId)
  for (const dia of [c.dia, proximaSerie(c)?.serie.dia ?? c.dia]) {
    for (const s of seriesDoDia(c.temporada, dia)) configDaSerie(c.mundo, c.temporada, s, salaDe(c))
  }
  return c
}

export const salvarSerie = (d: Dia): SaveSerie => ({ versao: DIA.versaoSave, preparo: d.preparo, acoes: d.acoes })

/** Se a série guardada é a que o meu time tem hoje. */
export function serieDeHoje(c: Carreira, s: SaveSerie | null | undefined): boolean {
  const minha = minhaSerieDeHoje(c)
  return minha !== null && configDaSerie(c.mundo, c.temporada, minha).semente === s?.preparo?.semente
}

/** Refaz a série repetindo as ações. Nula se ela não vale mais. */
export function refazerSerie(c: Carreira, s: SaveSerie | null): Dia | null {
  try {
    if (s?.versao !== DIA.versaoSave || !serieDeHoje(c, s)) return null
    const { modoDraft, modoPartida, estilo, relogio } = s.preparo
    return s.acoes.reduce(agir, criarMinhaSerie(c, { modoDraft, modoPartida, estilo, relogio }))
  } catch {
    return null
  }
}
