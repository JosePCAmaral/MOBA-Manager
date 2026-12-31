import type { Acao, Dia } from '../../dia/dia'
import type { EscolhaInicial } from '../../motor/serie'
import './draft.css'

const LADOS: [EscolhaInicial, string, string][] = [
  [{ tipo: 'lado', lado: 'azul' }, 'Lado azul', 'azul'],
  [{ tipo: 'lado', lado: 'vermelho' }, 'Lado vermelho', 'vermelho'],
]
const ORDENS: [EscolhaInicial, string, string][] = [
  [{ tipo: 'ordem', ordem: 'primeiro' }, 'Escolher primeiro', ''],
  [{ tipo: 'ordem', ordem: 'segundo' }, 'Escolher depois', ''],
]

export function Lados({ dia, enviar }: { dia: Dia; enviar: (a: Acao) => void }) {
  const { config, placar, jogos } = dia.serie
  const nome = (id: string) => config.mundo.times.find((t) => t.id === id)!.nome
  const rival = nome(dia.preparo.rival)
  const r = dia.escolhaRival
  const jaDecidiu = !r ? null
    : r.tipo === 'lado' ? `${rival} ficou com o lado ${r.lado}.`
    : `${rival} vai escolher ${r.ordem === 'primeiro' ? 'primeiro' : 'depois'} no draft.`
  const motivo = jogos.length === 0
    ? (r ? 'O sorteio deu a preferência ao rival.' : 'Você ganhou o sorteio.')
    : (r ? 'O rival perdeu o último jogo e teve a preferência.' : 'Você perdeu o último jogo e tem a preferência.')
  const opcoes = !r ? [...LADOS, ...ORDENS] : r.tipo === 'lado' ? ORDENS : LADOS
  return (
    <main className="tela lados">
      <p>{nome(dia.preparo.meuTime)} {placar.a} a {placar.b} {rival}, jogo {jogos.length + 1} de até {config.melhorDe}</p>
      <h1>{!r ? 'Escolha o lado ou a ordem do draft' : r.tipo === 'lado' ? 'Escolha a ordem do draft' : 'Escolha o seu lado'}</h1>
      <p>{motivo} {jaDecidiu ?? 'O outro time decide o que sobrar.'}</p>
      <div>
        {opcoes.map(([escolha, texto, cor]) => (
          <button key={texto} className={cor} onClick={() => enviar({ tipo: 'lados', escolha })}>{texto}</button>
        ))}
      </div>
    </main>
  )
}
