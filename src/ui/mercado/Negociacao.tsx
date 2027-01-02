import { useState } from 'react'
import { MERCADO } from '../../motor/constantes'
import { qualidadeDaStaff } from '../../motor/escalar'
import { calcularOver } from '../../motor/jogador'
import type { Carreira } from '../../mundo/carreira'
import {
  caminho, chegaAgora, custoDeDispensar, dispensarDoTime, fimDaRenovacao, fimDoContrato, impedimento, motivoParaDispensar, naoRenovar, pedidoDoClube, podePreContrato, podeRenovar, proporAoClube, proporAoJogador, renovar, type Termos as TermosDoContrato,
} from '../../mundo/negociar'
import { chegouNestaJanela, porAVenda } from '../../mundo/mercadoDaIA'
import { faixaPotencial } from '../../mundo/staff'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, faixaEmTexto, NOME_POSICAO } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import '../time/time.css'
import './mercado.css'
import { restam, Termos } from './Termos'
import { passoDe, Valor } from './Valor'

export const SERIE_ABERTA = 'Termine a série de hoje para contratar ou vender.'

/** Um jogador no mercado: de fora, para contratar; do meu time, para renovar, vender ou deixar sair. */
export function Negociacao(p: PropsDoTime & { jogadorId: string; fechar: () => void; renovando?: boolean }) {
  const { carreira: c, jogadorId, fechar } = p
  // O jogador pode passar a ser meu com a janela aberta: o que aconteceu continua na tela.
  const [eraMeu] = useState(() => c.mundo.jogadores.find((x) => x.id === jogadorId)?.timeId === c.timeId)
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)
  if (!j) return null
  const time = c.mundo.times.find((t) => t.id === j.timeId)
  const contrato = c.mercado.contratos[j.id]
  return (
    <Folha titulo={j.nick} botao="Fechar" fechar={fechar}>
      <div className="negociacao">
        <section aria-label="Resumo">
          <div className="retrato-da-ficha"><Rosto id={j.id} cor={time?.cor1 ?? '#3f7694'} {...(time && { cor2: time.cor2 })} /><p><b>{calcularOver(j)}</b>{NOME_POSICAO[j.posicao]}<small>{j.idade} anos</small></p></div>
          <p className="time-de-hoje">{time ? <><Escudo time={time} />{time.nome}</> : 'Sem time'}</p>
          <dl>
            <div><dt>Potencial</dt><dd>{faixaEmTexto(faixaPotencial(j, qualidadeDaStaff(c.mundo, c.timeId, 'olheiro')))}</dd></div>
            {contrato && (
              <>
                <div><dt>Contrato</dt><dd>Temporada {contrato.fim}</dd></div>
                <div><dt>Salário</dt><dd>{dinheiro(contrato.salario)}</dd></div>
                <div><dt>Multa</dt><dd>{dinheiro(contrato.multa)}</dd></div>
              </>
            )}
          </dl>
        </section>
        <section aria-label="Negociação">{eraMeu ? <DoMeuTime {...p} /> : <Contratar {...p} />}</section>
      </div>
    </Folha>
  )
}

/** Só vale sobre a carreira que estava na tela: um segundo toque não repete a proposta. */
const sobre = (vista: Carreira, nova: Carreira) => (x: Carreira) => (x === vista ? nova : x)

function Contratar({ carreira: c, mudar, serieAberta, jogadorId }: PropsDoTime & { jogadorId: string }) {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)!
  const [aviso, setAviso] = useState('')
  const [oferta, setOferta] = useState<number | null>(null)
  /** Espera o contrato acabar, em vez de pagar ao clube. */
  const [semPagar, setSemPagar] = useState(false)
  const conversa = c.mercado.conversas[j.id]
  const assinou = j.timeId === c.timeId || c.mercado.preContratos[j.id]?.timeId === c.timeId
  const agora = !assinou && chegaAgora(c, j.id)
  const acordo = agora ? conversa?.acordo ?? null : null
  const como = caminho(c, j)
  const comClube = como === 'compra' && acordo === null && !semPagar
  useTelaNova(`${assinou} ${comClube} ${conversa?.rodadas}`)
  if (assinou) return <p className="feito" role="status">{aviso}</p>
  const motivo = serieAberta ? SERIE_ABERTA : impedimento(c, j.id)
  if (motivo) return <><p role="status">{aviso}</p><p className="impedimento">{motivo}</p></>

  if (!comClube) {
    return (
      <>
        {aviso && <p className="aviso-do-negocio" role="status">{aviso}</p>}
        {!agora && <p>O contrato termina nesta temporada. {j.nick} chega na próxima, e o clube não recebe nada.</p>}
        <Termos carreira={c} jogadorId={j.id} paga={acordo ?? 0} fim={(anos) => (agora ? fimDoContrato(c, anos) : c.temporada.numero + anos)} assinar={(t) => {
          const r = proporAoJogador(c, j.id, t)
          setAviso(r.resposta === 'aceita' ? `${j.nick} assinou e ${agora ? 'já é do seu time' : 'chega na próxima temporada'}.` : r.resposta === 'querMais' ? `${j.nick} recusou e quer mais.` : `${j.nick} recusou.`)
          mudar(sobre(c, r.carreira), true)
        }} />
      </>
    )
  }

  const caixa = c.mercado.caixa[c.timeId]!
  const pedido = pedidoDoClube(c, j.id)
  const { multa } = c.mercado.contratos[j.id]!
  const teto = Math.min(caixa, multa)
  const valor = Math.min(oferta ?? pedido, teto)
  const propor = (v: number) => {
    const r = proporAoClube(c, j.id, v)
    setAviso(r.resposta === 'aceita' ? `O clube aceitou ${dinheiro(v)}. Falta acertar com ${j.nick}.` : r.resposta === 'contraproposta' ? 'O clube recusou e baixou o pedido.' : 'O clube recusou.')
    setOferta(null)
    mudar(sobre(c, r.carreira), true)
  }
  return (
    <>
      {aviso && <p className="aviso-do-negocio" role="status">{aviso}</p>}
      <p>O clube pede <b>{dinheiro(pedido)}</b>. {restam(MERCADO.clube.rodadas - (conversa?.rodadas ?? 0), 'oferta')} Uma oferta muito baixa encerra a conversa.</p>
      <Valor titulo="Sua oferta" nome="a oferta" valor={valor} passo={passoDe(pedido)} maximo={teto} mudar={setOferta} />
      <dl className="resumo-do-negocio"><div><dt>Caixa hoje</dt><dd>{dinheiro(caixa)}</dd></div><div><dt>Caixa depois</dt><dd>{dinheiro(Math.max(0, caixa - valor))}</dd></div></dl>
      <div className="botoes-do-negocio">
        <button className="escalar" onClick={() => propor(valor)}>Fazer oferta</button>
        {multa <= caixa && <button onClick={() => propor(multa)}>Pagar a multa, {dinheiro(multa)}</button>}
        {podePreContrato(c, j) && <button onClick={() => { setAviso(''); setSemPagar(true) }}>Esperar o fim do contrato</button>}
      </div>
    </>
  )
}

