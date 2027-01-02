import { useState } from 'react'
import { FINANCAS } from '../../motor/constantes'
import type { Carreira } from '../../mundo/carreira'
import { encerrarLote, lancarProduto, limitesDoPreco, motivoParaNaoLancar, previsaoDoLote, semanasDoLote, TIPOS_PRODUTO, valorDaSobra, type Lote, type Pedido, type TipoProduto } from '../../mundo/produtos'
import { Grupo } from '../comum/Grupo'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, dinheiroComSinal, NOME_PRODUTO, nomeDoLote, quantidade as contar } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { SERIE_ABERTA } from './textos'
import { Numero } from './Numero'
import { Resultado } from './Resultado'

/** Um número redondo perto de 10% do valor. */
const passoDe = (n: number) => { const casa = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1); return Math.max(1, casa) }
/** Um lote que a torcida de hoje compraria quase todo, se o caixa der. */
function loteSugerido(c: Carreira, produto: TipoProduto): number {
  const { custo, preco } = FINANCAS.produtos[produto]
  const n = Math.min(previsaoDoLote(c, { produto, quantidade: 1e9, preco }).vendidos.de, Math.floor(Math.max(0, c.mercado.caixa[c.timeId]!) / custo))
  return Math.max(FINANCAS.loteMinimo, Math.floor(n / passoDe(n)) * passoDe(n))
}

export function Produtos(p: PropsDoTime) {
  const { carreira: c } = p
  const abertos = c.financas!.lotes.filter((l) => l.sobra === undefined)
  const encerrados = c.financas!.lotes.filter((l) => l.sobra !== undefined).reverse()
  return (
    <div className="lado-a-lado">
      <Lancar {...p} />
      <div className="rolar">
        <section className="painel-fin" aria-label="À venda">
          <h2>À venda</h2>
          {abertos.length === 0 ? <p>Nenhum lote à venda.</p> : abertos.map((l) => <LoteAberto key={l.id} {...p} lote={l} />)}
        </section>
        {encerrados.length > 0 && (
          <section className="painel-fin" aria-label="Lotes encerrados">
            <h2>Encerrados</h2>
            <ul className="lista-de-negocios">
              {encerrados.map((l) => <li key={l.id}><span><strong>{nomeDoLote(l)}</strong><small>Vendeu {contar(l.vendidos)} de {contar(l.quantidade)} a R$ {l.preco}</small></span><b>{dinheiroComSinal(l.vendidos * l.preco + valorDaSobra(l) - l.custo)}</b></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

function Lancar({ carreira: c, mudar, serieAberta }: PropsDoTime) {
  const [produto, setProduto] = useState<TipoProduto>('camisa')
  const [jogadorId, setJogadorId] = useState('')
  const [quantidade, setQuantidade] = useState(() => loteSugerido(c, 'camisa'))
  const [preco, setPreco] = useState<number>(FINANCAS.produtos.camisa.preco)
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(`${confirmando}`)
  const trocar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setConfirmando(false) }
  const pedido: Pedido = { produto, quantidade, preco, ...(produto === 'colecao' && { jogadorId }) }
  const motivo = motivoParaNaoLancar(c, pedido)
  const inteiro = Number.isInteger(quantidade) && Number.isInteger(preco)
  const previsao = inteiro ? previsaoDoLote(c, pedido) : null
  const { de, ate } = limitesDoPreco(produto)
  const elenco = c.mundo.jogadores.filter((j) => j.timeId === c.timeId)
  return (
    <section className="painel-fin rolar formulario" aria-label="Novo lote">
      <Grupo nome="Produto" valor={produto} opcoes={TIPOS_PRODUTO.map((t) => [t, NOME_PRODUTO[t]] as const)} mudar={trocar((t: TipoProduto) => { setProduto(t); setPreco(FINANCAS.produtos[t].preco); setQuantidade(loteSugerido(c, t)) })} />
      {produto === 'colecao' && (
        <select aria-label="Jogador" value={jogadorId} onChange={(e) => trocar(setJogadorId)(e.target.value)}>
          <option value="">Escolha um jogador</option>
          {elenco.map((j) => <option key={j.id} value={j.id}>{j.nick}{c.financas!.idolos.includes(j.id) ? ', ídolo da torcida' : ''}</option>)}
        </select>
      )}
      <Numero titulo="Quantidade" nome="a quantidade" valor={quantidade} passo={passoDe(quantidade || 1)} minimo={FINANCAS.loteMinimo} mudar={trocar(setQuantidade)} />
      <Numero titulo="Preço (R$)" nome="o preço" valor={preco} passo={5} minimo={de} maximo={ate} mudar={trocar(setPreco)} />
      <dl>
        <div><dt>Custo, pago hoje</dt><dd>{previsao ? dinheiro(previsao.custo) : '–'}</dd></div>
        <div><dt>Vendas</dt><dd>{previsao ? (previsao.vendidos.de === previsao.vendidos.ate ? contar(previsao.vendidos.de) : `${contar(previsao.vendidos.de)} a ${contar(previsao.vendidos.ate)}`) : '–'}</dd></div>
      </dl>
      <small>Com os fãs e a aprovação de hoje. O lote vende por {FINANCAS.semanasDoLote} semanas, e a sobra sai por {FINANCAS.sobra * 100}% do custo.</small>
      <div className="pe-do-formulario">
        {previsao && <Resultado de={previsao.renda.de - previsao.custo} ate={previsao.renda.ate - previsao.custo} />}
        {serieAberta ? <p className="impedimento">{SERIE_ABERTA}</p> : motivo !== null ? <p className="impedimento">{motivo}</p>
          : confirmando ? <button className="escalar" onClick={() => { mudar((x) => lancarProduto(x, pedido), true); setConfirmando(false) }}>Confirmar por {dinheiro(previsao!.custo)}</button>
          : <button className="escalar" onClick={() => setConfirmando(true)}>Lançar</button>}
      </div>
    </section>
  )
}

function LoteAberto({ carreira: c, mudar, serieAberta, lote: l }: PropsDoTime & { lote: Lote }) {
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(`${confirmando}`)
  const semanas = semanasDoLote(c, l)
  return (
    <article className="lote">
      <p><strong>{nomeDoLote(l)}</strong><small>R$ {l.preco} cada. {semanas === 0 ? 'Acaba no domingo: o jogador saiu do time' : semanas === 1 ? 'Última semana' : `Mais ${semanas} semanas`}</small></p>
      <p><b>{contar(l.vendidos)}</b> de {contar(l.quantidade)}</p>
      <i className="barra-fin" aria-hidden="true"><i style={{ width: `${(100 * l.vendidos) / l.quantidade}%` }} /></i>
      {confirmando ? <button className="escalar" disabled={serieAberta} onClick={() => mudar((x) => encerrarLote(x, l.id), true)}>Confirmar: a sobra rende {dinheiro(valorDaSobra(l))}</button>
        : <button disabled={serieAberta} onClick={() => setConfirmando(true)}>Encerrar lote</button>}
    </article>
  )
}
