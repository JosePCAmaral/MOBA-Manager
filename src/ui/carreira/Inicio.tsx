import { useMemo, type ReactNode } from 'react'
import type { Dia } from '../../dia/dia'
import { calcularOver } from '../../motor/jogador'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import { minhaSerieDeHoje, proximaSerie, type Carreira, type MinhaSerie } from '../../mundo/carreira'
import { estadoDaFase, minhaFase, tabelaDaFase } from '../../mundo/consultas'
import { configDaSerie, seriesDoDia } from '../../mundo/temporada'
import { escalarNaCarreira } from '../../mundo/vestiario'
import type { Mundo, Time } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, DIAS, DIAS_CURTOS, nomeDoDia } from '../nomes'
import { LinkTime } from '../time/LinkTime'
import { LinhaDeSerie } from './Placares'
import { Avisos, type Destino } from './Semana'

const timeDe = (mundo: Mundo, id: string) => mundo.times.find((t) => t.id === id)!

export function Inicio({ carreira: c, serie, erro, menu, avancar, jogar, continuar, ir }: {
  carreira: Carreira; serie: Dia | null; erro: 'avanco' | 'resultado' | null; menu: ReactNode
  avancar: () => void; jogar: () => void; continuar: () => void; ir: (d: Destino) => void
}) {
  const hoje = minhaSerieDeHoje(c)
  const proxima = useMemo(() => proximaSerie(c), [c])
  useTelaNova(`${c.dia} ${hoje?.serieId}`)
  const periodo = c.mundo.calendario.find((p) => c.dia < p.fim * DIAS_DA_SEMANA && c.dia >= (p.inicio - 1) * DIAS_DA_SEMANA)
  const time = timeDe(c.mundo, c.timeId)
  return (
    <main className="tela inicio">
      <Palco />
      {menu}
      <header>
        <LinkTime time={time}><Escudo time={time} /></LinkTime>
        <div><h1>{nomeDoDia(c.dia)}</h1><p>Temporada {c.temporada.numero}{periodo && `, ${periodo.nome}`}</p></div>
        <button className="caixa-do-time" onClick={() => ir('financas')}><small>Caixa</small> <b>{dinheiro(c.mercado.caixa[c.timeId]!)}</b></button>
        <Avisos carreira={c} ir={ir} />
        <p className="quem"><b>{c.manager}</b>{time.nome}</p>
      </header>
      <Cartaz carreira={c} proxima={proxima} />
      <Resumo carreira={c} />
      <footer>
        <Semana carreira={c} />
        {serie ? <button className="principal" onClick={continuar}>{serie.fase === 'fim' ? 'Ver resultado' : 'Continuar série'}</button>
          : hoje ? <button className="principal" onClick={jogar}>Jogar</button>
          : <button className="principal" onClick={avancar}>Avançar</button>}
      </footer>
      {erro && <p className="aviso" role="alert">{
        erro === 'avanco' ? 'A simulação falhou e parou neste dia. Toque em Avançar para tentar de novo.'
        : 'O resultado da série não entrou na carreira. Ele continua guardado: abra o resultado para tentar de novo.'
      }</p>}
    </main>
  )
}

function quando(faltam: number, dia: number): string {
  if (faltam === 0) return 'Hoje'
  if (faltam === 1) return 'Amanhã'
  return faltam < DIAS_DA_SEMANA ? `Em ${faltam} dias, ${DIAS[dia % DIAS_DA_SEMANA]}` : nomeDoDia(dia)
}

/** O cartaz da próxima série, com o melhor jogador de cada time nas cores do clube. */
function Cartaz({ carreira: c, proxima }: { carreira: Carreira; proxima: MinhaSerie | null }) {
  if (!proxima) {
    return (
      <section className="cartaz vazio" aria-label="Próxima série">
        <Escudo time={timeDe(c.mundo, c.timeId)} />
        <h2>Nenhuma série marcada</h2>
        <p>Avance os dias para acompanhar a temporada. O jogo para quando o seu time tiver partida.</p>
      </section>
    )
  }
  const { serie } = proxima
  const competicao = c.mundo.competicoes.find((x) => x.id === proxima.competicaoId)!
  const fase = competicao.fases.find((f) => f.id === proxima.faseId)!
  const { melhorDe } = configDaSerie(c.mundo, c.temporada, proxima)
  const rival = serie.a === c.timeId ? serie.b : serie.a
  return (
    <section className="cartaz" aria-label="Próxima série">
      <Metade carreira={c} time={timeDe(c.mundo, c.timeId)} />
      <Metade carreira={c} time={timeDe(c.mundo, rival)} />
      <p className="evento"><b>{competicao.nome}</b>{fase.nome}</p>
      <p className="formato"><b>MD{melhorDe}</b></p>
      <p className="quando">{quando(serie.dia - c.dia, serie.dia)}</p>
    </section>
  )
}

