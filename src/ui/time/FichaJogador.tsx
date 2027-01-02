import { useState } from 'react'
import { qualidadeDaStaff } from '../../motor/escalar'
import { BASE } from '../../motor/constantes'
import { calcularOver, nivelMaestria } from '../../motor/jogador'
import { descer, motivoParaNao } from '../../mundo/base'
import { ritmoDeEvolucao } from '../../mundo/evolucao'
import { faixaPotencial } from '../../mundo/staff'
import { podeRenovar } from '../../mundo/negociar'
import { definirTitular, escalarNaCarreira } from '../../mundo/vestiario'
import { ATRIBUTOS } from '../../tipos'
import { Folha } from '../comum/Folha'
import { Rosto } from '../comum/Rosto'
import { Negociacao } from '../mercado/Negociacao'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, NOME_ATRIBUTO, NOME_POSICAO } from '../nomes'
import { EstadoDoJogador } from './EstadoDoJogador'
import { SERIE_ABERTA } from '../base/FichaJovem'
import { AVISO_DA_SERIE, type PropsDoTime } from './Time'

const RITMO = { rapido: 'Evolui rápido', normal: 'Evolui bem', lento: 'Evolui pouco', estavel: 'Estável', queda: 'Em queda' }
/** A nota de um jogo vai de -1 a 1, contra o que se esperava dele. */
const atuacao = (nota: number) => (nota > 0.2 ? 'acima' : nota < -0.2 ? 'abaixo' : 'na-media')
const ATUACAO = { acima: ['▲', 'acima do esperado'], 'na-media': ['=', 'dentro do esperado'], abaixo: ['▼', 'abaixo do esperado'] } as const

