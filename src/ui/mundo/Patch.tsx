import type { Patch } from '../../motor/draft'
import type { Carreira } from '../../mundo/carreira'
import { RetratoCampeao } from '../comum/Campeao'
import { SetaPatch } from '../comum/SetaPatch'
import { semanaPorExtenso } from '../nomes'

/** O que o patch atual mudou e o que o próximo vai mudar. */
export function TelaPatch({ carreira: c }: { carreira: Carreira }) {
  const { numero, semana, efeitos, proximo } = c.vestiario.patch
  return (
    <section className="lugar" aria-label="Patch">
      <header><div>
        <h1>{numero > 0 ? `Patch ${numero}` : 'Patch'}</h1>
        <p>{numero > 0 ? `Valendo desde a ${semanaPorExtenso(c, semana)}. ` : ''}Muda a força dos campeões para todos os times.</p>
      </div></header>
      <div className="rolar patches">
        {proximo && (
          <section aria-label={`Próximo patch, ${semanaPorExtenso(c, proximo.semana)}`}>
            <h2>Próximo patch <small>A partir da {semanaPorExtenso(c, proximo.semana)}</small></h2>
            <Mudancas carreira={c} patch={proximo.mudancas} mudanca />
          </section>
        )}
        <section aria-label="Valendo agora">
          <h2>Valendo agora <small>Soma dos patches até aqui</small></h2>
          {Object.keys(efeitos).length > 0 ? <Mudancas carreira={c} patch={efeitos} /> : <p>{numero > 0 ? 'Nenhum campeão alterado no momento.' : 'Nenhum patch até agora: todos os campeões estão no normal.'}</p>}
        </section>
        {!proximo && <p>Cada patch é anunciado uma semana antes de valer.</p>}
      </div>
    </section>
  )
}

function Mudancas({ carreira: c, patch, mudanca = false }: { carreira: Carreira; patch: Patch; mudanca?: boolean }) {
  const todos = c.mundo.campeoes.filter((x) => patch[x.id]).sort((a, b) => Math.abs(patch[b.id]!) - Math.abs(patch[a.id]!) || a.nome.localeCompare(b.nome, 'pt-BR'))
  const lista = (nome: string, sinal: 1 | -1) => {
    const destes = todos.filter((x) => patch[x.id]! * sinal > 0)
    return (
      <div>
        <h3>{nome}</h3>
        {destes.length === 0 ? <p>Nenhum.</p> : (
          <ul aria-label={nome}>{destes.map((x) => <li key={x.id}><RetratoCampeao campeao={x} forma="circulo" /><strong>{x.nome}</strong><SetaPatch valor={patch[x.id]!} mudanca={mudanca} /></li>)}</ul>
        )}
      </div>
    )
  }
  return <div className="mudancas">{lista('Mais fortes', 1)}{lista('Mais fracos', -1)}</div>
}
