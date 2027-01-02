import { FINANCAS } from '../../motor/constantes'
import type { Carreira } from '../../mundo/carreira'
import { noVermelho } from '../../mundo/financas'

/** O que o saldo negativo bloqueia, e quando a direção age. */
export function AvisoDoSaldo({ carreira: c }: { carreira: Carreira }) {
  if (!noVermelho(c)) return null
  const faltam = FINANCAS.vermelho.semanas - c.financas!.semanasNoVermelho
  return (
    <p className="impedimento" role="alert">
      Contratações, eventos e produtos ficam parados até o saldo voltar. Renovar ainda dá.{' '}
      {faltam > 0 ? `Se continuar assim por mais ${faltam === 1 ? '1 domingo' : `${faltam} domingos`}, a direção vende jogadores.` : 'A direção vende um jogador por semana enquanto a janela estiver aberta.'}
    </p>
  )
}
