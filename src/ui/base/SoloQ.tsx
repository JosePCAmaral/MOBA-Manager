import { useMemo, useState } from 'react'
import { calcularOver } from '../../motor/jogador'
import { qualidadeDaStaff } from '../../motor/escalar'
import { SOLOQ } from '../../motor/constantes'
import type { Jovem, NumerosSoloQ } from '../../mundo/base'
import type { Carreira } from '../../mundo/carreira'
import { estimativa, observar, rankingDaSoloQ } from '../../mundo/soloq'
import { faixaPotencial } from '../../mundo/staff'
import { POSICOES, type Posicao } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { faixaEmTexto, kdaEmTexto, NOME_POSICAO, vitoriasEmTexto } from '../nomes'
import { Negociacao } from '../mercado/Negociacao'
import '../mercado/mercado.css'
import { FichaJogador } from '../time/FichaJogador'
import type { PropsDoTime } from '../time/Time'
import { FichaJovem } from './FichaJovem'

/** Os campeões que o jogador mais joga na soloQ, do mais ao menos. */
export const campeoesDaSoloQ = (c: Carreira, { soloq }: { soloq: NumerosSoloQ }) => Object.entries(soloq.campeoes).flatMap(([id, n]) => {
  const campeao = c.mundo.campeoes.find((x) => x.id === id)
  return campeao ? [{ campeao, ...n }] : []
}).sort((a, b) => b.jogos - a.jogos || (a.campeao.id < b.campeao.id ? -1 : 1))

const NA_LINHA = 3

type Quem = 'todos' | 'jovens' | 'profissionais'

/** O ranking da minha região: talentos, os jovens da minha base e os jogadores da liga principal. Quem é do meu time fica marcado. */
export function SoloQ(p: PropsDoTime) {
  const { carreira: c, mudar } = p
  const [posicao, setPosicao] = useState<Posicao | 'todas'>('todas')
  const [quem, setQuem] = useState<Quem>('todos')
  const [aberto, setAberto] = useState<string | null>(null)
  const time = c.mundo.times.find((t) => t.id === c.timeId)!
  const { regiaoId } = c.mundo.ligas.find((l) => l.id === time.ligaId)!
  const { observando } = c.base!
  const lista = useMemo(() => rankingDaSoloQ(c, { regiaoId, quem, ...(posicao !== 'todas' && { posicao }) }), [c, regiaoId, posicao, quem])
  const times = useMemo(() => new Map(c.mundo.times.map((t) => [t.id, t])), [c.mundo.times])
  const olheiro = qualidadeDaStaff(c.mundo, c.timeId, 'olheiro')
  const jogadorAberto = c.mundo.jogadores.find((j) => j.id === aberto)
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
        <select aria-label="Quem aparece" value={quem} onChange={(e) => setQuem(e.target.value as Quem)}><option value="todos">Todos</option><option value="jovens">Talentos</option><option value="profissionais">Profissionais</option></select>
        <p>Olheiro: {observando.length} de {SOLOQ.observar.maximo} observando</p>
      </div>
      <div className="rolar quadro-da-soloq">
        {lista.length === 0 ? <p>Ninguém na soloQ da sua região.</p> : (
          <table className="ranking" aria-label="Ranking da soloQ">
            <colgroup><col className="r-lugar" /><col /><col className="r-curta" /><col className="r-media" /><col className="r-curta" /><col className="r-media" /><col className="r-curta" /><col className="r-campeoes" /><col className="r-faixa" /><col className="r-faixa" /><col className="r-acao" /></colgroup>
            <thead><tr><th><span className="oculto">Lugar</span></th><th>Jogador</th><th>Idade</th><th>Pontos</th><th>Jogos</th><th>Vitórias</th><th>KDA</th><th>Campeões</th><th>Over</th><th>Potencial</th><th><span className="oculto">Olheiro</span></th></tr></thead>
            <tbody>
              {lista.map(({ jogador: j, jovem, soloq, lugar }) => {
                const over = calcularOver(j)
                const faixas = jovem ? estimativa(c, jovem) : { over: { de: over, ate: over }, potencial: faixaPotencial(j, olheiro) }
                const campeoes = campeoesDaSoloQ(c, { soloq }).slice(0, NA_LINHA)
                const time = times.get(j.timeId)
                return (
                  <tr key={j.id} className={j.timeId === c.timeId ? 'eu' : ''}>
                    <td>{lugar}</td>
                    <th scope="row"><button onClick={() => setAberto(j.id)}><span className="oculto">{j.nick}, </span><span aria-hidden="true">{j.nick}</span><small>{NOME_POSICAO[j.posicao]}</small></button></th>
                    <td>{j.idade}</td><td>{soloq.pontos.toLocaleString('pt-BR')}</td><td>{soloq.jogos}</td><td>{vitoriasEmTexto(soloq)}</td><td>{kdaEmTexto(soloq)}</td>
                    <td><span className="tres-campeoes">{campeoes.map(({ campeao }) => <RetratoCampeao key={campeao.id} campeao={campeao} forma="circulo" />)}</span><span className="oculto">{campeoes.map((x) => x.campeao.nome).join(', ')}</span></td>
                    <td>{faixaEmTexto(faixas.over)}</td><td>{faixaEmTexto(faixas.potencial)}</td><td>{jovem ? acao(jovem) : <span className="do-meu-time"><Escudo time={time!} /><abbr title={time!.nome}>{time!.sigla}</abbr></span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {aberto && c.base!.jovens.some((j) => j.id === aberto) && <FichaJovem {...p} jovemId={aberto} fechar={() => setAberto(null)} />}
      {jogadorAberto && (jogadorAberto.timeId === c.timeId
        ? <FichaJogador {...p} jogadorId={jogadorAberto.id} fechar={() => setAberto(null)} />
        : <Negociacao {...p} jogadorId={jogadorAberto.id} fechar={() => setAberto(null)} />)}
    </div>
  )
}