function DoMeuTime({ carreira: c, mudar, serieAberta, jogadorId, renovando = false }: PropsDoTime & { jogadorId: string; renovando?: boolean }) {
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)!
  const [termos, setTermos] = useState(renovando)
  const [aviso, setAviso] = useState('')
  const [dispensando, setDispensando] = useState(false)
  useTelaNova(`${termos} ${dispensando} ${j.timeId === c.timeId} ${c.mercado.conversas[j.id]?.rodadas}`)
  const contrato = c.mercado.contratos[j.id]
  if (aviso && j.timeId !== c.timeId) return <p className="feito" role="status">{aviso}</p>
  if (j.timeId !== c.timeId || !contrato) return <p className="impedimento">{j.nick} não está mais no seu time.</p>
  const motivo = podeRenovar(c, j.id)
  const noticia = aviso && <p className="aviso-do-negocio" role="status">{aviso}</p>
  if (termos && !motivo) {
    return (
      <>
        {noticia}
        <Termos carreira={c} jogadorId={j.id} paga={0} fim={(anos) => fimDaRenovacao(c, j.id, anos)} assinar={(t: TermosDoContrato) => {
          const r = renovar(c, j.id, t)
          setAviso(r.resposta === 'aceita' ? `${j.nick} renovou até a temporada ${r.carreira.mercado.contratos[j.id]!.fim}.` : r.resposta === 'querMais' ? `${j.nick} recusou e quer mais.` : `${j.nick} recusou.`)
          if (r.resposta === 'aceita') setTermos(false)
          mudar(sobre(c, r.carreira), false)
        }} />
      </>
    )
  }
  const custo = custoDeDispensar(c, j.id)
  const semDispensa = serieAberta ? SERIE_ABERTA : motivoParaDispensar(c, j.id)
  if (dispensando && !semDispensa) {
    return (
      <>
        <p>{j.nick} sai hoje e fica sem time. Você paga agora <b>{dinheiro(custo)}</b>, o salário até o fim do ano, e não recebe nada.</p>
        <div className="botoes-do-negocio">
          <button className="escalar" onClick={() => { setAviso(`${j.nick} saiu do time.`); mudar(sobre(c, dispensarDoTime(c, j.id)), true) }}>Dispensar {j.nick}</button>
          <button onClick={() => setDispensando(false)}>Voltar</button>
        </div>
      </>
    )
  }
  const sai = c.mercado.naoRenovar.includes(j.id)
  const vende = c.mercado.aVenda.includes(j.id)
  const acertou = c.mercado.preContratos[j.id] !== undefined
  return (
    <>
      {noticia}
      <p>{contrato.titularidade ? 'Você prometeu a vaga de titular.' : 'O contrato não promete a vaga de titular.'}</p>
      {motivo ? <p className="impedimento">{motivo}</p> : <button className="escalar" onClick={() => { setAviso(''); setTermos(true) }}>Renovar</button>}
      {!acertou && (
        <>
          <button onClick={() => mudar((x) => porAVenda(x, j.id, !vende), false)}>{vende ? 'Tirar da venda' : 'Pôr à venda'}</button>
          <p className="nota-da-ficha">{chegouNestaJanela(c, j.id) ? `${j.nick} chegou nesta janela. As propostas de compra só vêm na próxima.` : vende ? `Os outros times sabem que ${j.nick} pode sair.` : 'À venda, chegam mais propostas com a janela aberta.'}</p>
          <button onClick={() => mudar((x) => naoRenovar(x, j.id, !sai), false)}>{sai ? 'Voltar a renovar' : 'Não renovar'}</button>
          <p className="nota-da-ficha">{sai ? 'Quando o contrato acabar, a direção deixa sair.' : 'No fim do contrato, a direção tenta renovar sozinha. Marque para ela deixar sair.'}</p>
          <button disabled={semDispensa !== null} onClick={() => { setAviso(''); setDispensando(true) }}>Dispensar</button>
          <p className="nota-da-ficha">{semDispensa ?? 'Sai hoje, e você paga o salário até o fim do ano.'}</p>
        </>
      )}
    </>
  )
}
