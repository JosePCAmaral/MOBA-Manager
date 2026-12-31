import type { Classe, Dano, Fase, Funcao, Posicao, Traco } from '../tipos'

export const NOME_POSICAO: Record<Posicao, string> = {
  topo: 'Topo', cacador: 'Caçador', meio: 'Meio', atirador: 'Atirador', suporte: 'Suporte',
}
export const NOME_CLASSE: Record<Classe, string> = {
  tanque: 'Tanque', lutador: 'Lutador', assassino: 'Assassino', mago: 'Mago', atirador: 'Atirador', suporte: 'Suporte',
}
export const NOME_DANO: Record<Dano, string> = { fisico: 'dano físico', magico: 'dano mágico', misto: 'dano misto' }
export const NOME_FASE: Record<Fase, string> = { inicio: 'forte no começo', meio: 'forte no meio do jogo', fim: 'forte no fim' }
export const NOME_FUNCAO: Record<Funcao, string> = {
  iniciacao: 'iniciação', protecao: 'proteção', explosao: 'explosão', danoContinuo: 'dano contínuo', alcance: 'alcance',
  resistencia: 'resistência', pressaoLateral: 'pressão lateral',
}
export const NOME_TRACO: Record<Traco, string> = {
  bolaDeNeve: 'bola de neve', escala: 'escala', cacadorDeMonstros: 'caçador de monstros', presencaGlobal: 'presença global',
  demolidor: 'demolidor', sobrevivente: 'sobrevivente', executor: 'executor', fortaleza: 'fortaleza', invasor: 'invasor', guardiao: 'guardião',
}
/** Cor do cartão de cada classe. Todas passam de 4,5:1 com texto branco. */
export const COR_CLASSE: Record<Classe, string> = {
  tanque: '#4b57a8', lutador: '#a2482c', assassino: '#7a3b9c', mago: '#1b6f86', atirador: '#876012', suporte: '#9a3a63',
}
