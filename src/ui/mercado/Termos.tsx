import { useState } from 'react'
import { MERCADO } from '../../motor/constantes'
import type { Carreira } from '../../mundo/carreira'
import { gastoAnual } from '../../mundo/contratos'
import { orcamentoDe } from '../../mundo/financas'
import { motivoDosTermos, pedidoDoJogador, type NivelDaMulta, type Termos as TermosDoContrato } from '../../mundo/negociar'
import { Grupo } from '../comum/Grupo'
import { dinheiro } from '../nomes'
import { passoDe, Valor } from './Valor'

export const folhaEmTexto = (c: Carreira, aMais = 0) => `${Math.round((100 * (gastoAnual(c, c.timeId) + aMais)) / orcamentoDe(c, c.timeId))}%`
export const restam = (n: number, oQue: 'oferta' | 'tentativa') => (n === 1 ? `Resta 1 ${oQue}.` : `Restam ${n} ${oQue}s.`)

/** O contrato com o jogador: o que ele pede muda com os termos, e o resumo mostra como ficam o caixa e a folha. */
export function Termos({ carreira: c, jogadorId, paga, fim, assinar }: {
  carreira: Carreira; jogadorId: string; /** Ao clube, agora. */ paga: number; fim: (anos: number) => number; assinar: (t: TermosDoContrato) => void
}) {
  const [anos, setAnos] = useState<1 | 2 | 3>(2)
  const [multa, setMulta] = useState<NivelDaMulta>('normal')
  const [titularidade, setTitularidade] = useState(false)
  /** Nulo: o que ele pede. */
  const [oferta, setOferta] = useState<number | null>(null)
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)!
  const pedido = pedidoDoJogador(c, jogadorId, { anos, multa, titularidade })
  const salario = oferta ?? pedido
  const deHoje = j.timeId === c.timeId ? c.mercado.contratos[jogadorId]?.salario ?? 0 : 0
  const motivo = motivoDosTermos(c, jogadorId, salario)
  const tentativas = MERCADO.jogador.tentativas - (c.mercado.conversas[jogadorId]?.rodadas ?? 0)
  // Com outros termos, o pedido é outro.
  const trocar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setOferta(null) }
  return (
    <div className="termos">
      <p>{j.nick} pede <b>{dinheiro(pedido)}</b> por ano com estes termos. {restam(tentativas, 'tentativa')}</p>
      <div className="escolhas">
        <Grupo nome="Duração" valor={anos} opcoes={[[1, '1 ano'], [2, '2 anos'], [3, '3 anos']]} mudar={trocar(setAnos)} />
        <Grupo nome="Multa" valor={multa} opcoes={[['baixa', 'Baixa'], ['normal', 'Normal'], ['alta', 'Alta']]} mudar={trocar(setMulta)} />
        <Grupo nome="Promete a vaga de titular?" valor={titularidade ? 'sim' : 'nao'} opcoes={[['nao', 'Não'], ['sim', 'Sim']]} mudar={trocar((v: string) => setTitularidade(v === 'sim'))} />
      </div>
      <Valor titulo="Salário por ano" nome="o salário" valor={salario} passo={passoDe(pedido)} mudar={setOferta} />
      <dl className="resumo-do-negocio">
        <div><dt>Contrato</dt><dd>Até a temporada {fim(anos)}</dd></div>
        <div><dt>Caixa depois</dt><dd>{dinheiro(Math.max(0, c.mercado.caixa[c.timeId]! - paga))}</dd></div>
        <div><dt>Folha depois</dt><dd>{folhaEmTexto(c, salario - deHoje)} do orçamento</dd></div>
      </dl>
      {motivo ? <p className="impedimento">{motivo}</p> : <button className="escalar" onClick={() => { assinar({ salario, anos, multa, titularidade }); setOferta(salario) }}>Assinar</button>}
    </div>
  )
}
