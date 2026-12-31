import type { Linha, Problema } from './csv'

export const paraSnake = (s: string) => s.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)
export const listar = (itens: readonly string[]) =>
  itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`

/** Lê as células de uma linha e anota cada problema com o lugar exato. */
export class Leitor {
  constructor(
    private arquivo: string,
    private item: Linha,
    private problemas: Problema[],
  ) {}

  get linha() {
    return this.item.linha
  }

  problema(coluna: string, mensagem: string, nivel: Problema['nivel'] = 'erro') {
    this.problemas.push({ nivel, arquivo: this.arquivo, linha: this.item.linha, coluna, mensagem })
  }

  opcional(coluna: string): string {
    return this.item.valores[coluna] ?? ''
  }

  texto(coluna: string): string {
    const v = this.opcional(coluna)
    if (v === '') this.problema(coluna, `Preencha a coluna "${coluna}".`)
    return v
  }

  numero(coluna: string, min: number, max: number): number {
    const v = this.texto(coluna)
    if (v === '') return min
    const n = Number(v.replace(',', '.'))
    if (Number.isFinite(n) && n >= min && n <= max) return n
    this.problema(coluna, `"${v}" não é válido. Use um número de ${min} a ${max}.`)
    return min
  }

  inteiro(coluna: string, min: number, max: number): number {
    const n = this.numero(coluna, min, max)
    if (Number.isInteger(n)) return n
    this.problema(coluna, `"${this.opcional(coluna)}" não é válido. Use um número inteiro.`)
    return min
  }

  simOuNao(coluna: string): boolean {
    const v = this.texto(coluna).toLowerCase()
    if (v !== '' && !['sim', 'nao', 'não'].includes(v)) this.problema(coluna, `"${v}" não é válido. Use sim ou nao.`)
    return v === 'sim'
  }

  /** Aceita o valor na planilha em snake_case (bola_de_neve). */
  lista<T extends string>(coluna: string, nome: string, valores: readonly T[], artigo: 'o' | 'a' = 'a'): T {
    const v = this.texto(coluna)
    const achado = valores.find((x) => paraSnake(x) === v.toLowerCase())
    if (achado === undefined && v !== '') {
      const opcoes = listar(valores.map(paraSnake))
      this.problema(coluna, `${nome} "${v}" não existe. Use ${artigo === 'o' ? 'um destes: ' : ''}${opcoes}.`)
    }
    return achado ?? valores[0]!
  }

  referencia(coluna: string, nome: string, ids: Set<string>, arquivo: string): string {
    const v = this.texto(coluna)
    if (v !== '' && !ids.has(v)) this.problema(coluna, `${nome} "${v}" não está em ${arquivo}.`)
    return v
  }

  cor(coluna: string): string {
    const v = this.texto(coluna)
    if (v !== '' && !/^#[0-9a-f]{6}$/i.test(v)) this.problema(coluna, `"${v}" não é uma cor. Use o formato #1f7ae0.`)
    return v
  }
}
