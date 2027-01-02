import { useState } from 'react'
import { FINANCAS } from '../../motor/constantes'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import type { Carreira } from '../../mundo/carreira'
import { cancelarEvento, devolucaoDoEvento, marcarEvento, motivoParaNaoMarcar, podeCancelar, previsaoDoEvento, semanasParaMarcar, TIPOS_EVENTO, type TipoEvento } from '../../mundo/eventos'
import { semanasDoAno, seriesDoDia } from '../../mundo/temporada'
import { Grupo } from '../comum/Grupo'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, dinheiroComSinal, faixaDeDinheiro, NOME_EVENTO, semanaPorExtenso } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { SERIE_ABERTA } from './textos'
import { Resultado } from './Resultado'

const maiuscula = (s: string) => s[0]!.toUpperCase() + s.slice(1)
function efeitoEmTexto(tipo: TipoEvento): string {
  const e = FINANCAS.eventos[tipo]
  return [e.aprovacao > 0 && `mais ${e.aprovacao} de aprovação`, e.fas > 0 && `até ${(100 * e.fas).toLocaleString('pt-BR')}% mais fãs`].filter(Boolean).join(' e ')
}
/** O período do calendário e as minhas séries já marcadas. Do ano que vem, só o período. */
function aSemana(c: Carreira, absoluta: number): string {
  const ano = semanasDoAno(c.mundo)
  const semana = ((absoluta - 1) % ano) + 1
  const periodo = c.mundo.calendario.find((p) => semana >= p.inicio && semana <= p.fim)?.nome
  if (absoluta > c.temporada.numero * ano) return periodo ?? ''
  const series = Array.from({ length: DIAS_DA_SEMANA }, (_, i) => seriesDoDia(c.temporada, (semana - 1) * DIAS_DA_SEMANA + i)).flat().filter(({ serie: s }) => s.a === c.timeId || s.b === c.timeId).length
  return [periodo, series > 0 && (series === 1 ? '1 série sua marcada' : `${series} séries suas marcadas`)].filter(Boolean).join(', ')
}

export function Eventos(p: PropsDoTime) {
  const { carreira: c } = p
  const { evento, eventosFeitos } = c.financas!
  return (
    <div className="lado-a-lado">
      {evento ? <Marcado {...p} /> : <Marcar {...p} />}
      <section className="painel-fin" aria-label="Últimos eventos">
        <h2>Últimos eventos</h2>
        {eventosFeitos.length === 0 ? <p>Nenhum evento ainda.</p> : (
          <ul className="rolar lista-de-negocios">
            {[...eventosFeitos].reverse().map((e) => (
              <li key={e.semana}><span><strong>{NOME_EVENTO[e.tipo]}</strong><small>{maiuscula(semanaPorExtenso(c, e.semana))}, rendeu {dinheiro(e.renda)}</small></span><b>{dinheiroComSinal(e.renda - e.custo)}</b></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Marcar({ carreira: c, mudar, serieAberta }: PropsDoTime) {
  const { de, ate } = semanasParaMarcar(c)
  const [tipo, setTipo] = useState<TipoEvento>('encontro')
  const [pedida, setPedida] = useState(de)
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(`${confirmando}`)
  const semana = Math.min(ate, Math.max(de, pedida))
  const { custo, renda } = previsaoDoEvento(c, tipo, semana)
  const motivo = motivoParaNaoMarcar(c, tipo, semana)
  const trocar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setConfirmando(false) }
  return (
    <section className="painel-fin rolar formulario" aria-label="Marcar evento">
      <Grupo nome="Evento" valor={tipo} opcoes={TIPOS_EVENTO.map((t) => [t, NOME_EVENTO[t]] as const)} mudar={trocar(setTipo)} />
      <div className="valor" role="group" aria-label="Quando">
        <span>{maiuscula(semanaPorExtenso(c, semana))}<small>{aSemana(c, semana)}</small></span>
        <button aria-label="Uma semana antes" disabled={semana <= de} onClick={() => trocar(setPedida)(semana - 1)}>−</button>
        <button aria-label="Uma semana depois" disabled={semana >= ate} onClick={() => trocar(setPedida)(semana + 1)}>+</button>
      </div>
      <dl>
        <div><dt>Custo, pago hoje</dt><dd>{dinheiro(custo)}</dd></div>
        <div><dt>Renda, no domingo</dt><dd>{faixaDeDinheiro(renda)}</dd></div>
      </dl>
      <p>Dá {efeitoEmTexto(tipo)}.{FINANCAS.eventos[tipo].cansa && ' Cansa os titulares como um treino em equipe.'}</p>
      <small>Com os fãs e a aprovação de hoje. Repetir o mesmo evento em menos de {FINANCAS.repetirEvento.semanas} semanas rende menos.</small>
      <div className="pe-do-formulario">
        <Resultado de={renda.de - custo} ate={renda.ate - custo} />
        {serieAberta ? <p className="impedimento">{SERIE_ABERTA}</p> : motivo !== null ? <p className="impedimento">{motivo}</p>
          : confirmando ? <button className="escalar" onClick={() => mudar((x) => marcarEvento(x, tipo, semana), true)}>Confirmar por {dinheiro(custo)}</button>
          : <button className="escalar" onClick={() => setConfirmando(true)}>Marcar evento</button>}
      </div>
    </section>
  )
}

function Marcado({ carreira: c, mudar, serieAberta }: PropsDoTime) {
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(`${confirmando}`)
  const evento = c.financas!.evento!
  const { renda } = previsaoDoEvento(c, evento.tipo, evento.semana)
  return (
    <section className="painel-fin formulario" aria-label="Evento marcado">
      <h2>{NOME_EVENTO[evento.tipo]}</h2>
      <p>No domingo da {semanaPorExtenso(c, evento.semana)}. {aSemana(c, evento.semana)}</p>
      <dl>
        <div><dt>Custo, já pago</dt><dd>{dinheiro(evento.custo)}</dd></div>
        <div><dt>Renda</dt><dd>{faixaDeDinheiro(renda)}</dd></div>
      </dl>
      <small>Com os fãs e a aprovação de hoje.</small>
      {podeCancelar(c) && (confirmando ? (
        <>
          <p>Cancelar devolve {dinheiro(devolucaoDoEvento(c))}.</p>
          <div className="botoes-do-negocio">
            <button className="escalar" disabled={serieAberta} onClick={() => mudar(cancelarEvento, true)}>Confirmar cancelamento</button>
            <button onClick={() => setConfirmando(false)}>Manter</button>
          </div>
        </>
      ) : <button disabled={serieAberta} onClick={() => setConfirmando(true)}>Cancelar evento</button>)}
    </section>
  )
}
