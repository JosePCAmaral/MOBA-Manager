import type { Acao, Dia } from '../../dia/dia'
import type { EscolhaInicial } from '../../motor/serie'
import type { Lado } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { Voltar } from '../comum/Voltar'
import { MapaIlustrado } from '../partida/MapaIlustrado'
import './draft.css'

const LADOS: [Lado, string, recorte: string][] = [['azul', 'Lado azul', '0 252 250 200'], ['vermelho', 'Lado vermelho', '150 0 250 200']]
const ORDENS: ['primeiro' | 'segundo', string][] = [['primeiro', 'Escolher primeiro'], ['segundo', 'Escolher depois']]

export function Lados({ dia, enviar, pausar }: { dia: Dia; enviar: (a: Acao) => void; pausar: () => void }) {
  const { config, placar, jogos } = dia.serie
  const time = (id: string) => config.mundo.times.find((t) => t.id === id)!
  const [meu, rival] = [time(dia.preparo.meuTime), time(dia.preparo.rival)]
  const r = dia.escolhaRival
  const jaDecidiu = !r ? null
    : r.tipo === 'lado' ? `${rival.nome} ficou com o lado ${r.lado}.`
    : `${rival.nome} vai escolher ${r.ordem === 'primeiro' ? 'primeiro' : 'depois'} no draft.`
  const motivo = jogos.length === 0
    ? (r ? 'O sorteio deu a preferência ao rival.' : 'Você ganhou o sorteio.')
    : (r ? 'O rival perdeu o último jogo e teve a preferência.' : 'Você perdeu o último jogo e tem a preferência.')
  const enviarEscolha = (escolha: EscolhaInicial) => enviar({ tipo: 'lados', escolha })
  return (
    <main className="tela lados">
      <Palco />
      <Voltar voltar={pausar} nome="Sair da série" />
      <header>
        <Escudo time={meu} /><p><b>{placar.a} a {placar.b}</b>Jogo {jogos.length + 1} de até {config.melhorDe}</p><Escudo time={rival} />
      </header>
      <h1>{!r ? 'Escolha o lado ou a ordem do draft' : r.tipo === 'lado' ? 'Escolha a ordem do draft' : 'Escolha o seu lado'}</h1>
      <p>{motivo} {jaDecidiu ?? 'O outro time decide o que sobrar.'}</p>
      <div className="escolhas">
        {r?.tipo !== 'lado' && LADOS.map(([lado, texto, recorte]) => (
          <button key={lado} className={lado} onClick={() => enviarEscolha({ tipo: 'lado', lado })}>
            <svg viewBox={recorte} preserveAspectRatio={lado === 'azul' ? 'xMinYMax slice' : 'xMaxYMin slice'} aria-hidden="true"><MapaIlustrado /></svg>
            <span>{texto}</span>
          </button>
        ))}
        {r?.tipo !== 'ordem' && (
          <div className="ordens">
            {ORDENS.map(([ordem, texto], i) => (
              <button key={ordem} onClick={() => enviarEscolha({ tipo: 'ordem', ordem })}><i aria-hidden="true">{i + 1}</i>{texto}</button>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
