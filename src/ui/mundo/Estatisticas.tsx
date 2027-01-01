import { useMemo, useState, type ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { acharPessoa, JOGOS_PARA_LIDERAR, listarCampeoes, listarJogadores } from '../../mundo/consultas'
import type { Estatisticas } from '../../mundo/estatisticas'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'
import { Grupo } from '../comum/Grupo'
import { NOME_POSICAO } from '../nomes'

const DE_JOGADORES = [['jogos', 'Jogos'], ['abates', 'Abates'], ['mortes', 'Mortes'], ['assistencias', 'Assist.'], ['kda', 'KDA']] as const
const DE_CAMPEOES = [['escolhas', 'Escolhas'], ['bans', 'Bans'], ['taxa', 'Vitórias']] as const

/** Os números da competição. Tocar em uma coluna ordena por ela, do maior para o menor. */
export function TelaEstatisticas({ carreira: c, numeros }: { carreira: Carreira; numeros: Estatisticas }) {
  const [quem, setQuem] = useState<'jogadores' | 'campeoes'>('jogadores')
  const [porJogador, setPorJogador] = useState<(typeof DE_JOGADORES)[number][0]>('abates')
  const [porCampeao, setPorCampeao] = useState<(typeof DE_CAMPEOES)[number][0]>('escolhas')
  const jogadores = useMemo(() => listarJogadores(numeros.jogadores, porJogador), [numeros, porJogador])
  const campeoes = useMemo(() => listarCampeoes(numeros.campeoes, porCampeao), [numeros, porCampeao])
  const vazio = jogadores.length === 0
  const escolha = <Grupo nome="Estatísticas de" valor={quem} opcoes={[['jogadores', 'Jogadores'], ['campeoes', 'Campeões']]} mudar={setQuem} />
  return (
    <div className="rolar" role="tabpanel" aria-label="Estatísticas">
      {quem === 'jogadores' ? (
        <Quadro escolha={escolha} colunas={DE_JOGADORES} ordem={porJogador} ordenar={setPorJogador}>
          {jogadores.map((x) => {
            const j = acharPessoa(c, x.id)
            if (!j) return null
            const time = c.mundo.times.find((y) => y.id === j.timeId)
            const nome = <>{j.nick}<small>{NOME_POSICAO[j.posicao]}</small></>
            return (
              <tr key={x.id} className={j.timeId === c.timeId ? 'eu' : ''}>
                <th scope="row"><span>{time ? <LinkTime time={time}><Escudo time={time} />{nome}</LinkTime> : nome}</span></th>
                <td>{x.jogos}</td><td>{x.abates}</td><td>{x.mortes}</td><td>{x.assistencias}</td><td>{x.kda.toFixed(1).replace('.', ',')}</td>
              </tr>
            )
          })}
        </Quadro>
      ) : (
        <Quadro escolha={escolha} colunas={DE_CAMPEOES} ordem={porCampeao} ordenar={setPorCampeao}>
          {campeoes.map((x) => {
            const campeao = c.mundo.campeoes.find((y) => y.id === x.id)!
            return (
              <tr key={x.id}>
                <th scope="row"><span><RetratoCampeao campeao={campeao} forma="circulo" />{campeao.nome}</span></th>
                <td>{x.escolhas}</td><td>{x.bans}</td><td>{x.escolhas > 0 ? `${Math.round(x.taxa * 100)}%` : '–'}</td>
              </tr>
            )
          })}
        </Quadro>
      )}
      {vazio ? <p>Os números aparecem depois do primeiro jogo.</p>
        : (quem === 'jogadores' ? porJogador === 'kda' : porCampeao === 'taxa') && <p className="legenda">Quem tem menos de {JOGOS_PARA_LIDERAR} jogos fica no fim da lista.</p>}
    </div>
  )
}

function Quadro<K extends string>({ escolha, colunas, ordem, ordenar, children }: {
  escolha: ReactNode; colunas: readonly (readonly [K, string])[]; ordem: K; ordenar: (k: K) => void; children: ReactNode
}) {
  return (
    <table className="classificacao numeros">
      <colgroup><col />{colunas.map(([k]) => <col key={k} className={colunas.length > 3 ? 'n-numero' : 'n-campeao'} />)}</colgroup>
      <thead>
        <tr>
          <th>{escolha}</th>
          {colunas.map(([k, nome]) => <th key={k} aria-sort={k === ordem ? 'descending' : undefined}><button onClick={() => ordenar(k)}>{nome}</button></th>)}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}
