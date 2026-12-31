import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Lado } from '../tipos'

const M = { topo: 14, dir: 14, baixo: 24, esq: 46 }
const mil = (v: number) => `${(Math.abs(v) / 1000).toFixed(1).replace('.', ',')} mil`

/** Vantagem de ouro minuto a minuto: acima do zero é do azul, abaixo é do vermelho. */
export function GraficoOuro({ historico, nomes }: { historico: number[]; nomes: Record<Lado, string> }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  // O desenho tem o tamanho real da área, para as letras não encolherem junto.
  const area = useRef<HTMLDivElement>(null)
  const [[L, A], setTamanho] = useState([640, 190])
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(([x]) => {
      const { width, height } = x!.contentRect
      if (width > 0 && height > 0) setTamanho([Math.round(width), Math.round(height)])
    })
    o.observe(area.current!)
    return () => o.disconnect()
  }, [])
  const pontos = [0, ...historico]
  const fim = pontos.length - 1
  const escala = Math.max(2000, Math.ceil(Math.max(...pontos.map(Math.abs)) / 2000) * 2000)
  const x = (m: number) => M.esq + (m / fim) * (L - M.esq - M.dir)
  const y = (v: number) => M.topo + ((escala - v) / (2 * escala)) * (A - M.topo - M.baixo)
  const linha = pontos.map((v, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const cheio = `${linha}L${x(fim)} ${y(0)}L${x(0)} ${y(0)}Z`
  const dono = (v: number) => (v > 0 ? nomes.azul : v < 0 ? nomes.vermelho : null)
  const frase = (m: number) => {
    const v = pontos[m]!
    return v === 0 ? `Minuto ${m}: ouro igual` : `Minuto ${m}: ${dono(v)} com ${mil(v)} a mais`
  }

  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - caixa.left) / caixa.width) * L
    setAtivo(Math.min(fim, Math.max(0, Math.round(((px - M.esq) / (L - M.esq - M.dir)) * fim))))
  }

  return (
    <figure className="grafico">
      <figcaption>
        <strong>Vantagem de ouro</strong>
        <span>{frase(ativo ?? fim)}</span>
      </figcaption>
      <div ref={area}><svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Vantagem de ouro. ${frase(fim)}.`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setAtivo(null)}>
        <clipPath id="acima"><rect x="0" y="0" width={L} height={y(0)} /></clipPath>
        <clipPath id="abaixo"><rect x="0" y={y(0)} width={L} height={A - y(0)} /></clipPath>
        {[escala, escala / 2, 0, -escala / 2, -escala].map((v) => (
          <g key={v}>
            <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'grade'} />
            <text x={M.esq - 6} y={y(v) + 4} textAnchor="end">{v === 0 ? '0' : `${Math.abs(v) / 1000} mil`}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(fim / 5) + 1 }, (_, i) => i * 5).map((m) => (
          <text key={m} x={x(m)} y={A - 6} textAnchor="middle">{m}</text>
        ))}
        {(['azul', 'vermelho'] as const).map((l) => (
          <g key={l} clipPath={`url(#${l === 'azul' ? 'acima' : 'abaixo'})`} className={l}>
            <path d={cheio} className="area" />
            <path d={linha} className="linha" />
          </g>
        ))}
        {ativo !== null && (
          <>
            <line x1={x(ativo)} x2={x(ativo)} y1={M.topo} y2={A - M.baixo} className="cursor" />
            <circle cx={x(ativo)} cy={y(pontos[ativo]!)} r="5" className="ponto" />
          </>
        )}
      </svg></div>
    </figure>
  )
}
