import { useMemo, useState, type ReactNode } from 'react'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import type { Carreira } from '../../mundo/carreira'
import { estadoDaFase } from '../../mundo/consultas'
import type { Serie } from '../../mundo/formatos/formato'
import { POSICOES, type Competicao, type Mundo } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'
import { Folha } from '../comum/Folha'
import { DIAS_CURTOS } from '../nomes'
import { Passador } from './Passador'

/** As séries já definidas, uma rodada por vez. Abre na primeira que ainda não terminou. */
export function Jogos({ carreira: c, competicao, abrir }: { carreira: Carreira; competicao: Competicao; abrir: (s: Serie) => void }) {
  const rodadas = useMemo(() => competicao.fases.flatMap((fase) => {
    const series = estadoDaFase(c.temporada, { competicaoId: competicao.id, faseId: fase.id })?.series ?? []
    return [...new Set(series.map((s) => s.rodada))].sort((x, y) => x - y)
      .map((n) => ({ nome: `${fase.nome}, rodada ${n}`, series: series.filter((s) => s.rodada === n).sort((x, y) => x.dia - y.dia) }))
  }), [c.temporada, competicao])
  const [i, setI] = useState(() => {
    const atual = rodadas.findIndex((r) => r.series.some((s) => !s.resultado))
    return atual < 0 ? rodadas.length - 1 : atual
  })
  const { nome, series } = rodadas[i]!
  const semanas = [...new Set(series.map((s) => Math.floor(s.dia / DIAS_DA_SEMANA) + 1))]
  return (
    <>
      <Passador texto={nome} detalhe={`Semana${semanas.length > 1 ? 's' : ''} ${semanas.join(' e ')}`} anterior="Rodada anterior" proximo="Próxima rodada" i={i} total={rodadas.length} mudar={setI} />
      <ul className="rolar jogos" role="tabpanel" aria-label="Jogos">
        {series.map((s) => <Linha key={s.id} mundo={c.mundo} serie={s} eu={c.timeId} abrir={abrir} />)}
      </ul>
    </>
  )
}

const timeDe = (mundo: Mundo, id: string) => mundo.times.find((t) => t.id === id)!

function Linha({ mundo, serie, eu, abrir }: { mundo: Mundo; serie: Serie; eu: string; abrir: (s: Serie) => void }) {
  const [a, b] = [timeDe(mundo, serie.a), timeDe(mundo, serie.b)]
  const { resultado: r } = serie
  // Uma série encerrada abre os jogos dela, e os times ficam lá dentro.
  const time = (t: typeof a, conteudo: ReactNode) => (r ? conteudo : <LinkTime time={t}>{conteudo}</LinkTime>)
  const conteudo = (
    <>
      <span className={r?.vencedor === 'b' ? 'perdeu' : ''}>{time(a, <>{a.nome}<Escudo time={a} /></>)}</span>
      <b>{r ? `${r.placar.a} a ${r.placar.b}` : DIAS_CURTOS[serie.dia % DIAS_DA_SEMANA]}</b>
      <span className={r?.vencedor === 'a' ? 'perdeu' : ''}>{time(b, <><Escudo time={b} />{b.nome}</>)}</span>
    </>
  )
  return (
    <li className={eu === a.id || eu === b.id ? 'minha' : ''}>
      {r ? <button aria-label={`${a.nome} ${r.placar.a}, ${b.nome} ${r.placar.b}`} onClick={() => abrir(serie)}>{conteudo}</button> : <div>{conteudo}</div>}
    </li>
  )
}

/** Cada jogo de uma série encerrada: quem venceu, a duração, os abates e os campeões. */
export function DetalheSerie({ mundo, serie, fechar }: { mundo: Mundo; serie: Serie; fechar: () => void }) {
  const r = serie.resultado!
  const [a, b] = [timeDe(mundo, serie.a), timeDe(mundo, serie.b)]
  return (
    <Folha titulo={`${a.nome} ${r.placar.a} a ${r.placar.b} ${b.nome}`} botao="Fechar" fechar={fechar}>
      <ol className="detalhe-serie">
        {r.jogos.map((j, i) => {
          const lado = (e: 'a' | 'b') => {
            const time = e === 'a' ? a : b
            const campeoes = POSICOES.flatMap((p) => mundo.campeoes.find((x) => x.id === j.campeoes[e][p]) ?? [])
            return (
              <div className={j.vencedor === e ? 'venceu' : ''}>
                <strong><LinkTime time={time}><Escudo time={time} />{time.nome}</LinkTime>{j.vencedor === e && <em>Venceu</em>}</strong>
                <span className="retratos">{campeoes.map((x) => <RetratoCampeao key={x.id} campeao={x} forma="hexagono" />)}</span>
                <small>{campeoes.map((x) => x.nome).join(', ')}</small>
              </div>
            )
          }
          return (
            <li key={i}>
              {lado('a')}
              <p><small>Jogo {i + 1}</small><b aria-label={`${j.abates.a} a ${j.abates.b} em abates`}>{j.abates.a} a {j.abates.b}</b><small>{Math.round(j.minutos)} min</small></p>
              {lado('b')}
            </li>
          )
        })}
      </ol>
    </Folha>
  )
}
