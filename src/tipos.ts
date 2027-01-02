export const POSICOES = ['topo', 'cacador', 'meio', 'atirador', 'suporte'] as const
export type Posicao = (typeof POSICOES)[number]

export const ATRIBUTOS = [
  'rota',
  'farm',
  'mecanica',
  'teamfight',
  'macro',
  'comunicacao',
  'consistencia',
  'pressao',
] as const
export type Atributo = (typeof ATRIBUTOS)[number]

export const FUNCOES = [
  'iniciacao',
  'protecao',
  'explosao',
  'danoContinuo',
  'alcance',
  'resistencia',
  'pressaoLateral',
] as const
export type Funcao = (typeof FUNCOES)[number]

export const CLASSES = ['tanque', 'lutador', 'assassino', 'mago', 'atirador', 'suporte'] as const
export type Classe = (typeof CLASSES)[number]

export const DANOS = ['fisico', 'magico', 'misto'] as const
export type Dano = (typeof DANOS)[number]

export const TRACOS = [
  'bolaDeNeve',
  'escala',
  'cacadorDeMonstros',
  'presencaGlobal',
  'demolidor',
  'sobrevivente',
  'executor',
  'fortaleza',
  'invasor',
  'guardiao',
] as const
export type Traco = (typeof TRACOS)[number]

export type Lado = 'azul' | 'vermelho'
export type Fase = 'inicio' | 'meio' | 'fim'

export interface Jogador {
  id: string
  nick: string
  /** Vazio: livre para contratar. */
  timeId: string
  /** De onde ele é. Fora dela, conta como estrangeiro. */
  regiaoId: string
  posicao: Posicao
  idade: number
  potencial: number
  atributos: Record<Atributo, number>
  /** campeaoId -> 0 a 100 */
  maestrias: Record<string, number>
}

export const FUNCOES_STAFF = ['tecnico', 'analista', 'olheiro'] as const
export type FuncaoStaff = (typeof FUNCOES_STAFF)[number]

export interface MembroStaff {
  id: string
  nome: string
  /** Vazio: livre para contratar. */
  timeId: string
  funcao: FuncaoStaff
  /** 1 a 99 */
  qualidade: number
}

export interface Campeao {
  id: string
  nome: string
  posicao: Posicao
  posicao2?: Posicao
  classe: Classe
  dano: Dano
  /** 1 a 10 em cada fase */
  forca: Record<Fase, number>
  /** 0 a 10 */
  funcoes: Record<Funcao, number>
  dificuldade: 1 | 2 | 3
  traco: Traco
}

export interface Regiao {
  id: string
  nome: string
}

export interface Liga {
  id: string
  nome: string
  regiaoId: string
  tier: number
}

export interface Time {
  id: string
  nome: string
  sigla: string
  ligaId: string
  cor1: string
  cor2: string
  orcamento: number
  /** Quantos fãs tem no começo. Sem isto, sai do orçamento. */
  fas?: number
}

export interface Sinergia {
  campeaoA: string
  campeaoB: string
  /** 0 a 0,02 */
  bonus: number
}

export interface PassoDraft {
  tipo: 'ban' | 'pick'
  /** 1 é o time que escolhe primeiro */
  vez: 1 | 2
}

export interface Regras {
  /** Jogos da série na fase regular: MD1, MD3 ou MD5. */
  melhorDe: 1 | 3 | 5
  fearless: boolean
  draft: PassoDraft[]
  /** Quantos jogadores de outras regiões cabem no elenco. */
  estrangeiros: number
}

export const TIPOS_FASE = ['todosContraTodos', 'suico', 'eliminacao', 'eliminacaoDupla'] as const
export type TipoFase = (typeof TIPOS_FASE)[number]

