import { useId, type ReactNode } from 'react'
import { criarRng, sortear } from '../../motor/rng'
import type { Campeao, Classe } from '../../tipos'
import { ImagemOu } from './Imagens'

/** Cor viva, cor escura e brilho de cada classe. */
export const PALETA: Record<Classe, [viva: string, escura: string, brilho: string]> = {
  lutador: ['#f0683c', '#7c1f1c', '#ffd08a'],
  tanque: ['#6c8cf0', '#232f7a', '#cfe0ff'],
  assassino: ['#b95cf0', '#41176e', '#ff8be0'],
  mago: ['#27c3d6', '#0b4a6b', '#c4fff2'],
  atirador: ['#f3b52e', '#7a4208', '#fff0a8'],
  suporte: ['#43cf8d', '#0c5946', '#eaffc4'],
}
const PELES = ['#e9b48c', '#b87850', '#7d4a34', '#a9c7d8', '#8fb894', '#cbb3e6']
const CABELOS = ['#2b1d1a', '#f2e9d8', '#c23b3b', '#3c4ad0', '#f0c24a', '#17323c']

function Arma({ classe }: { classe: Classe }) {
  const [, escura, brilho] = PALETA[classe]
  switch (classe) {
    case 'lutador':
      return (
        <g transform="rotate(-32 50 60)">
          <rect x="47" y="-8" width="6" height="110" rx="3" fill="#4a2c1d" />
          <path d="M53 0q26 4 24 30-12-10-24-8Z M47 0q-20 4-20 24 10-7 20-6Z" fill="#dfe8ee" />
        </g>
      )
    case 'tanque':
      return <path d="M8 30Q30 26 50 14q20 12 42 16 2 44-42 70Q6 74 8 30Z" fill={escura} stroke={brilho} strokeWidth="3" />
    case 'assassino':
      return <g fill="#dfe6f2"><path d="M12 4 40 66l-6 5Z" /><path d="M88 4 60 66l6 5Z" /></g>
    case 'mago':
      return (
        <g fill="none" stroke={brilho}>
          <circle cx="50" cy="42" r="36" strokeWidth="2.5" /><circle cx="50" cy="42" r="30" strokeWidth="1.2" strokeDasharray="3 6" />
          <g fill={brilho}><circle cx="14" cy="42" r="4" /><circle cx="86" cy="42" r="4" /><circle cx="50" cy="6" r="4" /></g>
        </g>
      )
    case 'atirador':
      return (
        <g fill="none">
          <path d="M22 4Q-6 50 26 98" stroke="#6b3a14" strokeWidth="7" /><path d="M22 4 26 98" stroke="#fff" strokeWidth="1.2" />
          <path d="M4 52h84m0 0-10-6m10 6-10 6" stroke={brilho} strokeWidth="3" />
        </g>
      )
    case 'suporte':
      return <g fill={brilho} opacity=".9"><path d="M46 60Q6 56 3 14q18 14 30 16Q38 40 46 60Z" /><path d="M54 60q40-4 43-46-18 14-30 16-5 10-13 30Z" /></g>
  }
}

/** Capuz, elmo, coroa e outros adornos de cabeça. */
const ADORNOS: ((c: { viva: string; escura: string; brilho: string; cabelo: string }) => ReactNode)[] = [
  ({ escura, brilho }) => <><path d="M50 8Q20 12 26 50q2 14 9 19-2-22 5-33 10-7 20 0 7 11 5 33 7-5 9-19Q80 12 50 8Z" fill={escura} /><path d="M50 8Q24 12 27 46" stroke={brilho} strokeWidth="2" fill="none" /></>,
  ({ brilho }) => <><path d="M30 40Q28 16 50 16t20 24l-6-6-14 4-14-4Z" fill="#c9d3dc" /><path d="M31 32Q14 26 14 6q8 13 23 14ZM69 32Q86 26 86 6q-8 13-23 14Z" fill={brilho} /><path d="M50 16v24" stroke="#8796a3" strokeWidth="3" /></>,
  ({ cabelo }) => <><path d="M32 30Q24 60 30 74q-14-8-9-34Q26 14 50 14t29 26q5 26-9 34 6-14-2-44-18-12-36 0Z" fill={cabelo} /><path d="M33 27l5-13 7 9 5-12 5 12 7-9 5 13Z" fill="#ffd34d" /></>,
  ({ cabelo }) => <path d="M31 40Q24 12 44 14L58 0l2 14 14-6-5 12q3 9 0 21-5-12-13-13-14 4-25 12Z" fill={cabelo} />,
  ({ cabelo, brilho }) => <><path d="M32 28 22 6l18 11ZM68 28 78 6 60 17Z" fill={cabelo} /><path d="M31 44Q26 16 50 16t19 28q-6-14-19-14T31 44Z" fill={cabelo} /><path d="M24 11l12 8M76 11l-12 8" stroke={brilho} strokeWidth="2" /></>,
  ({ viva }) => <><path d="M30 42Q30 14 50 14t20 28v18l-8 8V46l-12-5-12 5v22l-8-8Z" fill="#8fa0ad" /><path d="M50 14V-2q16 8 12 20Z" fill={viva} /><path d="M32 40Q32 18 48 16" stroke="#fff" strokeWidth="2" fill="none" /></>,
  ({ cabelo }) => <><path d="M30 38Q26 8 50 8t20 30q-9-9-20-9t-20 9Z" fill={cabelo} /><path d="M31 48q3 26 19 34 16-8 19-34-6 12-19 12T31 48Z" fill={cabelo} /></>,
  ({ cabelo }) => <path d="M30 44Q24 10 52 10q24 2 18 34l-4-12q-16 2-24-6-2 8-12 18ZM68 30q14 14 6 46-4-20-8-26Z" fill={cabelo} />,
]

