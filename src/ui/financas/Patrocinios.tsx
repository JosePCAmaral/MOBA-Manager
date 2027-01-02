import { useState } from 'react'
import { assinarPatrocinio, ESPACOS, prazoDoEspaco, progressoDaMeta, type Espaco, type Meta, type Patrocinio } from '../../mundo/patrocinios'
import { Folha } from '../comum/Folha'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, quantidade } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { SERIE_ABERTA } from './textos'

const NOME: Record<Espaco, string> = { 0: 'Principal', 1: 'Camisa', 2: 'Apoio' }
const metaEmTexto = (m: Meta) => (m.tipo === 'posicao' ? (m.ate === 1 ? 'Vencer uma etapa da liga' : `Terminar uma etapa da liga até o ${m.ate}º lugar`)
  : m.tipo === 'vitorias' ? `Vencer ${m.porcento}% das séries na temporada` : `Ter ${quantidade(m.quantos)} fãs no fim da temporada`)
const valorDaMeta = (m: Meta, n: number) => (m.tipo === 'posicao' ? `${n}º lugar` : m.tipo === 'vitorias' ? `${n}%` : quantidade(n))

export function Patrocinios(p: PropsDoTime) {
  const { carreira: c } = p
  const [vendo, setVendo] = useState<Espaco | null>(null)
  const { patrocinios, ofertas } = c.financas!
  return (
    <div className="patrocinios">
      {ESPACOS.map((espaco) => {
        const atual = patrocinios.find((x) => x.espaco === espaco)
        const prazo = prazoDoEspaco(c, espaco)
        return (
          <section key={espaco} className={`painel-fin${atual ? '' : ' vago'}`} aria-label={NOME[espaco]}>
            <h2>{NOME[espaco]}</h2>
            {atual ? <Contrato {...p} patrocinio={atual} /> : (
              <>
                <strong>Espaço vazio</strong>
                <p>{prazo === null ? 'As ofertas chegam na próxima temporada.' : `Sem escolha, a direção escolhe em ${prazo === 1 ? '1 semana' : `${prazo} semanas`}.`}</p>
                {ofertas.some((o) => o.espaco === espaco) && <button className="escalar" onClick={() => setVendo(espaco)}>Ver ofertas</button>}
              </>
            )}
          </section>
        )
      })}
      {vendo !== null && <Ofertas {...p} espaco={vendo} fechar={() => setVendo(null)} />}
    </div>
  )
}

function Contrato({ carreira: c, patrocinio: p }: PropsDoTime & { patrocinio: Patrocinio }) {
  const pago = p.pagoEm === c.temporada.numero
  const progresso = progressoDaMeta(c, p)
  return (
    <>
      <strong>{p.marca}</strong>
      <dl>
        <div><dt>Por ano</dt><dd>{dinheiro(p.fixo)}</dd></div>
        <div><dt>Bônus</dt><dd>{dinheiro(p.bonus)}</dd></div>
        <div><dt>Até</dt><dd>{p.fim === c.temporada.numero ? 'o fim desta temporada' : `a temporada ${p.fim}`}</dd></div>
      </dl>
      <p>{metaEmTexto(p.meta)}</p>
      {pago ? <p className="pago">Bônus recebido</p> : progresso && <small>{p.meta.tipo === 'posicao' ? 'Melhor até agora' : 'Hoje'}: {valorDaMeta(p.meta, progresso.agora)}</small>}
    </>
  )
}

function Ofertas({ carreira: c, mudar, serieAberta, espaco, fechar }: PropsDoTime & { espaco: Espaco; fechar: () => void }) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  useTelaNova(`${confirmando}`)
  const ate = (fim: number) => (fim === c.temporada.numero ? '1 temporada' : `${fim - c.temporada.numero + 1} temporadas`)
  return (
    <Folha titulo={`Ofertas: ${NOME[espaco].toLowerCase()}`} botao="Fechar" fechar={fechar}>
      {serieAberta && <p className="impedimento">{SERIE_ABERTA}</p>}
      <div className="ofertas">
        {c.financas!.ofertas.filter((o) => o.espaco === espaco).map((o) => (
          <article key={o.id} aria-label={o.marca}>
            <h3>{o.marca}</h3>
            <dl>
              <div><dt>Por ano</dt><dd>{dinheiro(o.fixo)}</dd></div>
              <div><dt>Bônus</dt><dd>{dinheiro(o.bonus)}</dd></div>
              <div><dt>Duração</dt><dd>{ate(o.fim)}</dd></div>
            </dl>
            <p>{metaEmTexto(o.meta)}</p>
            {confirmando === o.id ? <button className="escalar" aria-label={`Confirmar ${o.marca}`} onClick={() => { mudar((x) => assinarPatrocinio(x, o.id), true); fechar() }}>Confirmar</button>
              : <button disabled={serieAberta} aria-label={`Assinar com ${o.marca}`} onClick={() => setConfirmando(o.id)}>Assinar</button>}
          </article>
        ))}
      </div>
      <p className="nota-da-ficha">O contrato não pode ser desfeito antes do fim.</p>
    </Folha>
  )
}