export const ORIGENS = ['liga', 'classificacao', 'pontos', 'torneio'] as const
/** De onde vem quem entra em uma fase. Os campos usados dependem de `origem`. */
export interface Vaga {
  origem: (typeof ORIGENS)[number]
  ligaId?: string
  /** Em vez de `ligaId`: a liga do time que ficou nesta posição de outra competição. */
  ligaDe?: { competicaoId: string; posicao: number }
  /** Ligas que `ligaDe` pula, passando ao colocado seguinte. */
  exceto: string[]
  etapa?: number
  posicao?: number
}

export interface FaseCompeticao {
  id: string
  nome: string
  tipo: TipoFase
  grupos: number
  /** Quantos times jogam a fase. */
  times: number
  /** Id da fase anterior de onde vêm os classificados, depois das vagas diretas. */
  recebe?: string
  /** Recebe o último classificado de cada uma das N ligas mais fracas da competição. */
  pioresLigas?: number
  /** Quantos passam, somando os grupos. */
  avancam: number
  /** Sem valor, vale a regra da liga, ou a geral em torneios. */
  melhorDe?: 1 | 3 | 5
  /** No suíço, para séries que podem classificar ou eliminar. */
  melhorDeDecisivo?: 1 | 3 | 5
  fearless?: boolean
  /** A partir de 1. */
  semana: number
  semanas: number
  /** Dias da semana com jogos: 0 é segunda-feira. */
  dias: number[]
  vagas: Vaga[]
}

export interface Competicao {
  id: string
  nome: string
  /** Só em etapas de liga. Sem liga, é torneio internacional. */
  ligaId?: string
  etapa?: number
  /** Pontos no ano por colocação. */
  pontos: number[]
  /** As regiões que recebem o torneio, uma por ano, em rodízio. */
  sedes?: string[]
  /** Em dinheiro, por colocação. Sem isto, sai dos orçamentos. */
  premios?: number[]
  fases: FaseCompeticao[]
}

export const CATEGORIAS_BASE = ['academy', 'trainee'] as const
export type CategoriaBase = (typeof CATEGORIAS_BASE)[number]
/** Etapa de liga jogada pelas equipes da base. */
export type CompeticaoDaBase = Competicao & { categoria: CategoriaBase }

/** Um trecho do ano, em semanas, incluindo as duas pontas. */
export interface Periodo {
  inicio: number
  fim: number
  nome: string
  /** Se há transferências. */
  janela: boolean
}

/** Uma marca que oferece patrocínio. Sem região, aparece em todas. */
export interface Patrocinador { id: string; nome: string; regiaoId?: string }

export interface Mundo {
  regioes: Regiao[]
  ligas: Liga[]
  times: Time[]
  jogadores: Jogador[]
  /** Até um por função em cada time, e os livres. Vazia em packs sem staff.csv. */
  staff: MembroStaff[]
  campeoes: Campeao[]
  sinergias: Sinergia[]
  /** Valem para toda liga que não tenha a sua. */
  regras: Regras
  /** ligaId -> só as regras que essa liga muda */
  regrasDasLigas: Record<string, Partial<Regras>>
  /** De quantas em quantas semanas sai um patch. 0 desliga. */
  patchSemanas: number
  /** Na ordem da planilha. */
  competicoes: Competicao[]
  competicoesDaBase: CompeticaoDaBase[]
  /** Nomes para os jogadores que surgem durante a carreira. */
  nicks: string[]
  /** Vazia em packs sem patrocinadores.csv. */
  patrocinadores: Patrocinador[]
  /** Os períodos do ano, em ordem. O último termina o ano. */
  calendario: Periodo[]
}

/** Frações: forma e moral de -0,03 a 0,03; energia de -0,06 a 0. */
export interface EstadoSemanal {
  forma: number
  moral: number
  energia: number
  /** De -0,015 a 0,01. Igual para o time todo. */
  entrosamento?: number
}

export interface Escalacao {
  timeId: string
  jogadores: Record<Posicao, Jogador>
  /** O resto do elenco. */
  reservas: Jogador[]
  /** jogadorId -> estado; quem não aparece está neutro */
  estados: Record<string, EstadoSemanal>
  tecnico: number
  analista: number
}
