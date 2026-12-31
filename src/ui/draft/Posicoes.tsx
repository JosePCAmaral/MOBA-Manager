import { useMemo, useState } from 'react'
import { contextoDraft, meuLado, type Acao, type Dia } from '../../dia/dia'
import { identificarPlano, VENCE, type Composicao } from '../../motor/composicao'
import { jogaNaPosicao, outroLado } from '../../motor/draft'
import { indexar, obterCampeao } from '../../motor/indice'
import { nivelMaestria } from '../../motor/jogador'
import { NOME_PLANO } from '../../motor/opinioes'
import { POSICOES, type Lado, type Posicao } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Palco } from '../comum/Palco'
import { Rosto } from '../comum/Rosto'
import { Voltar } from '../comum/Voltar'
import { COR_NIVEL, NOME_POSICAO } from '../nomes'

export function Posicoes({ dia, enviar, pausar }: { dia: Dia; enviar: (a: Acao) => void; pausar: () => void }) {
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
      <Palco invertido={eu === 'vermelho'} />
      <header>
        <Voltar voltar={pausar} nome="Sair da série" />
        <div>
          <h1>Confira as posições</h1>
          <p>{primeira ? `Toque em quem troca com ${meus[primeira].nome}.` : 'Toque em dois campeões para trocá-los de posição.'}</p>
        </div>
        <button className="principal" onClick={() => enviar({ tipo: 'confirmarPosicoes' })}>Começar partida</button>
      </header>
      <ul aria-label="Seu time" className={`meus ${eu}`}>
        {POSICOES.map((p) => {
          const [c, j] = [meus[p], ctx.escalacoes[eu].jogadores[p]]
          const nivel = nivelMaestria(j.maestrias[c.id] ?? 0).nome
          return (
            <li key={p}>
              <button aria-pressed={p === primeira} onClick={() => tocar(p)}>
                <span className="dupla"><RetratoCampeao key={c.id} campeao={c} forma="escudo" borda={p === primeira ? '#ffffff' : COR_NIVEL[nivel]} /><Rosto id={j.id} cor={time(eu).cor1} cor2={time(eu).cor2} /></span>
                <strong>{c.nome}</strong>
                <span>{j.nick}, {NOME_POSICAO[p].toLowerCase()}</span>
                {jogaNaPosicao(c, p) ? <small>{nivel}</small> : <em>Fora de posição</em>}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="planos">Seu plano: <b>{NOME_PLANO[plano]}</b>. O deles: <b>{NOME_PLANO[planoDeles]}</b>.{balanco}</p>
      <ul aria-label={time(rival).nome} className={`deles ${rival}`}>
        {POSICOES.map((p) => (
          <li key={p}><RetratoCampeao campeao={deles[p]} forma="circulo" borda="#ffffff" /><span><strong>{deles[p].nome}</strong>{ctx.escalacoes[rival].jogadores[p].nick}</span></li>
        ))}
      </ul>
    </main>
  )
}
