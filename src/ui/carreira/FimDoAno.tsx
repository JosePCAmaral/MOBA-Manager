import { useMemo, type ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { colocacao } from '../../mundo/consultas'
import { calcularOver } from '../../motor/jogador'
import { quemSeAposenta } from '../../mundo/geracoes'
import { limiteDaVirada } from '../../mundo/financas'
import { balancoDoAno, type MudancaNoElenco } from '../../mundo/viradaDoAno'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { Campeoes } from '../mundo/Campeoes'
import { dinheiro, NOME_POSICAO } from '../nomes'

/** Quantas aposentadorias de outros times a tela mostra. */
const DO_MUNDO = 3

export function FimDoAno({ carreira: c, menu, exportar, virar }: { carreira: Carreira; menu: ReactNode; exportar: () => void; virar: () => void }) {
  const campeoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  const campanha = c.mundo.competicoes.map((x) => ({ x, lugar: colocacao(c.temporada, x.id, c.timeId) })).filter((x) => x.lugar !== null)
  const { numero } = c.temporada
  const saem = quemSeAposenta(c)
  const caixa = c.mercado.caixa[c.timeId]!
  const limite = limiteDaVirada(c)
  const balanco = useMemo(() => balancoDoAno(c), [c])
  const nomeDo = (id: string) => c.mundo.times.find((t) => t.id === id)?.nome
  const mudancas = (lista: MudancaNoElenco[], texto: (m: MudancaNoElenco) => string) => lista.map((m, i) => ({ id: `${m.jogadorId} ${i}`, nick: m.nick, texto: texto(m) }))
  const doElenco = [
    ['Chegadas', mudancas(balanco.chegaram, (m) => (m.naVirada ? 'Chega na próxima temporada' : m.timeId ? `Veio de ${nomeDo(m.timeId)}` : 'Estava sem time'))],
    ['Saídas', mudancas(balanco.sairam, (m) => (!m.naVirada ? m.timeId ? `Foi para ${nomeDo(m.timeId)}` : 'Contrato encerrado' : m.timeId ? `Vai para ${nomeDo(m.timeId)}` : 'Fica sem contrato'))],
    ['Renovações da direção', balanco.renovam.map((r) => ({ id: r.jogadorId, nick: r.nick, texto: `Até a temporada ${r.fim}, ${dinheiro(r.salario)} por ano` }))],
    ['Novatos no time principal', balanco.novatos.map((j) => ({ id: j.id, nick: j.nick, texto: `${NOME_POSICAO[j.posicao]}, over ${calcularOver(j)}` }))],
  ] as const
  const grupos = [
    ['Aposentadorias no seu time', saem.filter((a) => a.timeId === c.timeId)],
    ['Aposentadorias nos outros times', saem.filter((a) => a.timeId !== c.timeId).slice(0, DO_MUNDO)],
  ] as const
  return (
    <main className="tela fim-do-ano">
      <Palco />
      {menu}
      <header>
        <h1>Fim da temporada {numero}</h1>
        <button onClick={exportar}>Exportar uma cópia</button>
        <button className="principal" onClick={virar}>Começar a temporada {numero + 1}</button>
      </header>
      <div className="tela-rolavel">
        <Campeoes mundo={c.mundo} campeoes={campeoes} eu={c.timeId}>
          <section>
            <h2>Sua campanha</h2>
            <ul className="campanha" aria-label="Sua campanha">
              {campanha.map(({ x, lugar }) => <li key={x.id} className={lugar === 1 ? 'eu' : ''}><span>{x.nome}</span> <b>{lugar}º</b></li>)}
            </ul>
          </section>
          {caixa > limite && (
            <section aria-label="Caixa">
              <h2>Caixa</h2>
              <p>O caixa guarda até um orçamento na virada. Você começa a próxima temporada com cerca de {dinheiro(limite)}, e {dinheiro(caixa - limite)} ficam com a organização.</p>
            </section>
          )}
          {doElenco.map(([nome, lista]) => lista.length > 0 && (
            <section key={nome}>
              <h2>{nome}</h2>
              <ul className="campanha despedidas" aria-label={nome}>{lista.map((x) => <li key={x.id}><span><strong>{x.nick}</strong> <small>{x.texto}</small></span></li>)}</ul>
            </section>
          ))}
          {grupos.some(([, lista]) => lista.length > 0) && (
            <section>
              <h2>Aposentadorias</h2>
              {grupos.map(([nome, lista]) => lista.length > 0 && (
                <ul key={nome} className="campanha despedidas" aria-label={nome}>
                  {lista.map((a) => {
                    const time = c.mundo.times.find((t) => t.id === a.timeId)
                    return (
                      <li key={a.jogadorId} className={a.timeId === c.timeId ? 'eu' : ''}>
                        {time && <Escudo time={time} />}<span><strong>{a.nick}</strong> <small>{NOME_POSICAO[a.posicao]}, {a.idade} anos</small></span> <b>{a.over}</b>
                      </li>
                    )
                  })}
                </ul>
              ))}
            </section>
          )}
        </Campeoes>
      </div>
    </main>
  )
}
