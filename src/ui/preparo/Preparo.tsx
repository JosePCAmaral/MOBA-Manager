import { useMemo, useState, type CSSProperties } from 'react'
import type { ModoDraft, ModoPartida } from '../../dia/dia'
import { regrasDaLiga } from '../../motor/regras'
import type { Estilo } from '../../motor/decisoesIA'
import { escalarTitulares } from '../../motor/escalar'
import { calcularOver } from '../../motor/jogador'
import type { Mundo, Posicao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Palco } from '../comum/Palco'
import { Rosto } from '../comum/Rosto'
import { NOME_POSICAO } from '../nomes'
import type { Preferencias } from './preferencias'
import './preparo.css'

const DRAFTS: [ModoDraft, string, string][] = [['jogado', 'Escolher', 'Eu escolho'], ['simulado', 'Simular', 'Simulado']]
const PARTIDAS: [ModoPartida, string, string][] = [['jogada', 'Decidir', 'Eu decido'], ['assistida', 'Assistir', 'Só assisto'], ['direta', 'Resultado', 'Só o resultado']]
const ESTILOS: [Estilo, string][] = [['agressivo', 'Agressivo'], ['medio', 'Médio'], ['passivo', 'Passivo']]

function Grupo<T extends string | number>({ nome, valor, opcoes, mudar }: {
  nome: string; valor: T; opcoes: (readonly [T, string, ...string[]])[]; mudar: (v: T) => void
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
  const [aberta, setAberta] = useState<'meuTime' | 'rival' | 'opcoes' | null>(null)
  const mudar = (parte: Partial<Preferencias>) => setP((antes) => ({ ...antes, ...parte }))
  const fechar = () => setAberta(null)
  const texto = <T,>(opcoes: [T, string, string][], v: T) => opcoes.find((o) => o[0] === v)![2]
  const liga = mundo.ligas.find((l) => l.id === mundo.times.find((t) => t.id === p.meuTime)!.ligaId)!
  const { melhorDe, fearless } = regrasDaLiga(mundo, liga.id)
  return (
    <main className="tela preparo">
      <Palco />
      <div className="cena">
        <Equipe mundo={mundo} id={p.meuTime} lado="azul" trocar={() => setAberta('meuTime')} />
        <Taca />
        <Equipe mundo={mundo} id={p.rival} lado="vermelho" trocar={() => setAberta('rival')} />
      </div>
      <footer className="doca">
        <p className="regras" aria-label="Regras da partida"><small>{liga.nome}</small>MD{melhorDe}{fearless && melhorDe > 1 && ', Fearless'}</p>
        <button className="resumo" aria-label="Mudar como jogar" onClick={() => setAberta('opcoes')}>
          <span><small>Draft</small>{texto(DRAFTS, p.modoDraft)}</span>
          <span><small>Partida</small>{texto(PARTIDAS, p.modoPartida)}</span>
        </button>
        <button className="principal" onClick={() => jogar(p)}>Jogar</button>
      </footer>

      {(aberta === 'meuTime' || aberta === 'rival') && (
        <EscolherTime
          mundo={mundo} titulo={aberta === 'rival' ? 'Time rival' : 'Seu time'} atual={p[aberta]}
          ocupado={aberta === 'rival' ? { id: p.meuTime, texto: 'É o seu time' } : { id: p.rival, texto: 'É o rival' }}
          fechar={fechar} escolher={(id) => { mudar({ [aberta]: id }); fechar() }}
        />
      )}
      {aberta === 'opcoes' && (
        <Folha titulo="Como jogar" fechar={fechar}>
          <div className="opcoes">
            <Grupo nome="Draft" valor={p.modoDraft} opcoes={DRAFTS} mudar={(modoDraft) => mudar({ modoDraft })} />
            <Grupo nome="Partida" valor={p.modoPartida} opcoes={PARTIDAS} mudar={(modoPartida) => mudar({ modoPartida })} />
            {p.modoPartida !== 'jogada' && <Grupo nome="Estilo do time" valor={p.estilo} opcoes={ESTILOS} mudar={(estilo) => mudar({ estilo })} />}
            {p.modoDraft === 'jogado' && (
              <label className="chave"><input type="checkbox" checked={p.relogio} onChange={(e) => mudar({ relogio: e.target.checked })} />30 segundos por escolha</label>
            )}
          </div>
        </Folha>
      )}
    </main>
  )
}

/** Lugar de cada um no palco, do fundo para a frente: distância da beirada, altura, largura e quanto o nome desce para não cobrir o vizinho. */
const LUGARES: [Posicao, x: number, y: number, largura: number, desce: number][] = [
  ['topo', 18, 122, 92, 0], ['suporte', 286, 122, 92, 0], ['cacador', 86, 126, 100, 11], ['atirador', 216, 126, 100, 11], ['meio', 140, 100, 128, 25],
]

function Equipe({ mundo, id, lado, trocar }: { mundo: Mundo; id: string; lado: 'azul' | 'vermelho'; trocar: () => void }) {
  const time = mundo.times.find((t) => t.id === id)!
  const titulares = useMemo(() => escalarTitulares(mundo, id).jogadores, [mundo, id])
  return (
    <section className={`equipe ${lado}`} aria-label={lado === 'azul' ? 'Seu time' : 'Time rival'}>
      <h2>
        <button onClick={trocar}>
          <Escudo time={time} />
          <span><b>{time.nome}</b><small>{lado === 'azul' ? 'Seu time' : 'Rival'}, toque para trocar</small></span>
        </button>
      </h2>
      <ul key={id}>
        {LUGARES.map(([pos, x, y, w, desce], i) => (
          <li key={pos} style={{ '--x': x, '--y': y, '--w': w, '--d': desce, '--i': i } as CSSProperties}>
            <Rosto id={titulares[pos].id} cor={time.cor1} cor2={time.cor2} />
            <span><b>{calcularOver(titulares[pos])}</b>{titulares[pos].nick}<span className="oculto">, {NOME_POSICAO[pos]}</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function EscolherTime({ mundo, titulo, atual, ocupado, fechar, escolher }: {
  mundo: Mundo; titulo: string; atual: string; ocupado: { id: string; texto: string }; fechar: () => void; escolher: (id: string) => void
}) {
  const [liga, setLiga] = useState(mundo.times.find((t) => t.id === atual)!.ligaId)
  const daLiga = (id: string) => mundo.times.filter((t) => t.ligaId === id)
  return (
    <Folha titulo={titulo} fechar={fechar} botao="Fechar">
      <Grupo nome="Liga" valor={liga} opcoes={mundo.ligas.filter((l) => daLiga(l.id).length > 0).map((l) => [l.id, l.nome] as const)} mudar={setLiga} />
      <ul className="times" key={liga} aria-label="Times da liga">
        {daLiga(liga).map((t) => (
          <li key={t.id}>
            <button aria-pressed={t.id === atual} disabled={t.id === ocupado.id} onClick={() => escolher(t.id)}>
              <Escudo time={t} />{t.nome}{t.id === ocupado.id && <small>{ocupado.texto}</small>}
            </button>
          </li>
        ))}
      </ul>
    </Folha>
  )
}

function Taca() {
  return (
    <svg className="taca" viewBox="0 0 90 130" aria-hidden="true">
      <linearGradient id="taca" x2="1"><stop stopColor="#fff3b8" /><stop offset=".45" stopColor="#ffc93c" /><stop offset="1" stopColor="#b56f00" /></linearGradient>
      <path d="M20 26Q0 20 4 44t26 26M70 26q20-6 16 18T60 70" fill="none" stroke="url(#taca)" strokeWidth="7" />
      <path d="M16 10h58q2 54-22 66l3 24h12l5 18H18l5-18h12l3-24Q14 64 16 10Z" fill="url(#taca)" /><ellipse cx="45" cy="11" rx="29" ry="6" fill="#8a5300" />
      <path d="M45 26l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z" fill="#fff6cf" />
    </svg>
  )
}
