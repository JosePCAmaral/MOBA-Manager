import { DIA } from '../motor/constantes'
import type { Mundo } from '../tipos'
import { agir, criarDia, type Acao, type Dia, type Preparo } from './dia'

/** Onde o texto fica guardado. No aparelho, é o localStorage. */
export interface Guarda {
  ler(): string | null
  gravar(texto: string): void
  apagar(): void
}

interface Save { versao: number; preparo: Preparo; acoes: Acao[] }

/** Devolve false se o aparelho recusar. O jogo continua, só não poderá ser retomado. */
export function salvar(g: Guarda, d: Dia): boolean {
  try {
    if (d.fase === 'fim') g.apagar()
    else g.gravar(JSON.stringify({ versao: DIA.versaoSave, preparo: d.preparo, acoes: d.acoes } satisfies Save))
    return true
  } catch {
    return false
  }
}

/** Refaz a série repetindo as ações guardadas. */
export function retomar(g: Guarda, mundo: Mundo): { dia: Dia | null; aviso: string | null } {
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
    const dia = save.acoes.reduce(agir, criarDia(mundo, save.preparo))
    if (dia.fase !== 'fim') return { dia, aviso: null }
    apagar(g)
    return { dia: null, aviso: null }
  } catch {
    apagar(g)
    return { dia: null, aviso: 'A série salva não pôde ser retomada.' }
  }
}

function apagar(g: Guarda) {
  try {
    g.apagar()
  } catch {
    // Sem acesso ao armazenamento, não há o que limpar.
  }
}
