import { FINANCAS } from '../../motor/constantes'
import type { Carreira } from '../../mundo/carreira'
import { noVermelho } from '../../mundo/financas'
import { proximaJanela } from '../../mundo/staff'

/** O que o saldo negativo bloqueia, e quando a direção age. */
export function AvisoDoSaldo({ carreira: c }: { carreira: Carreira }) {
  if (!noVermelho(c)) return null
  const faltam = FINANCAS.vermelho.semanas - c.financas!.semanasNoVermelho
  const janela = proximaJanela(c)
  const quando = !janela ? 'mas o calendário desta carreira não tem janela.'
    : janela.aberta ? `só com a janela aberta. A janela está aberta até a semana ${janela.semana}.`
    : `só com a janela aberta. A próxima abre na semana ${janela.semana}${janela.anoQueVem ? ' da próxima temporada' : ''}.`
  return (
    <p className="impedimento" role="alert">
      Contratações, eventos e produtos ficam parados até o saldo voltar. Renovar ainda dá.{' '}
      {faltam > 0 ? `Se continuar assim por mais ${faltam === 1 ? '1 domingo' : `${faltam} domingos`}, a direção passa a vender um jogador por semana, ${quando}` : `A direção tenta vender um jogador por semana, ${quando}`}
    </p>
  )
}
