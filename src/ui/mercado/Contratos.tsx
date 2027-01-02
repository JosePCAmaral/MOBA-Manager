import { calcularOver } from '../../motor/jogador'
import type { Carreira } from '../../mundo/carreira'
import { cuidarDasContratacoes } from '../../mundo/negociar'
import { dinheiro, NOME_POSICAO } from '../nomes'
import type { PropsDoTime } from '../time/Time'

function situacao(c: Carreira, id: string): string {
  const { preContratos, aVenda, naoRenovar, contratos } = c.mercado
  const acerto = preContratos[id]
  if (acerto) return `Vai para ${c.mundo.times.find((t) => t.id === acerto.timeId)!.nome}`
  return [aVenda.includes(id) && 'À venda', naoRenovar.includes(id) && 'Não renova', contratos[id]!.titularidade && 'Titular prometido'].filter(Boolean).join(', ') || '–'
}

/** Os contratos do meu time, do fim mais próximo ao mais distante. */
export function Contratos({ carreira: c, mudar, abrir }: PropsDoTime & { abrir: (jogadorId: string) => void }) {
  const meus = c.mundo.jogadores.flatMap((j) => (j.timeId === c.timeId && c.mercado.contratos[j.id] ? [{ j, x: c.mercado.contratos[j.id]!, over: calcularOver(j) }] : []))
    .sort((a, b) => a.x.fim - b.x.fim || b.over - a.over || (a.j.id < b.j.id ? -1 : 1))
  return (
    <div className="contratos">
      <div className="direcao">
        <label className="chave"><input type="checkbox" checked={!c.mercado.cuido} aria-describedby="sobre-a-direcao" onChange={(e) => mudar((x) => cuidarDasContratacoes(x, !e.target.checked), false)} />A direção contrata por você</label>
        <p id="sobre-a-direcao">{c.mercado.cuido ? 'Chegadas e saídas dependem de você. No fim do contrato, a direção ainda tenta renovar.' : 'Ela prefere quem está sem time e a base, e renova por você. Só você dispensa. Desliga quando você negocia com alguém de fora.'}</p>
      </div>
      <div className="rolar quadro-do-mercado">
        <table className="jogadores-do-mercado" aria-label="Contratos">
          <colgroup><col /><col className="m-curta" /><col className="m-curta" /><col className="m-media" /><col className="m-valor" /><col className="m-valor" /><col className="m-time" /></colgroup>
          <thead><tr><th>Jogador</th><th>Over</th><th>Idade</th><th>Fim</th><th>Salário</th><th>Multa</th><th>Situação</th></tr></thead>
          <tbody>
            {meus.map(({ j, x, over }) => (
              <tr key={j.id} className={x.fim <= c.temporada.numero ? 'acabando' : ''}>
                <th scope="row"><button onClick={() => abrir(j.id)}><span className="oculto">{j.nick}, </span><span aria-hidden="true">{j.nick}</span><small>{NOME_POSICAO[j.posicao]}</small></button></th>
                <td><b>{over}</b></td><td>{j.idade}</td><td><span className="oculto">Temporada {x.fim}</span><span aria-hidden="true">{x.fim <= c.temporada.numero ? 'Este ano' : `${x.fim}ª temp.`}</span></td><td>{dinheiro(x.salario)}</td><td>{dinheiro(x.multa)}</td><td>{situacao(c, j.id)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
