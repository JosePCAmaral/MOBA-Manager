import { useLayoutEffect, useMemo, useRef } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { chaveDaFase, estadoDaFase, temTabela } from '../../mundo/consultas'
import type { Serie } from '../../mundo/formatos/formato'
import type { Competicao, FaseCompeticao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'
import { nomeDoDia } from '../nomes'
import { nomeDoGrupo } from './Tabela'

type Casa = ReturnType<typeof chaveDaFase>[number]
type Abrir = (s: Serie) => void

/** As fases de eliminação, lado a lado. Rola para os lados e abre na próxima série. */
export function Chave({ carreira: c, competicao, abrir }: { carreira: Carreira; competicao: Competicao; abrir: Abrir }) {
  const caixa = useRef<HTMLDivElement>(null)
  const fases = useMemo(() => competicao.fases.filter((f) => !temTabela(f)).map((fase) => ({ fase, casas: chaveDaFase(c.mundo, c.temporada, { competicaoId: competicao.id, faseId: fase.id }) })), [c.mundo, c.temporada, competicao])
  const series = fases.flatMap((f) => f.casas.map((x) => ({ faseId: f.fase.id, x })))
  const faltam = series.filter(({ x }) => x.serie && !x.serie.resultado).sort((p, q) => p.x.serie!.dia - q.x.serie!.dia)
  // Sem nada marcado: o começo, se ninguém jogou, ou o fim.
  const atual = faltam[0] ?? (series.some(({ x }) => x.serie) ? series.findLast(({ x }) => x.serie) : undefined)
  useLayoutEffect(() => {
    const alvo = caixa.current!.querySelector<HTMLElement>('[data-atual]')
    if (!alvo) return
    const [fora, dentro] = [caixa.current!.getBoundingClientRect(), alvo.getBoundingClientRect()]
    caixa.current!.scrollLeft += dentro.left - fora.left - (fora.width - dentro.width) / 2
    caixa.current!.scrollTop += Math.max(0, dentro.bottom - fora.bottom)
  }, [])
  return (
    <div className="rolar chaves" role="tabpanel" aria-label="Chave" tabIndex={0} ref={caixa}>
      {fases.map(({ fase, casas }) => {
        const comecou = estadoDaFase(c.temporada, { competicaoId: competicao.id, faseId: fase.id })
        return (
          <section key={fase.id} aria-label={fase.nome}>
            {(fases.length > 1 || !comecou) && <h2>{fase.nome}{!comecou && <small>Começa na semana {fase.semana}</small>}</h2>}
            {Array.from({ length: fase.grupos }, (_, g) => (
              <Desenho key={g} carreira={c} fase={fase} grupo={g} casas={casas.filter((x) => x.grupo === g)} atual={atual?.faseId === fase.id ? atual.x.id : undefined} abrir={abrir} />
            ))}
          </section>
        )
      })}
    </div>
  )
}

const RODADAS: Record<number, string> = { 1: 'Final', 2: 'Semifinais', 4: 'Quartas de final', 8: 'Oitavas de final' }

function Desenho({ carreira, fase, grupo, casas, atual, abrir }: { carreira: Carreira; fase: FaseCompeticao; grupo: number; casas: Casa[]; atual: string | undefined; abrir: Abrir }) {
  const parte = (chave: Casa['chave']) => casas.filter((x) => x.chave === chave)
  const dupla = fase.tipo === 'eliminacaoDupla'
  const final = parte('final')
  const casa = (x: Casa, rodada: string) => <CasaDaSerie key={x.id} carreira={carreira} casa={x} rodada={rodada} atual={x.id === atual} abrir={abrir} />
  const colunas = (chave: 'superior' | 'inferior', nome: string) => {
    const lista = parte(chave)
    if (lista.length === 0) return null
    const n = Math.max(...lista.map((x) => x.coluna)) + 1
    return (
      <div className="ramo">
        {dupla && <h3>{nome}</h3>}
        <div>
          {Array.from({ length: n }, (_, i) => {
            const daColuna = lista.filter((x) => x.coluna === i).sort((x, y) => x.linha - y.linha)
            const rodada = dupla ? nome : (RODADAS[daColuna.length] ?? `Rodada ${i + 1}`)
            // A próxima coluna tem metade das séries: duas a duas, elas se juntam em uma.
            const naColuna = (k: number) => lista.filter((x) => x.coluna === k).length || (dupla ? 0 : k === n ? 1 : 0)
            const junta = (k: number) => naColuna(k) > 0 && naColuna(k + 1) * 2 === naColuna(k)
            return (
              <div key={i} className={`coluna${junta(i) ? ' junta' : ''}${junta(i - 1) ? ' entra' : ''}${dupla && i === n - 1 ? ' solta' : ''}`}>
                {!dupla && <h3>{rodada}</h3>}
                <ol>{daColuna.map((x) => casa(x, rodada))}</ol>
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  return (
    <div className="desenho" role="group" aria-label={fase.grupos > 1 ? nomeDoGrupo(grupo) : fase.nome}>
      {fase.grupos > 1 && <h2 className="grupo-da-chave">{nomeDoGrupo(grupo)}</h2>}
      <div className="ramos">{colunas('superior', 'Chave superior')}{colunas('inferior', 'Chave inferior')}</div>
      {final.length > 0 && <div className={`coluna solta${!dupla && casas.length > 1 ? ' entra' : ''}`}><h3>Final</h3><ol>{final.map((x) => casa(x, 'Final'))}</ol></div>}
    </div>
  )
}

function CasaDaSerie({ carreira: c, casa, rodada, atual, abrir }: { carreira: Carreira; casa: Casa; rodada: string; atual: boolean; abrir: Abrir }) {
  const { serie } = casa
  const r = serie?.resultado
  const time = (id: string | null) => c.mundo.times.find((x) => x.id === id)
  const lados = (['a', 'b'] as const).map((e) => ({ e, time: time(casa[e]) }))
  const conteudo = lados.map(({ e, time: x }) => (
    <span key={e} className={`${r && r.vencedor !== e ? 'perdeu' : ''}${x?.id === c.timeId ? ' eu' : ''}`}>
      {x ? (r ? <><Escudo time={x} /><i>{x.nome}</i></> : <LinkTime time={x}><Escudo time={x} /><i>{x.nome}</i></LinkTime>) : <i className="indefinido">A definir</i>}{r && <b>{r.placar[e]}</b>}
    </span>
  ))
  return (
    <li className="casa" data-atual={atual || undefined}>
      {serie && r
        ? <button aria-label={`${rodada}: ${lados.map(({ e, time: x }) => `${x!.nome} ${r.placar[e]}`).join(', ')}`} onClick={() => abrir(serie)}>{conteudo}</button>
        : <div title={serie && nomeDoDia(serie.dia)}>{conteudo}</div>}
    </li>
  )
}
