import { criarRng, sortear } from '../../motor/rng'

const FUNDOS = ['#7fc4f2', '#ffc93c', '#8fd694', '#f7a1c4', '#c4b5f0', '#f4b183', '#9adbd3']
const PELES = ['#c98f68', '#e9b088', '#f0c39c', '#efbe98', '#8d5a3b', '#6b4430']
const CABELOS = ['#3a2a20', '#5b3218', '#17181c', '#b5652b', '#241a17', '#8a8f98', '#c9a24a']
const CORTES = [
  'M22 32q-1-22 18-22t18 22q-6-10-18-10T22 32Z',
  'M23 34q-2-24 18-23 18 0 15 22-5-12-15-11-12 0-18 12Z',
  'M22 40Q19 10 41 11q21 0 17 28l-5-15-10 2-4-3-12 2Z',
  'M22 30q4-22 22-19 14 2 12 20-8-8-18-6-8 0-16 5Z',
  'M23 31q0-20 17-20t17 20q-3-8-17-8t-17 8Z',
]

/** Rosto gerado para quem não tem foto. O mesmo id dá sempre o mesmo rosto. */
export function Rosto({ id, cor }: { id: string; cor: string }) {
  const r = criarRng(`rosto:${id}`)
  const um = <T,>(itens: T[]) => itens[Math.floor(sortear(r) * itens.length)]!
  const [fundo, pele, cabelo, corte] = [um(FUNDOS), um(PELES), um(CABELOS), um(CORTES)]
  const boca = 2 + Math.floor(sortear(r) * 5)
  const [oculos, barba] = [sortear(r) < 0.2, sortear(r) < 0.25]
  return (
    <svg viewBox="0 0 80 78" aria-hidden="true">
      <rect width="80" height="78" fill={fundo} />
      <path d="M8 78q2-24 32-24t32 24Z" fill={cor} />
      <path d="M31 55l9 11 9-11" fill="#0d2636" />
      <rect x="33" y="44" width="14" height="14" fill={pele} />
      <ellipse cx="40" cy="35" rx="15" ry="18" fill={pele} />
      {barba && <path d="M26 38q1 16 14 16t14-16q-4 8-14 8t-14-8Z" fill={cabelo} opacity=".8" />}
      <path d={corte} fill={cabelo} />
      <circle cx="34" cy="37" r="1.8" fill="#15242e" />
      <circle cx="46" cy="37" r="1.8" fill="#15242e" />
      {oculos && <path d="M28 34h11v7H28ZM41 34h11v7H41Z" fill="none" stroke="#15242e" strokeWidth="1.5" />}
      <path d={`M35 45q5 ${boca} 10 0`} stroke="#15242e" strokeWidth="1.8" fill="none" />
    </svg>
  )
}
