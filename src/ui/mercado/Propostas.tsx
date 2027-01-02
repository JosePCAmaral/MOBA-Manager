import { useState } from 'react'
import { calcularOver } from '../../motor/jogador'
import type { PropostaRecebida } from '../../mundo/contratos'
import { responderProposta } from '../../mundo/mercadoDaIA'
import { Escudo } from '../comum/Escudo'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, NOME_POSICAO } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { SERIE_ABERTA } from './Negociacao'
import { passoDe, Valor } from './Valor'

const LEMBRADAS = 20

/** O que os outros times querem dos meus, e quem mudou de time no mundo. */
export function Propostas(p: PropsDoTime & { renovar: (jogadorId: string) => void }) {
  const { carreira: c } = p
  const [aviso, setAviso] = useState('')
  const time = (id: string) => c.mundo.times.find((t) => t.id === id)
  const movimentos = c.mercado.movimentos.slice(-LEMBRADAS).reverse()
  return (
    <div className="propostas">
      <section className="rolar" aria-label="Propostas recebidas">
        {aviso && <p className="aviso-do-negocio" role="status">{aviso}</p>}
        {c.mercado.propostas.length === 0 && <p className="sem-propostas">Nenhuma proposta pelos seus jogadores. Elas chegam nos domingos, com a janela aberta.</p>}
        {c.mercado.propostas.map((x) => <Proposta key={x.id} {...p} proposta={x} avisar={setAviso} />)}
      </section>
      <section className="rolar quadro-do-mercado" aria-label="Mercado do mundo">
        <h2>Últimas transferências</h2>
        {movimentos.length === 0 ? <p>Ninguém mudou de time ainda.</p> : (
          <ul aria-label="Últimas transferências">
            {movimentos.map((m) => {
              const [de, para] = [time(m.de), time(m.para)]
              return (
                <li key={`${m.semana} ${m.jogadorId} ${m.para}`} className={m.de === c.timeId || m.para === c.timeId ? 'eu' : ''}>
                  <span><strong>{m.nick}</strong><small>{de?.nome ?? 'Sem time'} {para ? `para ${para.nome}` : 'até o contrato ser encerrado'}</small></span><b>{m.valor > 0 ? dinheiro(m.valor) : para ? 'Sem custo' : 'Sem time'}</b>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

function Proposta({ carreira: c, mudar, serieAberta, proposta: p, renovar, avisar }: PropsDoTime & { proposta: PropostaRecebida; renovar: (id: string) => void; avisar: (t: string) => void }) {
  const [etapa, setEtapa] = useState<'inicio' | 'aceitar' | 'pedir'>('inicio')
  const [pedido, setPedido] = useState(p.valor)
  useTelaNova(etapa)
  const j = c.mundo.jogadores.find((x) => x.id === p.jogadorId)!
  const time = c.mundo.times.find((t) => t.id === p.timeId)!
  const meu = c.mundo.times.find((t) => t.id === c.timeId)!
  const responder = (r: Parameters<typeof responderProposta>[2]) => {
    const { carreira, resposta } = responderProposta(c, p.id, r)
    avisar(r === 'recusar' ? '' : resposta === 'desistiu' ? `${time.nome} desistiu de ${j.nick}.` : p.tipo === 'preContrato' ? `${j.nick} vai para ${time.nome} na próxima temporada.` : `${j.nick} foi para ${time.nome}.`)
    mudar((x) => (x === c ? carreira : x), r !== 'recusar' && p.tipo === 'compra')
  }
  const compra = p.tipo === 'compra'
  return (
    <article className="proposta" aria-label={`Proposta por ${j.nick}`}>
      <header>
        <Rosto id={j.id} cor={meu.cor1} cor2={meu.cor2} />
        <div><h2>{j.nick} <b>{calcularOver(j)}</b></h2><p>{NOME_POSICAO[j.posicao]}, {j.idade} anos</p></div>
        <Escudo time={time} /><p>{compra ? <><b>{dinheiro(p.valor)}</b> de {time.nome}</> : <>{time.nome} quer a contratação sem pagar, no fim do contrato</>}</p>
      </header>
      {etapa === 'pedir' && <Valor titulo="Seu pedido" nome="o pedido" valor={pedido} passo={passoDe(p.valor)} minimo={p.valor} mudar={setPedido} />}
      <p className="nota-da-ficha">{etapa === 'pedir' ? 'Se o pedido passar do que o time paga, ele desiste.'
        : etapa === 'aceitar' ? (compra ? 'A venda vale já. Sem outro jogador na posição, a direção traz alguém.' : `${j.nick} joga até o fim do ano e sai sem custo.`)
        : compra ? 'Vale até domingo. Sem resposta, é recusada.' : c.mercado.cuido || c.mercado.naoRenovar.includes(j.id) ? `Renove até domingo, ou ${j.nick} acerta a saída.` : `Sem resposta até domingo, a direção tenta renovar. Se não der, ${j.nick} acerta a saída.`}</p>
      {serieAberta && compra && <p className="impedimento">{SERIE_ABERTA}</p>}
      <div className="botoes-do-negocio">
        {etapa !== 'inicio' ? (
          <>
            <button className="escalar" disabled={serieAberta && compra} onClick={() => responder(etapa === 'pedir' ? { pedir: pedido } : 'aceitar')}>{etapa === 'pedir' ? 'Enviar pedido' : compra ? `Vender ${j.nick}` : 'Confirmar saída'}</button>
            <button onClick={() => setEtapa('inicio')}>Voltar</button>
          </>
        ) : compra ? (
          <>
            <button className="escalar" disabled={serieAberta} onClick={() => setEtapa('aceitar')}>Aceitar</button>
            <button disabled={serieAberta} onClick={() => setEtapa('pedir')}>Pedir mais</button>
            <button onClick={() => responder('recusar')}>Recusar</button>
          </>
        ) : (
          <>
            <button className="escalar" onClick={() => renovar(j.id)}>Renovar</button>
            <button onClick={() => setEtapa('aceitar')}>Deixar sair</button>
          </>
        )}
      </div>
    </article>
  )
}
