import { ESTADO } from '../motor/constantes'
import type { Estilo } from '../motor/decisoesIA'
import { DIAS_DA_SEMANA } from '../mundo/agenda'
import type { Carreira } from '../mundo/carreira'
import type { TipoEvento } from '../mundo/eventos'
import type { Categoria } from '../mundo/financas'
import type { Lote, TipoProduto } from '../mundo/produtos'
import { semanasDoAno } from '../mundo/temporada'
import type { Atributo, Classe, Dano, Fase, Funcao, FuncaoStaff, Posicao, Traco } from '../tipos'

export const NOME_POSICAO: Record<Posicao, string> = {
  topo: 'Topo', cacador: 'Caçador', meio: 'Meio', atirador: 'Atirador', suporte: 'Suporte',
}
export const NOME_ATRIBUTO: Record<Atributo, string> = {
  rota: 'Rota', farm: 'Farm', mecanica: 'Mecânica', teamfight: 'Teamfight', macro: 'Macro', comunicacao: 'Comunicação',
  consistencia: 'Consistência', pressao: 'Pressão',
}
export const NOME_EVENTO: Record<TipoEvento, string> = { encontro: 'Encontro com fãs', torneio: 'Torneio amador', transmissao: 'Transmissão especial' }
export const NOME_PRODUTO: Record<TipoProduto, string> = { camisa: 'Camisa', mousepad: 'Mousepad', colecao: 'Coleção de um jogador' }
export const nomeDoLote = (l: Pick<Lote, 'produto' | 'jogador'>) => (l.jogador ? `Coleção de ${l.jogador.nick}` : NOME_PRODUTO[l.produto])
export const NOME_CATEGORIA: Record<Categoria, string> = {
  cota: 'Cota da liga', patrocinios: 'Patrocínios', premios: 'Prêmios', eventos: 'Eventos', produtos: 'Produtos', vendas: 'Jogadores vendidos',
  salarios: 'Salários', staff: 'Staff', base: 'Base', contratacoes: 'Contratações', dispensas: 'Dispensas', organizacao: 'Recolhido pela organização',
}
export const NOME_STAFF: Record<FuncaoStaff, string> = { tecnico: 'Técnico', analista: 'Analista', olheiro: 'Olheiro' }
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

/** O motor guarda o cansaço: 0 é descansado. */
export const energiaEmTexto = (energia: number) => `${Math.round((1 - energia / ESTADO.energiaMinima) * 100)}%`

export const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
export const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
/** O calendário do jogo não tem datas reais. */
export const nomeDoDia = (dia: number) => `Semana ${Math.floor(dia / DIAS_DA_SEMANA) + 1}, ${DIAS[dia % DIAS_DA_SEMANA]}`
/** Uma semana contada desde o começo da carreira, como o jogador a vê. `curta` cabe em um aviso. */
export function semanaPorExtenso(c: Carreira, absoluta: number, curta = false): string {
  const ano = semanasDoAno(c.mundo)
  const semana = ((absoluta - 1) % ano) + 1
  const temporada = Math.floor((absoluta - 1) / ano) + 1
  if (curta) return `Na semana ${semana}`
  return `semana ${semana}${temporada > c.temporada.numero ? ' da próxima temporada' : temporada < c.temporada.numero ? ` da temporada ${temporada}` : ''}`
}
export function dinheiro(valor: number): string {
  if (valor < 0) return `-${dinheiro(-valor)}`
  const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return valor >= 1e6 ? `R$ ${n(valor / 1e6)} mi` : valor >= 1e3 ? `R$ ${n(valor / 1e3)} mil` : `R$ ${n(valor)}`
}
/** Com o sinal também nos positivos. */
export const dinheiroComSinal = (valor: number) => (valor > 0 ? `+${dinheiro(valor)}` : dinheiro(valor))
export const faixaDeDinheiro = ({ de, ate }: { de: number; ate: number }) => (dinheiro(de) === dinheiro(ate) ? dinheiro(de) : `${dinheiro(de)} a ${dinheiro(ate)}`)
/** Uma quantidade grande, sem moeda: 213,9 mil. */
export const quantidade = (n: number) => dinheiro(n).replace('R$ ', '')
export const faixaEmTexto = ({ de, ate }: { de: number; ate: number }) => (de === ate ? `${de}` : `${de} a ${ate}`)
export const kdaEmTexto = (n: { abates: number; mortes: number; assistencias: number }) => ((n.abates + n.assistencias) / Math.max(1, n.mortes)).toFixed(1).replace('.', ',')
export const vitoriasEmTexto = (n: { jogos: number; vitorias: number }) => (n.jogos > 0 ? `${Math.round((n.vitorias / n.jogos) * 100)}%` : '–')
/** Só letras, números e hífens, para servir em qualquer aparelho. */
export const nomeDoArquivo = (manager: string, temporada: number) =>
  `carreira-${manager.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/ +/g, '-').toLowerCase() || 'manager'}-temporada-${temporada}.json`

/** O máximo de letras no nome do manager. */
export const TAMANHO_DO_NOME = 18