function Metade({ carreira: c, time }: { carreira: Carreira; time: Time }) {
  const astro = useMemo(() => Object.values(escalarNaCarreira(c, time.id).jogadores).reduce((x, y) => (calcularOver(y) > calcularOver(x) ? y : x)), [c, time])
  return (
    <div className="metade" style={{ '--cor': time.cor1 } as React.CSSProperties}>
      <Rosto id={astro.id} cor={time.cor1} cor2={time.cor2} />
      <LinkTime time={time}><Escudo time={time} /><strong>{time.nome}</strong></LinkTime>
    </div>
  )
}

const LINHAS = 6
/** A parte da lista que mostra o meu lugar, sem passar das pontas. */
function janela<T>(lista: T[], meu: number, quantos: number): { itens: T[]; de: number } {
  const de = Math.max(0, Math.min(meu - Math.floor(quantos / 2), lista.length - quantos))
  return { itens: lista.slice(de, de + quantos), de }
}

/** A fase em que estou: a tabela ou, em uma chave, as séries mais próximas de hoje. */
function Resumo({ carreira: c }: { carreira: Carreira }) {
  const minha = useMemo(() => minhaFase(c), [c])
  const grupo = useMemo(() => (minha ? tabelaDaFase(c.mundo, c.temporada, minha)?.find((g) => g.some((l) => l.timeId === c.timeId)) : undefined), [c, minha])
  if (!minha) {
    return <section className="painel-resumo" aria-label="Sua competição"><header><h2>Sua competição</h2></header><p>Seu time ainda não jogou nesta temporada.</p></section>
  }
  const competicao = c.mundo.competicoes.find((x) => x.id === minha.competicaoId)!
  const fase = competicao.fases.find((f) => f.id === minha.faseId)!
  const cabeca = <header><h2>{competicao.nome}</h2><p>{fase.nome}</p></header>
  if (grupo) {
    // Antes do primeiro jogo, a ordem é só um sorteio.
    const comecou = grupo.some((l) => l.vitorias + l.derrotas > 0)
    const { itens, de } = janela(grupo, grupo.findIndex((l) => l.timeId === c.timeId), LINHAS)
    return (
      <section className="painel-resumo" aria-label="Sua competição">
        {cabeca}
        <table>
          <colgroup><col className="posto" /><col /><col className="campanha-do-time" /><col className="saldo" /></colgroup>
          <thead className="oculto"><tr><th>Lugar</th><th>Time</th><th>Vitórias e derrotas</th><th>Saldo de jogos</th></tr></thead>
          <tbody>
            {itens.map((l, i) => {
              const [t, saldo] = [timeDe(c.mundo, l.timeId), l.jogosGanhos - l.jogosPerdidos]
              return (
                <tr key={l.timeId} className={l.timeId === c.timeId ? 'eu' : ''}>
                  <td>{comecou ? `${de + i + 1}º` : '–'}</td><td><span><LinkTime time={t}><Escudo time={t} />{t.nome}</LinkTime></span></td><td>{l.vitorias}-{l.derrotas}</td><td>{saldo > 0 ? `+${saldo}` : saldo}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    )
  }
  const series = [...estadoDaFase(c.temporada, minha)!.series].sort((x, y) => x.dia - y.dia)
  const primeira = series.findIndex((s) => !s.resultado)
  const { itens } = janela(series, primeira < 0 ? series.length - 1 : primeira, LINHAS - 1)
  return (
    <section className="painel-resumo" aria-label="Sua competição">
      {cabeca}
      <ol>{itens.map((s) => <LinhaDeSerie key={s.id} mundo={c.mundo} serie={s} eu={c.timeId} dia={DIAS_CURTOS[s.dia % DIAS_DA_SEMANA]!} />)}</ol>
    </section>
  )
}

/** Os sete dias da semana atual, com as minhas séries. */
function Semana({ carreira: c }: { carreira: Carreira }) {
  const segunda = c.dia - (c.dia % DIAS_DA_SEMANA)
  return (
    <ol className="semana" aria-label="Sua semana">
      {DIAS_CURTOS.map((nome, i) => {
        const dia = segunda + i
        const minha = seriesDoDia(c.temporada, dia).find(({ serie: s }) => s.a === c.timeId || s.b === c.timeId)?.serie
        const [eu, ele] = minha?.a === c.timeId ? (['a', 'b'] as const) : (['b', 'a'] as const)
        const r = minha?.resultado
        const rival = minha && timeDe(c.mundo, minha[ele])
        return (
          <li key={nome} className={dia === c.dia ? 'hoje' : dia < c.dia ? 'passado' : ''} aria-current={dia === c.dia ? 'date' : undefined}
            aria-label={`${DIAS[i]}${rival ? `, contra ${rival.nome}${r ? `, ${r.placar[eu]} a ${r.placar[ele]}` : ''}` : ', sem jogo'}`}>
            <small>{nome}</small>
            {rival && <Escudo time={rival} />}
            {r && <b className={r.vencedor === eu ? 'ganhou' : 'perdeu'}>{r.placar[eu]}-{r.placar[ele]}</b>}
          </li>
        )
      })}
    </ol>
  )
}
