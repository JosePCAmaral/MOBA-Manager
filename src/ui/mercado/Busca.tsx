import { useMemo, useState, type ReactNode } from 'react'
import { calcularOver } from '../../motor/jogador'
import { buscar, type Filtros } from '../../mundo/negociar'
import { POSICOES, type Posicao } from '../../tipos'
import { dinheiro, NOME_POSICAO } from '../nomes'
import type { PropsDoTime } from '../time/Time'

const NA_TELA = 60
const IDADES = [18, 20, 22, 24, 26]
const OVERS = [60, 65, 70, 75, 80, 85, 90]
const PRECOS = [250_000, 500_000, 1e6, 2e6, 5e6, 1e7]

/** `alcance`: os livres e os jogadores da minha liga que o caixa cobre. */
interface Campos { texto: string; posicao: string; liga: string; idade: string; over: string; preco: string; situacao: 'alcance' | 'todos' | 'livre' | 'ultimoAno' }
const COMECO: Campos = { texto: '', posicao: '', liga: '', idade: '', over: '', preco: '', situacao: 'alcance' }

/** Todos os jogadores dos outros times e sem time. */
export function Busca({ carreira: c, abrir }: PropsDoTime & { abrir: (jogadorId: string) => void }) {
  const [x, setX] = useState(COMECO)
  // Ao escolher qualquer filtro, a busca passa a olhar o mundo inteiro.
  const mudar = (parte: Partial<Campos>) => setX((antes) => ({ ...antes, ...(antes.situacao === 'alcance' && { situacao: 'todos' }), ...parte }))
  const times = useMemo(() => new Map(c.mundo.times.map((t) => [t.id, t])), [c.mundo.times])
  const regioes = useMemo(() => new Map(c.mundo.regioes.map((r) => [r.id, r.nome])), [c.mundo.regioes])
  const lista = useMemo(() => {
    const { situacao } = x
    const filtros: Filtros = {
      texto: x.texto,
      ...(x.posicao && { posicao: x.posicao as Posicao }), ...(x.liga && { ligaId: x.liga }), ...(x.idade && { idadeMaxima: Number(x.idade) }),
      ...(x.over && { overMinimo: Number(x.over) }), ...(x.preco && { precoMaximo: Number(x.preco) }),
      ...(situacao === 'alcance' ? { precoMaximo: c.mercado.caixa[c.timeId]! } : situacao !== 'todos' && { situacao }),
    }
    const minhaLiga = times.get(c.timeId)!.ligaId
    return buscar(c, filtros).filter((r) => situacao !== 'alcance' || r.jogador.timeId === '' || times.get(r.jogador.timeId)?.ligaId === minhaLiga)
  }, [c, x, times])
  const filtro = (nome: string, campo: Exclude<keyof Campos, 'texto'>, opcoes: ReactNode) => (
    <select aria-label={nome} value={x[campo]} onChange={(e) => mudar({ [campo]: e.target.value })}>{opcoes}</select>
  )
  return (
    <div className="busca">
      <div className="filtros-do-mercado">
        <input type="search" aria-label="Nome" placeholder="Nome" autoComplete="off" value={x.texto} onChange={(e) => mudar({ texto: e.target.value })} />
        {filtro('Situação', 'situacao', <><option value="alcance">Ao alcance</option><option value="todos">Todos</option><option value="livre">Sem time</option><option value="ultimoAno">Último ano</option></>)}
        {filtro('Posição', 'posicao', <><option value="">Posição</option>{POSICOES.map((p) => <option key={p} value={p}>{NOME_POSICAO[p]}</option>)}</>)}
        {filtro('Liga', 'liga', <><option value="">Liga</option>{c.mundo.ligas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</>)}
        {filtro('Idade', 'idade', <><option value="">Idade</option>{IDADES.map((n) => <option key={n} value={n}>Até {n} anos</option>)}</>)}
        {filtro('Over', 'over', <><option value="">Over</option>{OVERS.map((n) => <option key={n} value={n}>{n} ou mais</option>)}</>)}
        {filtro('Preço', 'preco', <><option value="">Preço</option>{PRECOS.map((n) => <option key={n} value={n}>Até {dinheiro(n)}</option>)}</>)}
      </div>
      <div className="rolar quadro-do-mercado">
        {lista.length === 0 ? <p>{x.situacao === 'alcance' ? 'Ninguém da sua liga cabe no caixa hoje. Use os filtros para ver os outros.' : 'Ninguém com estes filtros.'}</p> : (
          <table className="jogadores-do-mercado" aria-label="Jogadores">
            <colgroup><col /><col className="m-curta" /><col className="m-curta" /><col className="m-time" /><col className="m-media" /><col className="m-valor" /></colgroup>
            <thead><tr><th>Jogador</th><th>Over</th><th>Idade</th><th>Time</th><th>Contrato</th><th>Valor</th></tr></thead>
            <tbody>
              {lista.slice(0, NA_TELA).map(({ jogador: j, valor, fim }) => (
                <tr key={j.id}>
                  <th scope="row"><button onClick={() => abrir(j.id)}><span className="oculto">{j.nick}, </span><span aria-hidden="true">{j.nick}</span><small>{NOME_POSICAO[j.posicao]}</small></button></th>
                  <td><b>{calcularOver(j)}</b></td><td>{j.idade}</td><td>{times.get(j.timeId)?.nome ?? <>Sem time<small>{regioes.get(j.regiaoId)}</small></>}</td><td>{fim === null ? '–' : `Até a ${fim}ª`}</td><td>{valor > 0 ? dinheiro(valor) : 'Livre'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {lista.length > NA_TELA && <p>Os {NA_TELA} de maior over, entre {lista.length}. Use os filtros para achar os outros.</p>}
      </div>
    </div>
  )
}
