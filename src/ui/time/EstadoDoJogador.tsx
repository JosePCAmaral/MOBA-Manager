import { ESTADO } from '../../motor/constantes'
import type { EstadoJogador } from '../../mundo/vestiario'
import { energiaEmTexto } from '../nomes'

const nivel = (v: number, maximo: number): 'alta' | 'normal' | 'baixa' => (v > maximo / 3 ? 'alta' : v < -maximo / 3 ? 'baixa' : 'normal')
const SETAS = { alta: 'M12 4 21 15H15v5H9v-5H3Z', normal: 'M4 8h16v3H4ZM4 14h16v3H4Z', baixa: 'M12 20 3 9h6V4h6v5h6Z' }
const BOCAS = { alta: 'M7 13q5 6 10 0', normal: 'M7.500 15h9', baixa: 'M7 17q5-6 10 0' }

/** Forma, moral e energia, sempre com desenho e palavra. */
export function EstadoDoJogador({ estado: { forma, moral, energia } }: { estado: EstadoJogador }) {
  const [f, m] = [nivel(forma, ESTADO.formaMaxima), nivel(moral, ESTADO.moralMaxima)]
  const cheia = 1 - energia / ESTADO.energiaMinima
  return (
    <span className="condicao">
      <span className={f}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SETAS[f]} fill="currentColor" /></svg>Forma {f}</span>
      <span className={m}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d={BOCAS[m]} fill="none" stroke="#07131c" strokeWidth="2.200" strokeLinecap="round" /><circle cx="8.500" cy="9" r="1.600" fill="#07131c" /><circle cx="15.500" cy="9" r="1.600" fill="#07131c" /></svg>Moral {m}</span>
      <span className={cheia < 0.4 ? 'baixa' : cheia < 0.7 ? 'normal' : 'alta'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1 4 14h6l-1 9L20 9h-7Z" fill="currentColor" /></svg>Energia {energiaEmTexto(energia)}</span>
    </span>
  )
}