/** Um jogador do meu time por dentro, e a escolha de quem é titular na posição dele. */
export function FichaJogador(p: PropsDoTime & { jogadorId: string; fechar: () => void }) {
  const { carreira: c, serieAberta, mudar, jogadorId, fechar } = p
  const [renovando, setRenovando] = useState(false)
  const j = c.mundo.jogadores.find((x) => x.id === jogadorId)!
  const e = c.vestiario.jogadores[j.id]!
  const { cor1, cor2 } = c.mundo.times.find((t) => t.id === c.timeId)!
  const titular = escalarNaCarreira(c, c.timeId).jogadores[j.posicao].id === j.id
  const escolhido = c.vestiario.titulares[j.posicao] === j.id
  const temDisputa = c.mundo.jogadores.some((x) => x.timeId === c.timeId && x.posicao === j.posicao && x.id !== j.id)
  useTelaNova(`${escolhido}`)
  // Na negociação, ele pode ser dispensado: a ficha de quem saiu não volta.
  if (renovando) return <Negociacao {...p} renovando fechar={() => (j.timeId === c.timeId ? setRenovando(false) : fechar())} />
  const contrato = c.mercado.contratos[j.id]
  const potencial = faixaPotencial(j, qualidadeDaStaff(c.mundo, c.timeId, 'olheiro'))
  const over = calcularOver(j)
  const paraAcademy = c.base?.times[c.timeId] && j.idade <= BASE.idadeMaxima.academy
  const naoDesce = serieAberta ? SERIE_ABERTA : paraAcademy ? motivoParaNao(c, { tipo: 'descer', id: j.id }) : null
  const comeco = c.vestiario.overNoComeco?.[j.id]
  const ritmo = ritmoDeEvolucao(j, e, qualidadeDaStaff(c.mundo, c.timeId, 'tecnico'))
  const mudou = new Map(c.vestiario.relatorio.filter((x) => x.jogadorId === j.id).map((x) => [x.atributo, x.para - x.de]))
  const campeoes = Object.entries(j.maestrias).flatMap(([id, valor]) => {
    const campeao = c.mundo.campeoes.find((x) => x.id === id)
    return campeao ? [{ campeao, valor }] : []
  }).sort((a, b) => b.valor - a.valor || (a.campeao.nome < b.campeao.nome ? -1 : 1))
  return (
    <Folha titulo={j.nick} botao="Fechar" fechar={fechar}>
      <div className="ficha-jogador">
        <section aria-label="Resumo">
          <div className="retrato-da-ficha"><Rosto id={j.id} cor={cor1} cor2={cor2} /><p><b>{over}</b>{NOME_POSICAO[j.posicao]}<small>{j.idade} anos</small></p></div>
          <dl>
            <div><dt>Potencial</dt><dd>{potencial.de === potencial.ate ? potencial.de : `${potencial.de} a ${potencial.ate}`}</dd></div>
            <div><dt>Ritmo</dt><dd>{RITMO[ritmo]}</dd></div>
            {comeco !== undefined && <div><dt>Nesta temporada</dt><dd>{over > comeco ? `+${over - comeco}` : over === comeco ? 'Igual' : over - comeco}</dd></div>}
            {contrato && <><div><dt>Contrato</dt><dd>Temporada {contrato.fim}</dd></div><div><dt>Salário</dt><dd>{dinheiro(contrato.salario)}</dd></div></>}
          </dl>
          {temDisputa && (
            <>
              <button className="escalar" disabled={serieAberta} onClick={() => mudar((x) => definirTitular(x, j.posicao, escolhido ? null : j.id), true)}>
                {escolhido ? 'Deixar com o técnico' : titular ? 'Manter titular' : 'Escalar'}
              </button>
              <p className="nota-da-ficha">{serieAberta ? AVISO_DA_SERIE
                : escolhido ? 'Titular por escolha sua.' : titular ? 'Titular por escolha do técnico.' : 'No banco. Trocar titulares baixa o entrosamento.'}</p>
            </>
          )}
          {contrato && podeRenovar(c, j.id) === null && <button className="mandar" onClick={() => setRenovando(true)}>Renovar</button>}
          {paraAcademy && (
            <>
              <button className="mandar" disabled={naoDesce !== null} onClick={() => { mudar((x) => descer(x, j.id), true); fechar() }}>Mandar para a academy</button>
              {!(serieAberta && temDisputa) && <p className="nota-da-ficha">{naoDesce ?? 'Joga a liga academy e mantém o contrato.'}</p>}
            </>
          )}
        </section>
        <section aria-label="Atributos">
          <h3>Atributos</h3>
          <ul className="atributos">
            {ATRIBUTOS.map((a) => {
              const passo = e.progresso[a] ?? 0
              const dif = mudou.get(a) ?? 0
              return (
                <li key={a}>
                  <span>{NOME_ATRIBUTO[a]}</span>
                  <i aria-hidden="true"><i style={{ width: `${j.atributos[a]}%` }} /><i className={passo < 0 ? 'caindo' : 'subindo'} style={{ width: `${Math.abs(passo) * 100}%` }} /></i>
                  <b>{j.atributos[a]}</b>
                  <small className={dif < 0 ? 'baixa' : 'alta'}>{dif !== 0 && <>{dif > 0 ? `+${dif}` : dif}<span className="oculto"> na última semana</span></>}</small>
                  <span className="oculto">{Math.floor(Math.abs(passo) * 100)}% do caminho para {passo < 0 ? 'cair' : 'subir'} 1 ponto</span>
                </li>
              )
            })}
          </ul>
          <p className="nota-da-ficha">A linha fina enche até o atributo mudar 1 ponto.</p>
        </section>
        <section aria-label="Momento e campeões">
          <EstadoDoJogador estado={e} />
          <h3>Últimos jogos</h3>
          {e.ultimas.length === 0 ? <p className="nota-da-ficha">Nenhum jogo ainda.</p> : (
            <ol className="ultimos">{e.ultimas.map((n, i) => { const x = atuacao(n); return <li key={i} className={x}><span aria-hidden="true">{ATUACAO[x][0]}</span><span className="oculto">{ATUACAO[x][1]}</span></li> })}</ol>
          )}
          <h3>Campeões</h3>
          {campeoes.length === 0 ? <p className="nota-da-ficha">Nenhum campeão treinado.</p> : (
            <ul className="maestrias">{campeoes.map(({ campeao, valor }) => <li key={campeao.id}><strong>{campeao.nome}</strong><small>{nivelMaestria(valor).nome}</small><b>{Math.floor(valor)}</b></li>)}</ul>
          )}
        </section>
      </div>
    </Folha>
  )
}
