import { useMemo, useState } from 'react'
import { SOLOQ } from '../../motor/constantes'
import type { Jovem } from '../../mundo/base'
import type { Carreira } from '../../mundo/carreira'
import { estimativa, observar, rankingDaSoloQ } from '../../mundo/soloq'
import { POSICOES, type Posicao } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { faixaEmTexto, kdaEmTexto, NOME_POSICAO, vitoriasEmTexto } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { FichaJovem } from './FichaJovem'

/** Os campeões que o jovem mais joga na soloQ, do mais ao menos. */
export const campeoesDaSoloQ = (c: Carreira, j: Jovem) => Object.entries(j.soloq.campeoes).flatMap(([id, n]) => {
  const campeao = c.mundo.campeoes.find((x) => x.id === id)
  return campeao ? [{ campeao, ...n }] : []
}).sort((a, b) => b.jogos - a.jogos || (a.campeao.id < b.campeao.id ? -1 : 1))

const NA_LINHA = 3

/** O ranking da minha região. Os jovens da minha base aparecem com a marca do time. */
export function SoloQ(p: PropsDoTime) {
  const { carreira: c, mudar } = p
  const [posicao, setPosicao] = useState<Posicao | 'todas'>('todas')
  const [aberto, setAberto] = useState<string | null>(null)
  const time = c.mundo.times.find((t) => t.id === c.timeId)!
  const { regiaoId } = c.mundo.ligas.find((l) => l.id === time.ligaId)!
  const { observando } = c.base!
  const lista = useMemo(() => rankingDaSoloQ(c, posicao === 'todas' ? { regiaoId } : { regiaoId, posicao }), [c, regiaoId, posicao])
  const cheio = observando.length >= SOLOQ.observar.maximo
  const acao = (j: Jovem) => {
    if (j.categoria !== 'soloq') return <span className="do-meu-time"><Escudo time={time} />{j.categoria === 'academy' ? 'Academy' : 'Trainee'}</span>
    if (j.observado >= 1) return <span>Observado</span>
    if (observando.includes(j.id)) return <button className="parar" aria-label={`Parar de observar ${j.nick}`} onClick={() => mudar((x) => observar(x, j.id, false), false)}>Parar</button>
    // Sem lugar, a ficha explica.
    return <button aria-label={`Observar ${j.nick}`} onClick={() => (cheio ? setAberto(j.id) : mudar((x) => observar(x, j.id, true), false))}>Observar</button>
  }
  return (
    <div className="soloq">
      <div className="filtro-da-soloq">
        <Grupo nome="Posição" valor={posicao} opcoes={[['todas', 'Todas'], ...POSICOES.map((x) => [x, NOME_POSICAO[x]] as const)]} mudar={setPosicao} />
        <p>Olheiro: {observando.length} de {SOLOQ.observar.maximo} observando</p>
      </div>
      <div className="rolar quadro-da-soloq">
        {lista.length === 0 ? <p>Nenhum talento na soloQ da sua região.</p> : (
          <table className="ranking" aria-label="Ranking da soloQ">
            <colgroup><col className="r-lugar" /><col /><col className="r-curta" /><col className="r-media" /><col className="r-curta" /><col className="r-media" /><col className="r-curta" /><col className="r-campeoes" /><col className="r-faixa" /><col className="r-faixa" /><col className="r-acao" /></colgroup>
            <thead><tr><th><span className="oculto">Lugar</span></th><th>Jogador</th><th>Idade</th><th>Pontos</th><th>Jogos</th><th>Vitórias</th><th>KDA</th><th>Campeões</th><th>Over</th><th>Potencial</th><th><span className="oculto">Olheiro</span></th></tr></thead>
            <tbody>
              {lista.map(({ jovem: j, lugar }) => {
                const { over, potencial } = estimativa(c, j)
                const campeoes = campeoesDaSoloQ(c, j).slice(0, NA_LINHA)
                return (
                  <tr key={j.id} className={j.categoria === 'soloq' ? '' : 'eu'}>
                    <td>{lugar}</td>
                    <th scope="row"><button onClick={() => setAberto(j.id)}><span className="oculto">{j.nick}, </span><span aria-hidden="true">{j.nick}</span><small>{NOME_POSICAO[j.posicao]}</small></button></th>
                    <td>{j.idade}</td><td>{j.soloq.pontos.toLocaleString('pt-BR')}</td><td>{j.soloq.jogos}</td><td>{vitoriasEmTexto(j.soloq)}</td><td>{kdaEmTexto(j.soloq)}</td>
                    <td><span className="tres-campeoes">{campeoes.map(({ campeao }) => <RetratoCampeao key={campeao.id} campeao={campeao} forma="circulo" />)}</span><span className="oculto">{campeoes.map((x) => x.campeao.nome).join(', ')}</span></td>
                    <td>{faixaEmTexto(over)}</td><td>{faixaEmTexto(potencial)}</td><td>{acao(j)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {aberto && c.base!.jovens.some((j) => j.id === aberto) && <FichaJovem {...p} jovemId={aberto} fechar={() => setAberto(null)} />}
    </div>
  )
}
