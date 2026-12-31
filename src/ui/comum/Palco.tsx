import { memo } from 'react'
import { criarRng, sortear } from '../../motor/rng'
import type { Lado } from '../../tipos'
import { useTelaNova } from './ToqueSeguro'

function fila(y: number, quantos: number) {
  const r = criarRng(`plateia:${y}`)
  return Array.from({ length: quantos }, (_, i) => {
    const [x, h, raio, acena] = [(i * 844) / quantos + sortear(r) * 8, y + sortear(r) * 8, 7 + sortear(r) * 3, sortear(r) < 0.13]
    return { x, h, raio, acena }
  })
}
const FILAS = [fila(182, 40), fila(200, 32)] as const

/** Ginásio com luzes e plateia, atrás de todas as telas. `luz` destaca o lado que está agindo; `invertido` põe o vermelho à esquerda. */
export const Palco = memo(function Palco({ luz, invertido = false }: { luz?: Lado | null; invertido?: boolean }) {
  // Toda tela tem o seu ginásio: ele aparecer quer dizer que a tela trocou.
  useTelaNova('')
  return (
    <svg className={`palco${luz ? ` luz-${luz}` : ''}${invertido ? ' invertido' : ''}`} viewBox="0 0 844 390" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="palco-azul" cx=".12" cy=".35" r=".75"><stop stopColor="#1b86ff" /><stop offset=".45" stopColor="#0d4b96" /><stop offset="1" stopColor="#07131c" stopOpacity="0" /></radialGradient>
        <radialGradient id="palco-vermelho" cx=".88" cy=".35" r=".75"><stop stopColor="#ff3d50" /><stop offset=".45" stopColor="#96182a" /><stop offset="1" stopColor="#07131c" stopOpacity="0" /></radialGradient>
        <linearGradient id="palco-feixe" x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="844" height="390" fill="#07131c" />
      <g className="lado-azul">
        <rect width="844" height="390" fill="url(#palco-azul)" />
        <path d="M120-10 40 330H210ZM250-10 230 340H390Z" fill="url(#palco-feixe)" opacity=".45" />
      </g>
      <g className="lado-vermelho">
        <rect width="844" height="390" fill="url(#palco-vermelho)" />
        <path d="M724-10 804 330H634ZM594-10 614 340H454Z" fill="url(#palco-feixe)" opacity=".45" />
      </g>
      <g fill="none" stroke="#0a1c28" strokeWidth="6">
        <path d="M-10 4H854M-10 20H854" /><path d={Array.from({ length: 24 }, (_, i) => `M${i * 38 - 10} 4l19 16 19-16`).join('')} strokeWidth="3.5" />
      </g>
      {FILAS.map((pessoas, f) => (
        <g key={f} fill={f ? '#081a27' : '#0a2233'}>
          {pessoas.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.h} r={p.raio} /><path d={`M${p.x - 14} ${p.h + 34}q2-24 14-24t14 24Z`} />
              {p.acena && <path d={`M${p.x - 9} ${p.h + 14}L${p.x - 13} ${p.h - 20}`} stroke="#0a2233" strokeWidth="5" strokeLinecap="round" />}
            </g>
          ))}
        </g>
      ))}
      <ellipse cx="422" cy="420" rx="600" ry="185" fill="#0a1d2a" /><path d="M-178 420a600 185 0 0 1 1200 0" fill="none" stroke="#46d4ff" strokeWidth="3" opacity=".7" />
      <ellipse cx="422" cy="430" rx="460" ry="135" fill="#0e2a3c" /><path d="M-38 430a460 135 0 0 1 920 0" fill="none" stroke="#ffc93c" strokeWidth="2" opacity=".5" />
    </svg>
  )
})
