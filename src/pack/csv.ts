import Papa from 'papaparse'

export interface Problema {
  nivel: 'erro' | 'aviso'
  arquivo: string
  linha?: number
  coluna?: string
  mensagem: string
}

export interface Linha {
  /** Numeração da planilha: o cabeçalho é a linha 1. */
  linha: number
  valores: Record<string, string>
  /** Há texto depois da última coluna, quase sempre por causa de um número como 0,02 sem aspas. */
  sobra: boolean
}

/** Lê uma planilha com vírgula ou ponto e vírgula. Os nomes das colunas ficam em minúsculas. */
export function lerCsv(texto: string): { colunas: string[]; linhas: Linha[] } {
  const limpo = texto.replace(/^\uFEFF/, '')
  const cabecalho = limpo.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = cabecalho.includes(';') ? ';' : ','
  const { data } = Papa.parse<string[]>(limpo, { delimiter, skipEmptyLines: false })
  const colunas = (data[0] ?? []).map((c) => c.trim().toLowerCase())
  const linhas: Linha[] = []
  data.slice(1).forEach((celulas, i) => {
    if (celulas.every((c) => c.trim() === '')) return
    linhas.push({
      linha: i + 2,
      valores: Object.fromEntries(colunas.map((coluna, k) => [coluna, (celulas[k] ?? '').trim()])),
      sobra: celulas.slice(colunas.length).some((c) => c.trim() !== ''),
    })
  })
  return { colunas, linhas }
}
