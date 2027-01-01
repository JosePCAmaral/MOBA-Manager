import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { escalarTitulares } from '../../motor/escalar'
import { calcularOver } from '../../motor/jogador'
import type { Mundo, Posicao } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Rosto } from '../comum/Rosto'
import { NOME_POSICAO } from '../nomes'
import { LinkTime } from '../time/LinkTime'
import './preparo.css'

/** Os dois times frente a frente, com a taça no meio. */
export const Cena = ({ children }: { children: ReactNode }) => <div className="cena"><Taca />{children}</div>

/** Lugar de cada um no palco, do fundo para a frente: distância da beirada, altura, largura e quanto o nome desce para não cobrir o vizinho. */
const LUGARES: [Posicao, x: number, y: number, largura: number, desce: number][] = [
  ['topo', 18, 122, 92, 0], ['suporte', 286, 122, 92, 0], ['cacador', 86, 126, 100, 11], ['atirador', 216, 126, 100, 11], ['meio', 140, 100, 128, 25],
]

/** Um time no palco. Com `trocar`, o nome abre a escolha de outro; sem ele, na carreira, abre a ficha do time. */
export function Equipe({ mundo, id, lado, trocar }: { mundo: Mundo; id: string; lado: 'azul' | 'vermelho'; trocar?: () => void }) {
  const time = mundo.times.find((t) => t.id === id)!
  const titulares = useMemo(() => escalarTitulares(mundo, id).jogadores, [mundo, id])
  const nome = (
    <>
      <Escudo time={time} />
      <span><b>{time.nome}</b><small>{lado === 'azul' ? 'Seu time' : 'Rival'}{trocar && ', toque para trocar'}</small></span>
    </>
  )
  return (
    <section className={`equipe ${lado}`} aria-label={lado === 'azul' ? 'Seu time' : 'Time rival'}>
      <h2>
        {trocar ? <button onClick={trocar}>{nome}</button> : <LinkTime time={time}>{nome}</LinkTime>}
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
