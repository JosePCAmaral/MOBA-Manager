import { useId } from 'react'
import { criarRng, sortear } from '../../motor/rng'
import type { Time } from '../../tipos'
import { ImagemOu } from './Imagens'

const FORMAS = [
  'M50 4 94 17q4 60-44 91Q2 77 6 17Z',
  'M50 4 88 12l8 42-46 54L4 54l8-42Z',
  'M12 6H88Q96 6 95 16q4 62-45 92Q1 78 5 16 4 6 12 6Z',
  'M50 4 93 28V80L50 108 7 80V28Z',
  'M8 14 30 6l20 9 20-9 22 8q6 62-42 94Q2 76 8 14Z',
]
/** Símbolos em uma área de 100 x 100, em torno de (50, 48). */
const SIMBOLOS = [
  'M50 20l9 20 21 2-16 14 5 21-19-11-19 11 5-21-16-14 21-2Z',
  'M56 18 32 52h15l-5 28 27-37H53Z',
  'M22 68l-3-36 17 14 14-24 14 24 17-14-3 36ZM22 72H78v7H22Z',
  'M50 20q22 18 20 38-2 20-20 20T30 60q0-10 8-17 1 8 7 9-3-17 5-32Z',
  'M50 78 20 40l14-6 8 8-4-18 12 10 12-10-4 18 8-8 14 6Z',
  'M50 20 76 46 50 78 24 46ZM50 32 36 46l14 17 14-17Z',
  'M18 34q20-2 32 14 12-16 32-14-4 14-14 16 4 1 7 5-14 10-25 23-11-13-25-23 3-4 7-5-10-2-14-16Z',
  'M50 20q28 6 30 28Q66 76 50 78 34 76 20 48 22 26 50 20ZM50 34a14 14 0 1 0 .1 0ZM50 41a7 7 0 1 1-.1 0Z',
]

function luminosidade(cor: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Escudo gerado com as cores e a sigla do time. */
export function Escudo({ time }: { time: Time }) {
  const brilho = useId()
  const r = criarRng(`escudo:${time.id}`)
  const um = <T,>(itens: readonly T[]) => itens[Math.floor(sortear(r) * itens.length)]!
  const [forma, simbolo] = [um(FORMAS), um(SIMBOLOS)]
  // Duas cores parecidas deixariam o símbolo invisível.
  const parecidas = Math.abs(luminosidade(time.cor1) - luminosidade(time.cor2)) < 0.2
  const detalhe = parecidas ? (luminosidade(time.cor1) > 0.4 ? '#101820' : '#ffffff') : time.cor2
  return (
    <svg className="escudo" viewBox="0 0 100 112" aria-hidden="true">
      <ImagemOu tipo="times" id={time.id} caixa={[0, 0, 100, 112]} encaixe="meet">
        <linearGradient id={brilho} x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".38" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <path d={forma} fill={time.cor1} stroke="#fff" strokeWidth="7" strokeLinejoin="round" />
        <path d={forma} fill={`url(#${brilho})`} stroke={parecidas ? '#101820' : time.cor2} strokeWidth="3" strokeLinejoin="round" />
        <path d={simbolo} fill={detalhe} fillRule="evenodd" transform="translate(9 2) scale(.82)" />
        <text x="50" y="91" textAnchor="middle" fontSize="17" fill={detalhe}>{time.sigla}</text>
      </ImagemOu>
    </svg>
  )
}
