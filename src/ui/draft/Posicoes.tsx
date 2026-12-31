import { useMemo, useState } from 'react'
import { contextoDraft, meuLado, type Acao, type Dia } from '../../dia/dia'
import { identificarPlano, VENCE, type Composicao } from '../../motor/composicao'
import { jogaNaPosicao, outroLado } from '../../motor/draft'
import { indexar, obterCampeao } from '../../motor/indice'
import { nivelMaestria } from '../../motor/jogador'
import { NOME_PLANO } from '../../motor/opinioes'
import { POSICOES, type Lado, type Posicao } from '../../tipos'
import { Rosto } from '../comum/Rosto'
import { COR_CLASSE, NOME_POSICAO } from '../nomes'

export function Posicoes({ dia, enviar }: { dia: Dia; enviar: (a: Acao) => void }) {
  const [primeira, setPrimeira] = useState<Posicao | null>(null)
  const ctx = useMemo(() => contextoDraft(dia), [dia])
  const { mundo } = ctx
  const indice = indexar(mundo)
  const eu = meuLado(dia)
  const rival = outroLado(eu)
  const comp = (l: Lado) => Object.fromEntries(POSICOES.map((p) => [p, obterCampeao(indice, dia.posicoes![l][p])])) as Composicao
  const [meus, deles] = [comp(eu), comp(rival)]
  const [plano, planoDeles] = [identificarPlano(meus, indice.referencia), identificarPlano(deles, indice.referencia)]
  const time = (l: Lado) => mundo.times.find((t) => t.id === ctx.escalacoes[l].timeId)!

  const tocar = (p: Posicao) => {
    if (primeira === null) return setPrimeira(p)
    setPrimeira(null)
    if (primeira !== p) enviar({ tipo: 'trocarPosicoes', de: primeira, para: p })
  }
  const balanco = VENCE[plano] === planoDeles ? ' Seu plano leva vantagem.' : VENCE[planoDeles] === plano ? ' O plano deles leva vantagem.' : ''

  return (
    <main className="tela posicoes">
      <header>
        <div>
          <h1>Confira as posições</h1>
          <p>{primeira ? `Toque em quem troca com ${meus[primeira].nome}.` : 'Toque em dois campeões para trocá-los de posição.'}</p>
        </div>
        <button className="principal" onClick={() => enviar({ tipo: 'confirmarPosicoes' })}>Começar partida</button>
      </header>
      <div className="tela-rolavel">
        <ul aria-label="Seu time" className={eu}>
          {POSICOES.map((p) => {
            const [c, j] = [meus[p], ctx.escalacoes[eu].jogadores[p]]
            return (
              <li key={p}>
                <button aria-pressed={p === primeira} onClick={() => tocar(p)}>
                  <Rosto id={j.id} cor={time(eu).cor1} />
                  <strong style={{ background: COR_CLASSE[c.classe] }}>{c.nome}</strong>
                  <span>{j.nick}, {NOME_POSICAO[p].toLowerCase()}</span>
                  <small>{nivelMaestria(j.maestrias[c.id] ?? 0).nome}</small>
                  {!jogaNaPosicao(c, p) && <em>Fora de posição</em>}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="planos">Seu plano: {NOME_PLANO[plano]}. O deles: {NOME_PLANO[planoDeles]}.{balanco}</p>
        <ul aria-label={time(rival).nome} className={`deles ${rival}`}>
          {POSICOES.map((p) => <li key={p}><strong>{deles[p].nome}</strong><span>{ctx.escalacoes[rival].jogadores[p].nick}</span></li>)}
        </ul>
      </div>
    </main>
  )
}
