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
  timeId: string
  posicao: Posicao
  idade: number
  potencial: number
  atributos: Record<Atributo, number>
  /** campeaoId -> 0 a 100 */
  maestrias: Record<string, number>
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
}

export interface Mundo {
  regioes: Regiao[]
  ligas: Liga[]
  times: Time[]
  jogadores: Jogador[]
  campeoes: Campeao[]
  sinergias: Sinergia[]
  /** Valem para toda liga que não tenha a sua. */
  regras: Regras
  /** ligaId -> só as regras que essa liga muda */
  regrasDasLigas: Record<string, Partial<Regras>>
}

/** Frações: forma e moral de -0,03 a 0,03; energia de -0,06 a 0. */
export interface EstadoSemanal {
  forma: number
  moral: number
  energia: number
}

export interface Escalacao {
  timeId: string
  jogadores: Record<Posicao, Jogador>
  /** jogadorId -> estado; quem não aparece está neutro */
  estados: Record<string, EstadoSemanal>
  tecnico: number
  analista: number
}
