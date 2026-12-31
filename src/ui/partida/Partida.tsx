import { useEffect, useState } from 'react'
import { fimDoTrecho, horarios, montarCena, type Cena } from '../../dia/cena'
import { meuLado, type Acao, type Dia } from '../../dia/dia'
import { apresentar, desfecho, emMil } from '../../dia/textos'
import { ROTAS, type EstadoPartida, type EventoPartida } from '../../motor/estado'
import type { Lado, Time } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { Voltar } from '../comum/Voltar'
import { useVisivel } from '../comum/useVisivel'
import { ESTILOS } from '../nomes'
import { Resultado, type SaidasDaSerie } from '../resultado/Resultado'
import { Decisao, Fala } from './Decisao'
import { COR_LADO, Mapa, useMovimentoReduzido } from './Mapa'
import { Batedor, Dragao, Torre } from './MapaIlustrado'
import './partida.css'
import { useReproducao } from './useReproducao'

const LADOS: Lado[] = ['azul', 'vermelho']
const VELOCIDADES: [number, string][] = [[1, '1x'], [2, '2x'], [4, '4x']]
const FALAS = 6
/** Tempo real mínimo para ler as escolhas dos times, mesmo em 4x. */
const LEITURA = 4000

export function Partida({ dia, enviar, ...saidas }: { dia: Dia; enviar: (a: Acao) => void } & SaidasDaSerie) {
  // Quem retoma já no resultado, ou escolheu ver só o resultado, não passa pelo mapa.
  const [resultado, setResultado] = useState(dia.fase !== 'partida')
  if (resultado) return <Resultado dia={dia} enviar={enviar} {...saidas} />
  return <AoVivo dia={dia} enviar={enviar} pausar={saidas.pausar} verResultado={() => setResultado(true)} />
}

