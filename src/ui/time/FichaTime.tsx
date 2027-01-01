import { jovensDe } from '../../mundo/base'
import type { Carreira } from '../../mundo/carreira'
import { titulosDoTime } from '../../mundo/consultas'
import { escalarNaCarreira } from '../../mundo/vestiario'
import { CATEGORIAS_BASE } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { NOME_POSICAO } from '../nomes'
import { Elenco, overMedio } from './Elenco'

/** Um time por dentro: over, jogadores, staff e o que já ganhou nesta carreira. */
export function FichaTime({ carreira: c, timeId, fechar, negociar }: { carreira: Carreira; timeId: string; fechar: () => void; /** Falta enquanto os dias passam ou uma série está na tela. */ negociar?: ((jogadorId: string) => void) | undefined }) {
  const time = c.mundo.times.find((t) => t.id === timeId)!
  const escalacao = escalarNaCarreira(c, timeId)
  const titulos = titulosDoTime(c, timeId)
  const jovens = CATEGORIAS_BASE.flatMap((cat) => jovensDe(c, timeId, cat))
  const total = titulos.reduce((n, t) => n + t.temporadas.length, 0)
  return (
    <Folha titulo={time.nome} botao="Fechar" fechar={fechar}>
      <div className="ficha-time">
        <header>
          <Escudo time={time} />
          <p>{c.mundo.ligas.find((l) => l.id === time.ligaId)!.nome}</p>
          <p>Over médio <b>{overMedio(escalacao)}</b></p>
          <p>Títulos <b>{total}</b></p>
        </header>
        <Elenco mundo={c.mundo} escalacao={escalacao} comReservas negociar={timeId === c.timeId ? undefined : negociar}
          contrato={(id) => { const fim = c.mercado.contratos[id]?.fim; return fim === undefined ? null : `contrato até a ${fim}ª temporada` }} />
        <section aria-label="Títulos">
          <h3>Títulos na carreira</h3>
          {total === 0 ? <p>Nenhum título desde a temporada 1.</p> : (
            <ul>{titulos.map((t) => <li key={t.nome}><b>{t.temporadas.length}</b><span>{t.nome}<small>Temporada{t.temporadas.length > 1 && 's'} {t.temporadas.join(', ')}</small></span></li>)}</ul>
          )}
        </section>
        {jovens.length > 0 && (
          <section className="da-base">
            <h3>Base</h3>
            <ul aria-label="Jovens da base">{jovens.map((j) => <li key={j.id}><span><strong>{j.nick}</strong><small>{NOME_POSICAO[j.posicao]}, {j.idade} anos, {j.categoria}</small></span></li>)}</ul>
          </section>
        )}
      </div>
    </Folha>
  )
}
