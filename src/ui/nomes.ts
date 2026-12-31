import type { Estilo } from '../motor/decisoesIA'
import type { Classe, Dano, Fase, Funcao, Posicao, Traco } from '../tipos'

export const NOME_POSICAO: Record<Posicao, string> = {
  topo: 'Topo', cacador: 'Caçador', meio: 'Meio', atirador: 'Atirador', suporte: 'Suporte',
}
export const NOME_CLASSE: Record<Classe, string> = {
  tanque: 'Tanque', lutador: 'Lutador', assassino: 'Assassino', mago: 'Mago', atirador: 'Atirador', suporte: 'Suporte',
}
export const NOME_DANO: Record<Dano, string> = { fisico: 'físico', magico: 'mágico', misto: 'misto' }
export const NOME_FASE: Record<Fase, string> = { inicio: 'forte no começo', meio: 'forte no meio', fim: 'forte no fim' }
export const NOME_FUNCAO: Record<Funcao, string> = {
  iniciacao: 'iniciação', protecao: 'proteção', explosao: 'explosão', danoContinuo: 'dano contínuo', alcance: 'alcance',
  resistencia: 'resistência', pressaoLateral: 'pressão lateral',
}
export const NOME_TRACO: Record<Traco, string> = {
  bolaDeNeve: 'bola de neve', escala: 'escala', cacadorDeMonstros: 'caçador de monstros', presencaGlobal: 'presença global',
  demolidor: 'demolidor', sobrevivente: 'sobrevivente', executor: 'executor', fortaleza: 'fortaleza', invasor: 'invasor', guardiao: 'guardião',
}
/** Borda do retrato conforme a maestria de quem vai jogar. O nome do nível sempre aparece junto. */
export const COR_NIVEL: Record<string, string> = { Main: '#ffc93c', 'Confortável': '#7fe3f5', Treinado: '#d59a68', Improvisado: '#8499a6' }
export const ESTILOS: [Estilo, string][] = [['agressivo', 'Agressivo'], ['medio', 'Médio'], ['passivo', 'Passivo']]
