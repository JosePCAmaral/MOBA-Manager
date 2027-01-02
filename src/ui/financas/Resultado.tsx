import { dinheiro } from '../nomes'

const emTexto = (n: number) => (n < 0 ? `prejuízo de ${dinheiro(-n)}` : n > 0 ? `lucro de ${dinheiro(n)}` : 'sem lucro')

/** Do pior ao melhor caso. */
export function Resultado({ de, ate }: { de: number; ate: number }) {
  return <dl className={de < 0 ? 'risco' : ''}><div><dt>Resultado</dt><dd>{emTexto(de) === emTexto(ate) ? emTexto(de) : `De ${emTexto(de)} a ${emTexto(ate)}`}</dd></div></dl>
}