/** O campeão em uma área de 100 x 100, para recortar na forma que a tela quiser. O mesmo id dá sempre o mesmo desenho. */
export function BustoCampeao({ campeao }: { campeao: Pick<Campeao, 'id' | 'classe'> }) {
  const fundo = useId()
  const r = criarRng(`campeao:${campeao.id}`)
  const um = <T,>(itens: readonly T[]) => itens[Math.floor(sortear(r) * itens.length)]!
  const [viva, escura, brilho] = PALETA[campeao.classe]
  const [pele, cabelo, adorno, olho] = [um(PELES), um(CABELOS), um(ADORNOS), um(['#fff', '#ffe14d', brilho, '#8ff'])]
  const boca = sortear(r) * 5 - 1
  return (
    <ImagemOu tipo="campeoes" id={campeao.id} caixa={[-10, -10, 120, 130]}>
      <radialGradient id={fundo} cx=".5" cy=".32" r=".8"><stop stopColor={viva} /><stop offset="1" stopColor={escura} /></radialGradient>
      <rect x="-20" y="-20" width="140" height="150" fill={`url(#${fundo})`} />
      <path opacity=".2" fill="#fff" d="M50 40-20-10V20ZM50 40 120-10V25ZM50 40 10-20H40ZM50 40 95-20H62Z" />
      <Arma classe={campeao.classe} />
      <path d="M8 130Q6 84 34 74l16 8 16-8q28 10 26 56Z" fill={escura} />
      <path d="M36 74l14 18 14-18v56H36Z" fill={viva} />
      <path d="M41 58h18v18l-9 8-9-8Z" fill={pele} /><path d="M41 63q9 9 18 0v7q-9 8-18 0Z" fill="#0003" />
      <path d="M34 38q0 24 16 31 16-7 16-31-2-14-16-14T34 38Z" fill={pele} /><path d="M50 24q14 0 16 14 0 24-16 31Z" fill="#0002" />
      <path d="M38 43l9 3-8 2ZM62 43l-9 3 8 2Z" fill={olho} />
      <path d="M37 40l10 3M63 40l-10 3" stroke="#20131a" strokeWidth="2.2" strokeLinecap="round" />
      <path d={`M45 59q5 ${boca.toFixed(1)} 10 0`} stroke="#40201c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {adorno({ viva, escura, brilho, cabelo })}
      <path d="M4 96Q2 70 24 70q18 2 18 20-20-2-38 6ZM96 96q2-26-20-26-18 2-18 20 20-2 38 6Z" fill={viva} />
      <path d="M6 90Q6 73 24 72M94 90Q94 73 76 72" stroke={brilho} strokeWidth="2.4" fill="none" /><circle cx="50" cy="92" r="4.5" fill={brilho} />
    </ImagemOu>
  )
}

const FORMAS = {
  hexagono: { caminho: 'M50 3 95 28V80L50 105 5 80V28Z', altura: 108 },
  circulo: { caminho: 'M50 4a46 46 0 1 0 .1 0Z', altura: 100 },
  escudo: { caminho: 'M14 3H86Q100 3 98 17L88 94Q86 105 74 105H26Q14 105 12 94L2 17Q0 3 14 3Z', altura: 108 },
}

/** Campeão recortado em uma forma, com borda. */
export function RetratoCampeao({ campeao, forma, borda = 'currentColor', riscado = false }: {
  campeao: Pick<Campeao, 'id' | 'classe'>; forma: keyof typeof FORMAS; borda?: string; riscado?: boolean
}) {
  const recorte = useId()
  const { caminho, altura } = FORMAS[forma]
  return (
    <svg className="retrato" viewBox={`0 0 100 ${altura}`} aria-hidden="true">
      <clipPath id={recorte}><path d={caminho} /></clipPath>
      <g clipPath={`url(#${recorte})`}>
        <g className={riscado ? 'apagado' : undefined}><BustoCampeao campeao={campeao} /></g>
        {riscado && <path className="risco" d="M18 18 82 82" stroke="#ff4a5a" strokeWidth="10" />}
      </g>
      <path d={caminho} fill="none" stroke={borda} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  )
}
