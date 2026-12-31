import { memo, useSyncExternalStore, type CSSProperties } from 'react'
import { horarios, localDoEvento, type Cena } from '../../dia/cena'
import { COVIL_BATEDOR, COVIL_DRAGAO, TAMANHO_MAPA, TORRES, type Ponto } from '../../dia/mapa'
import { ROTAS, type EstadoPartida } from '../../motor/estado'
import { indexar, obterCampeao } from '../../motor/indice'
import type { Campeao, Lado } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Batedor, Dragao, MapaIlustrado, Torre } from './MapaIlustrado'

const LADOS: Lado[] = ['azul', 'vermelho']
export const COR_LADO: Record<Lado, [cor: string, brilho: string]> = { azul: ['#1f7ae0', '#9fd3ff'], vermelho: ['#d93a45', '#ffc0c5'] }
/** Quanto tempo de jogo, em minutos, o clarão de um acontecimento fica no mapa. */
const CLARAO = 0.14

const consulta = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')
const ouvir = (avisar: () => void) => {
  const c = consulta()
  c?.addEventListener('change', avisar)
  return () => c?.removeEventListener('change', avisar)
}
export const useMovimentoReduzido = () => useSyncExternalStore(ouvir, () => consulta()?.matches ?? false)

const Terreno = memo(function Terreno() {
  return <svg viewBox="0 0 400 400" className="terreno"><MapaIlustrado /></svg>
})
/** Cada peça é uma camada própria: o terreno, que é pesado, só é desenhado uma vez. */
const Peca = memo(function Peca({ campeao, lado }: { campeao: Campeao; lado: Lado }) {
  return <RetratoCampeao campeao={campeao} forma="circulo" borda={lado === 'azul' ? '#5db0ff' : '#ff5a69'} />
})
const Construcoes = memo(function Construcoes({ torres, dragao, covil }: { torres: string; dragao: boolean; covil: boolean }) {
  const pes = LADOS.flatMap((l, i) => ROTAS.flatMap((r, k) => TORRES[l][r].slice(0, Number(torres[i * 3 + k])).map((em) => ({ em, l }))))
  return (
    <svg viewBox="0 0 400 400" className="construcoes">
      {dragao && <g transform={`translate(${COVIL_DRAGAO.join(' ')})`}><g className="nasce"><Dragao /></g></g>}
      {covil && <g transform={`translate(${COVIL_BATEDOR.join(' ')})`}><g className="nasce"><Batedor /></g></g>}
      {pes.sort((a, b) => a.em[1] - b.em[1]).map(({ em, l }) => (
        <g key={em.join()} transform={`translate(${em.join(' ')})`}><Torre cor={COR_LADO[l][0]} brilho={COR_LADO[l][1]} /></g>
      ))}
    </svg>
  )
})

const lugar = ([x, y]: Ponto): CSSProperties => ({ transform: `translate(${(x / TAMANHO_MAPA) * 100}cqw, ${(y / TAMANHO_MAPA) * 100}cqw)` })

export function Mapa({ partida, cena, tempo }: { partida: EstadoPartida; cena: Cena; tempo: number }) {
  const { config } = partida
  const indice = indexar(config.mundo)
  const total = (l: Lado) => ROTAS.reduce((n, r) => n + cena.torres[l][r], 0)
  const covil = cena.objetivos.find((o) => o !== 'dragao')
  const dePe = [cena.objetivos.includes('dragao') && 'dragão', covil === 'batedor' && 'Batedor', covil === 'colosso' && 'Colosso'].filter(Boolean)
  const vivos = (l: Lado) => cena.marcadores.filter((m) => m.lado === l && !m.morto).length
  const h = horarios(partida)
  const claroes = partida.eventos.flatMap((x, i) => {
    const em = localDoEvento(partida, i)
    return em && x.tipo !== 'luta' && h[i]! <= tempo && tempo < h[i]! + CLARAO ? [{ i, em, lado: x.lado }] : []
  })
  return (
    <div
      className="mapa" role="img"
      aria-label={`Mapa aos ${Math.floor(tempo)} minutos. Torres de pé: azul ${total('azul')}, vermelho ${total('vermelho')}. Vivos: azul ${vivos('azul')}, vermelho ${vivos('vermelho')}.${dePe.length > 0 ? ` No mapa: ${dePe.join(' e ')}.` : ''}`}
    >
      <Terreno />
      <Construcoes torres={LADOS.flatMap((l) => ROTAS.map((r) => cena.torres[l][r])).join('')} dragao={cena.objetivos.includes('dragao')} covil={covil !== undefined} />
      {claroes.map((c) => <i key={c.i} className={`clarao ${c.lado}`} style={lugar(c.em)} />)}
      {cena.marcadores.map((m) => (
        <div key={m.lado + m.posicao} className={`peca${m.morto ? ' morto' : ''}`} style={lugar([m.x, m.y])}>
          <Peca campeao={obterCampeao(indice, config.campeoes[m.lado][m.posicao])} lado={m.lado} />
        </div>
      ))}
    </div>
  )
}