function AoVivo({ dia, enviar, pausar, verResultado }: { dia: Dia; enviar: (a: Acao) => void; pausar: () => void; verResultado: () => void }) {
  const partida = dia.partida!
  const jogada = dia.modoPartida === 'jogada'
  const [velocidade, setVelocidade] = useState(jogada ? 4 : 1)
  const [pausado, setPausado] = useState(false)
  const [estilo, setEstilo] = useState(dia.preparo.estilo)
  const visivel = useVisivel()
  const reduzido = useMovimentoReduzido()
  const fim = fimDoTrecho(partida)
  // Quem retoma no meio volta para logo depois da última decisão.
  const [inicio] = useState(() => (partida.totalDecisoes === 0 ? 0 : partida.ultimaDecisao + 0.5))
  const { tempo, pular } = useReproducao({ inicio, fim, velocidade, pausado: pausado || !visivel })

  const naDecisao = partida.pendente !== null && tempo >= fim
  const acabou = partida.vencedor !== null && tempo >= fim
  useEffect(() => {
    if (naDecisao && !jogada && !pausado && visivel) enviar({ tipo: 'decidirPeloEstilo', estilo })
  })

  // Na partida jogada, sair antes do fim entrega ao time as decisões que faltam. Por isso pede um segundo toque.
  const [saindo, setSaindo] = useState(false)
  useEffect(() => setSaindo(false), [partida.decisoes.length])
  useTelaNova(`${naDecisao && jogada} ${acabou} ${saindo}`)
  function irAoResultado() {
    if (dia.fase === 'partida') {
      if (jogada && !saindo) return setSaindo(true)
      enviar({ tipo: 'irAoFim', estilo })
    }
    verResultado()
  }

  const cena = montarCena(partida, tempo)
  // Com menos movimento, as peças trocam de lugar de tempos em tempos, em vez de deslizar.
  if (reduzido) cena.marcadores = montarCena(partida, Math.floor(tempo * 4) / 4).marcadores
  const eu = meuLado(dia)
  const time = (l: Lado) => partida.config.mundo.times.find((t) => t.id === partida.config.escalacoes[l].timeId)!
  const vistos = quantosVistos(partida, tempo)
  const momento = naDecisao && jogada ? apresentar(partida.pendente!, partida, eu) : null

  return (
    <main className="tela partida">
      <Palco />
      <div className="quadro">
        <Mapa partida={partida} cena={cena} tempo={tempo} />
        <Voltar voltar={pausar} nome="Sair da série" />
        {momento
          ? <Fala fala={momento.fala} time={time(eu)} jogador={partida.config.mundo.jogadores.find((j) => j.id === momento.fala.jogadorId)!} />
          : <Escolhas key={partida.decisoes.length} partida={partida} tempo={tempo} time={time} />}
      </div>
      <section className="lateral">
        <Placar cena={cena} time={time} eu={eu} />
        {momento
          ? <Decisao decisao={partida.pendente!} titulo={momento.titulo} lado={eu} escolher={(opcaoId) => enviar({ tipo: 'decidir', opcaoId })} />
          : <Narracao eventos={partida.eventos} vistos={vistos} />}
        {acabou ? (
          <div className="desfecho">
            <strong>{time(partida.vencedor!).nome} venceu</strong>
            <button className="principal" onClick={verResultado}>Ver resultado</button>
          </div>
        ) : !momento && (
          <div className="controles">
            {jogada
              ? <button className="longo" onClick={pular}>{partida.pendente ? 'Pular até a decisão' : 'Pular até o fim'}</button>
              : <Grupo nome="Estilo do time" valor={estilo} opcoes={ESTILOS} mudar={setEstilo} />}
            <button className="pausa" aria-label={pausado ? 'Continuar' : 'Pausar'} onClick={() => setPausado(!pausado)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={pausado ? 'M7 4 20 12 7 20Z' : 'M6 4h4v16H6ZM14 4h4v16h-4Z'} fill="currentColor" /></svg>
            </button>
            <Grupo nome="Velocidade" valor={velocidade} opcoes={VELOCIDADES} mudar={setVelocidade} />
            <button className="longo" onClick={irAoResultado}>{saindo ? 'Simular o resto?' : 'Ir para o resultado'}</button>
          </div>
        )}
      </section>
    </main>
  )
}

function quantosVistos(e: EstadoPartida, tempo: number): number {
  const h = horarios(e)
  let n = 0
  while (n < h.length && h[n]! <= tempo) n++
  return n
}

function Placar({ cena, time, eu }: { cena: Cena; time: (l: Lado) => Time; eu: Lado }) {
  const { azul, vermelho } = cena.ouro
  const caidas = (l: Lado) => 9 - ROTAS.reduce((n, r) => n + cena.torres[l === 'azul' ? 'vermelho' : 'azul'][r], 0)
  // Cada mil de vantagem empurra a barra; ela nunca some de um dos lados.
  const parte = Math.min(92, Math.max(8, 50 + (azul - vermelho) / 250))
  return (
    <header className="placar-jogo">
      {LADOS.map((l) => (
        <div key={l} className={`time-jogo ${l}`} aria-label={`${time(l).nome}, lado ${l}`} role="group">
          <Escudo time={time(l)} />
          <span className="sigla">{time(l).sigla}{l === eu && <span className="voce">Você</span>}</span>
          <b aria-label={`${cena.abates[l]} abates`}>{cena.abates[l]}</b>
          <ul>
            <li aria-label={`${emMil(cena.ouro[l])} de ouro`}><i className="moeda" />{emMil(cena.ouro[l])}</li>
            <li aria-label={`${caidas(l)} torres derrubadas`}><svg viewBox="-12 -36 24 44" aria-hidden="true"><Torre cor="#8fa9b8" brilho="#fff" /></svg>{caidas(l)}</li>
            <li aria-label={`${cena.dragoes[l]} dragões`}><svg viewBox="-20 -18 40 38" aria-hidden="true"><Dragao /></svg>{cena.dragoes[l]}</li>
          </ul>
        </div>
      ))}
      <time role="timer">{cena.relogio}</time>
      <div className="barra-ouro" aria-hidden="true"><i style={{ width: `${parte}%` }} /></div>
    </header>
  )
}

const ICONES: Record<EventoPartida['tipo'], React.ReactNode> = {
  abate: <path d="M5 3 17 15M19 3 7 15M4 14l6 6M20 14l-6 6M4 20l3-3M20 20l-3-3" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" />,
  luta: <path d="M12 2l2.6 6L21 6l-3 5.500L22 16l-6.500-.5L14 22l-3-5.500L4.500 19 7 13 2 9.500l6.500-.5Z" fill="currentColor" />,
  torre: <g transform="translate(12 20) scale(.6)"><Torre cor="currentColor" brilho="#fff" /></g>,
  dragao: <g transform="translate(12 12) scale(.58)"><Dragao /></g>,
  batedor: <g transform="translate(12 12) scale(.56)"><Batedor /></g>,
  colosso: <g transform="translate(12 12) scale(.56)"><Batedor /></g>,
  decisao: <path d="M4 4h16v11h-8l-5 5v-5H4Z" fill="currentColor" />,
  execucao: <path d="M12 3 22 20H2ZM12 9v5M12 16.500v1.500" fill="none" stroke="currentColor" strokeWidth="2.400" />,
  fim: <path d="M3 18 2 6l6 5 4-8 4 8 6-5-1 12Z" fill="currentColor" />,
}

/** Os últimos acontecimentos, com o mais novo em cima. As escolhas aparecem sobre o mapa. */
function Narracao({ eventos, vistos }: { eventos: EventoPartida[]; vistos: number }) {
  const lista = eventos.slice(0, vistos).map((x, i) => ({ x, i })).filter(({ x }) => x.tipo !== 'decisao').slice(-FALAS).reverse()
  return (
    <ol className="narracao" role="log" aria-label="Narração" aria-relevant="additions">
      {lista.length === 0 && <li className="vazia">Os times saem das bases.</li>}
      {lista.map(({ x, i }) => (
        <li key={i} className={`${x.lado} ${x.tipo}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" style={{ color: COR_LADO[x.lado][1] }}>{ICONES[x.tipo]}</svg>
          <span>{x.texto}</span><small>{x.minuto}’</small>
        </li>
      ))}
    </ol>
  )
}

/** O que cada time escolheu na última decisão e o que ganhou com isso. */
function Escolhas({ partida, tempo, time }: { partida: EstadoPartida; tempo: number; time: (l: Lado) => Time }) {
  const [lida, setLida] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLida(true), LEITURA)
    return () => clearTimeout(t)
  }, [])
  const indice = partida.decisoes.length - 1
  const decisao = partida.decisoes[indice]
  if (!decisao || (lida && tempo >= decisao.minuto + 1)) return null
  // O resultado só aparece depois que tudo o que a jogada causou já passou no mapa.
  const h = horarios(partida)
  const resolvida = partida.eventos.every((x, i) => x.minuto !== decisao.minuto || h[i]! <= tempo)
  const ganhos = resolvida ? desfecho(partida, indice) : null
  return (
    <ul className="escolhas-jogo" aria-label="Escolhas dos times">
      {LADOS.map((l) => (
        <li key={l} className={l}>
          <b>{time(l).sigla}</b>{decisao.escolhas[l].texto}
          <small>{ganhos?.[l] ?? '…'}</small>
        </li>
      ))}
    </ul>
  )
}
