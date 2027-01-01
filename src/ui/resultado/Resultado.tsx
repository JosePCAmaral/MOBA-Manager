import { useEffect, useMemo, useState } from 'react'
import { meuLado, type Acao, type Dia } from '../../dia/dia'
import { Escudo } from '../comum/Escudo'
import { Modos, type ModosDoJogo } from '../comum/Modos'
import { Palco } from '../comum/Palco'
import { Voltar } from '../comum/Voltar'
import { montarResultado } from '../confrontar'
import { JogadoresDoJogo, OuroDoJogo, ResumoDoJogo } from './DetalheJogo'
import { FimDaSerie } from './FimDaSerie'
import { Trocas } from './Trocas'

const ABAS = ['Resumo', 'Ouro', 'Jogadores'] as const

export interface SaidasDaSerie {
  /** O fim da série já foi visto: não precisa mais ser guardada. */
  concluir: () => void
  /** Sai no meio: a série continua guardada. */
  pausar: () => void
  /** Depois do placar final. */
  sair: () => void
  textoSair: string
  /** Só no amistoso. */
  jogarDeNovo?: () => void
}

/** O jogo que acabou de terminar e o caminho para o próximo ou para o fim da série. */
export function Resultado({ dia, enviar, concluir, pausar, ...fim }: { dia: Dia; enviar: (a: Acao) => void } & SaidasDaSerie) {
  const { mundo, melhorDe } = dia.serie.config
  const { a, b } = dia.serie.placar
  const acabou = dia.fase === 'fim'
  const [aba, setAba] = useState<(typeof ABAS)[number]>('Resumo')
  const [modos, setModos] = useState<ModosDoJogo>({ modoDraft: dia.modoDraft, modoPartida: dia.modoPartida })
  const [serie, setSerie] = useState(false)
  const r = useMemo(() => montarResultado(dia.partida!, dia.draft!.bans), [dia])
  useEffect(() => { if (acabou) concluir() }, [])

  if (serie) return <FimDaSerie dia={dia} voltar={() => setSerie(false)} {...fim} />
  const time = (id: string) => mundo.times.find((t) => t.id === id)!
  const [meu, rival] = [time(dia.preparo.meuTime), time(dia.preparo.rival)]
  return (
    <main className="tela pos-jogo" data-resultado>
      <Palco luz={r.vencedor} />
      <header>
        <div className="placar-serie" role="group" aria-label={`Série: ${meu.nome} ${a}, ${rival.nome} ${b}`}>
          <Escudo time={meu} /><b>{a} a {b}</b><Escudo time={rival} />
          <span>Jogo {a + b}<br />MD{melhorDe}</span>
        </div>
        <div className="abas-jogo" role="tablist" aria-label="Detalhes do jogo">
          {ABAS.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}</button>)}
        </div>
      </header>
      <section className="conteudo" role="tabpanel" aria-label={aba}>
        {aba === 'Resumo' && <ResumoDoJogo r={r} mundo={mundo} eu={meuLado(dia)} />}
        {aba === 'Ouro' && <OuroDoJogo r={r} mundo={mundo} />}
        {aba === 'Jogadores' && <JogadoresDoJogo r={r} mundo={mundo} />}
      </section>
      <footer>
        {acabou
          ? <button className="principal" onClick={() => setSerie(true)}>Ver a série</button>
          : <>
              <Voltar voltar={pausar} nome="Sair da série" />
              {dia.serie.config.escalacoes.a.reservas.length > 0 && <Trocas dia={dia} enviar={enviar} oficial={!fim.jogarDeNovo} />}
              <Modos modos={modos} mudar={(m) => setModos((antes) => ({ ...antes, ...m }))} />
              <button className="principal" onClick={() => enviar({ tipo: 'proximoJogo', ...modos })}>Próximo jogo</button>
            </>}
      </footer>
    </main>
  )
}
