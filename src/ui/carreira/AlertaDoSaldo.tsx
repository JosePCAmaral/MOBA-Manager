import type { Carreira } from '../../mundo/carreira'
import { Folha } from '../comum/Folha'
import { AvisoDoSaldo } from '../financas/AvisoDoSaldo'
import '../financas/financas.css'
import { dinheiro } from '../nomes'
import type { Alerta } from './useCarreira'

/** O dia parou porque o caixa ficou abaixo de zero, ou porque a direção vendeu alguém. */
export function AlertaDoSaldo({ carreira: c, alerta, fechar, ver }: { carreira: Carreira; alerta: Alerta; fechar: () => void; ver: () => void }) {
  const venda = alerta.tipo === 'vendaDaDirecao' ? c.mercado.movimentos.findLast((m) => m.pelaDirecao && m.jogadorId === alerta.jogadorId) : undefined
  return (
    <Folha titulo={venda ? 'A direção vendeu um jogador' : 'Saldo negativo'} botao="Fechar" fechar={fechar}>
      <div className="alerta-do-saldo">
        {venda && <p><strong>{venda.nick}</strong> foi para {c.mundo.times.find((t) => t.id === venda.para)?.nome} por {dinheiro(venda.valor)}.</p>}
        <p>O caixa está em <b>{dinheiro(c.mercado.caixa[c.timeId]!)}</b>.</p>
        <AvisoDoSaldo carreira={c} />
        <button className="escalar" onClick={ver}>Ver finanças</button>
      </div>
    </Folha>
  )
}
