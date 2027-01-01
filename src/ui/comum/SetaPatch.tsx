import { PATCH } from '../../motor/constantes'

const TAMANHO = ['um pouco', 'bem', 'muito']
/** De 1 a 3. Um patch muda menos do que os campeões acumulam, e por isso cada um tem a sua escala. */
const tamanho = (valor: number, maximo: number) => Math.min(3, Math.max(1, Math.ceil((Math.round(Math.abs(valor) * 100) * 3) / maximo)))

/** Quanto um campeão mudou, em uma a três setas. `mudanca`: de um patch só, e não o acumulado. */
export function SetaPatch({ valor, mudanca = false }: { valor: number; mudanca?: boolean }) {
  const n = tamanho(valor, mudanca ? PATCH.mudanca.maxima : PATCH.limite)
  return (
    <span className={`seta-patch ${valor > 0 ? 'sobe' : 'desce'}`}>
      <svg viewBox="0 0 24 30" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" transform={valor > 0 ? undefined : 'matrix(1 0 0 -1 0 30)'}>
        {Array.from({ length: n }, (_, i) => <path key={i} d={`M4 ${15 + n * 4 - i * 8.500}l8-8 8 8`} />)}
      </g></svg>
      <span className="oculto">, {TAMANHO[n - 1]} mais {valor > 0 ? 'forte' : 'fraco'} no patch</span>
    </span>
  )
}
