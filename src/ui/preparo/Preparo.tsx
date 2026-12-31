import { useMemo, useState } from 'react'
import type { ModoDraft, ModoPartida } from '../../dia/dia'
import type { Estilo } from '../../motor/decisoesIA'
import { escalarTitulares } from '../../motor/escalar'
import { POSICOES, type Mundo } from '../../tipos'
import { Figurinha } from '../comum/Figurinha'
import type { Preferencias } from './preferencias'
import './preparo.css'

function Grupo<T extends string | number>({ nome, valor, opcoes, mudar }: {
  nome: string; valor: T; opcoes: [T, string][]; mudar: (v: T) => void
}) {
  return (
    <fieldset className="grupo">
      <legend>{nome}</legend>
      <div>
        {opcoes.map(([v, texto]) => (
          <label key={v}>
            <input type="radio" name={nome} checked={v === valor} onChange={() => mudar(v)} />
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Preparo({ mundo, inicial, jogar }: { mundo: Mundo; inicial: Preferencias; jogar: (p: Preferencias) => void }) {
  const [p, setP] = useState(inicial)
  const mudar = (parte: Partial<Preferencias>) => setP((antes) => ({ ...antes, ...parte }))
  const mesmo = p.meuTime === p.rival
  return (
    <main className="tela preparo">
      <div className="tela-rolavel">
        <section className="confronto-times" aria-label="Times">
          <Lado mundo={mundo} titulo="Seu time" ligaDe="Liga do seu time" id={p.meuTime} voce mudar={(meuTime) => mudar({ meuTime })} />
          <Lado mundo={mundo} titulo="Time rival" ligaDe="Liga do rival" id={p.rival} mudar={(rival) => mudar({ rival })} />
        </section>
        <section className="opcoes" aria-label="Como jogar">
          <Grupo nome="Série" valor={p.melhorDe} opcoes={[[1, 'MD1'], [3, 'MD3'], [5, 'MD5']]} mudar={(melhorDe) => mudar({ melhorDe })} />
          <Grupo<ModoDraft> nome="Draft" valor={p.modoDraft} opcoes={[['jogado', 'Escolher'], ['simulado', 'Simular']]} mudar={(modoDraft) => mudar({ modoDraft })} />
          <Grupo<ModoPartida> nome="Partida" valor={p.modoPartida} opcoes={[['jogada', 'Decidir'], ['assistida', 'Assistir'], ['direta', 'Resultado']]} mudar={(modoPartida) => mudar({ modoPartida })} />
          {p.modoPartida !== 'jogada' && (
            <label className="campo">Estilo do time
              <select value={p.estilo} onChange={(e) => mudar({ estilo: e.target.value as Estilo })}>
                <option value="agressivo">Agressivo</option><option value="medio">Médio</option><option value="passivo">Passivo</option>
              </select>
            </label>
          )}
          {p.modoDraft === 'jogado' && (
            <label className="caixa"><input type="checkbox" checked={p.relogio} onChange={(e) => mudar({ relogio: e.target.checked })} />30 segundos por escolha</label>
          )}
        </section>
      </div>
      <footer>
        {mesmo && <p>Escolha dois times diferentes.</p>}
        <button className="principal" disabled={mesmo} onClick={() => jogar(p)}>Jogar</button>
      </footer>
    </main>
  )
}

function Lado({ mundo, titulo, ligaDe, id, voce = false, mudar }: {
  mundo: Mundo; titulo: string; ligaDe: string; id: string; voce?: boolean; mudar: (id: string) => void
}) {
  const time = mundo.times.find((t) => t.id === id)!
  const titulares = useMemo(() => escalarTitulares(mundo, id).jogadores, [mundo, id])
  const daLiga = (ligaId: string) => mundo.times.filter((t) => t.ligaId === ligaId)
  return (
    <div className={voce ? 'meu' : 'rival'}>
      <h2>{time.nome} {voce && <span className="voce">Você</span>}</h2>
      <div className="campos-time">
        <select aria-label={ligaDe} value={time.ligaId} onChange={(e) => mudar(daLiga(e.target.value)[0]!.id)}>
          {mundo.ligas.filter((l) => daLiga(l.id).length > 0).map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
        </select>
        <select aria-label={titulo} value={id} onChange={(e) => mudar(e.target.value)}>
          {daLiga(time.ligaId).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
      </div>
      <div className="figurinhas">
        {POSICOES.map((pos) => <Figurinha key={pos} jogador={titulares[pos]} cor={time.cor1} />)}
      </div>
    </div>
  )
}
