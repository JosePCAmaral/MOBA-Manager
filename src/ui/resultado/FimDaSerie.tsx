import type { Dia } from '../../dia/dia'
import { vencedorDaSerie } from '../../motor/serie'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import type { SaidasDaSerie } from './Resultado'

/** O placar final e cada jogo da série. */
export function FimDaSerie({ dia, voltar, sair, textoSair, jogarDeNovo }: { dia: Dia; voltar: () => void } & Pick<SaidasDaSerie, 'sair' | 'textoSair' | 'jogarDeNovo'>) {
  const { serie, preparo } = dia
  const time = (e: 'a' | 'b') => serie.config.mundo.times.find((t) => t.id === (e === 'a' ? preparo.meuTime : preparo.rival))!
  const campeao = vencedorDaSerie(serie)!
  return (
    <main className="tela fim-serie" data-resultado>
      <Palco />
      <header>
        <span className="brilho"><Escudo time={time(campeao)} /></span>
        <div>
          <h1>{time(campeao).nome} venceu a série</h1>
          <p>{time('a').nome} <b>{serie.placar.a} a {serie.placar.b}</b> {time('b').nome}</p>
        </div>
      </header>
      <ol aria-label="Jogos da série">
        {serie.jogos.map((j, i) => (
          <li key={i} className={j.vencedor === 'a' ? 'ganho' : 'perdido'}>
            <small>Jogo {i + 1}</small>
            <Escudo time={time(j.vencedor)} />
            <strong>{j.vencedor === 'a' ? 'Vitória' : 'Derrota'}</strong>
            <span>{j.abates.a} a {j.abates.b} em abates</span>
            <span>{j.minutos} min</span>
          </li>
        ))}
      </ol>
      <footer>
        <button onClick={voltar}>Ver o último jogo</button>
        <button className={jogarDeNovo ? '' : 'principal'} onClick={sair}>{textoSair}</button>
        {jogarDeNovo && <button className="principal" onClick={jogarDeNovo}>Jogar de novo</button>}
      </footer>
    </main>
  )
}
