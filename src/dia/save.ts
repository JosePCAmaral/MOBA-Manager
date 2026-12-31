import { DIA } from '../motor/constantes'
import type { Mundo } from '../tipos'
import { agir, criarDia, type Acao, type Dia, type Preparo } from './dia'

/** Onde o texto fica guardado. No aparelho, é o localStorage. */
export interface Guarda {
  ler(): string | null
  gravar(texto: string): void
  apagar(): void
}

/** O mundo vai junto: a série termina com os dados em que começou, mesmo que o pack mude. */
interface Save { versao: number; preparo: Preparo; acoes: Acao[]; mundo: Mundo }

/** Devolve false se o aparelho recusar. O jogo continua, só não poderá ser retomado. */
export function salvar(g: Guarda, d: Dia): boolean {
  try {
    g.gravar(JSON.stringify({ versao: DIA.versaoSave, preparo: d.preparo, acoes: d.acoes, mundo: d.serie.config.mundo } satisfies Save))
    return true
  } catch {
    return false
  }
}

/** Refaz a série repetindo as ações guardadas. */
export function retomar(g: Guarda): { dia: Dia | null; aviso: string | null } {
  let texto: string | null
  try {
    texto = g.ler()
  } catch {
    return { dia: null, aviso: null }
  }
  if (texto === null) return { dia: null, aviso: null }
  try {
    const save = JSON.parse(texto) as Save
    if (save.versao !== DIA.versaoSave) throw new Error('versão diferente')
    const dia = save.acoes.reduce(agir, // As séries guardadas antes de existir staff não a têm.
    criarDia({ ...save.mundo, staff: save.mundo.staff ?? [] }, save.preparo))
    return { dia, aviso: null }
  } catch {
    esquecer(g)
    return { dia: null, aviso: 'A série salva não pôde ser retomada.' }
  }
}

/** Apaga a série guardada. A série terminada só é esquecida depois que o resultado foi visto. */
export function esquecer(g: Guarda) {
  try {
    g.apagar()
  } catch {
    // Sem acesso ao armazenamento, não há o que limpar.
  }
}
