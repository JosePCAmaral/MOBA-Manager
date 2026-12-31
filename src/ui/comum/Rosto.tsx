import { criarRng, sortear } from '../../motor/rng'
import { ImagemOu } from './Imagens'

const PELES = ['#f0c09a', '#e3ad82', '#d79a6c', '#a8693f', '#6f4228']
const CABELOS = ['#1d1614', '#3d2416', '#6b4220', '#c79a4b', '#15181f', '#8c8f96']
const CORTES = [
  'M27 42Q22 10 50 10t23 32q-5-15-12-17-14 5-24 1-7 5-10 16Z',
  'M27 44Q18 16 40 11 72 4 74 42q-7-14-20-18-16-2-27 20Z',
  'M29 40q-1-26 21-26t21 26q-3-12-8-14H37q-5 2-8 14Z',
  'M26 50Q18 8 50 9t24 41l-5-20-14-8-22 6Z',
  'M28 40Q26 12 46 14l4-8 6 7 10-3-1 9q9 6 7 21-5-12-13-14l-18 1q-9 3-13 13Z',
]

/** Jogador com uniforme e headset, em 100 x 130. O mesmo id dá sempre o mesmo rosto. */
export function BustoJogador({ id, cor, cor2 = '#ffffff' }: { id: string; cor: string; cor2?: string }) {
  const r = criarRng(`rosto:${id}`)
  const um = <T,>(itens: readonly T[]) => itens[Math.floor(sortear(r) * itens.length)]!
  const [pele, cabelo, corte] = [um(PELES), um(CABELOS), um(CORTES)]
  const boca = 3 + Math.floor(sortear(r) * 4)
  const [barba, oculos] = [sortear(r) < 0.3, sortear(r) < 0.2]
  return (
    <ImagemOu tipo="jogadores" id={id} caixa={[0, 0, 100, 130]} encaixe="meet">
      <path d="M4 130Q4 82 36 76l14 9 14-9q32 6 32 54Z" fill={cor} />
      <path d="M4 130Q4 82 30 77l10 53ZM96 130Q96 82 70 77l-10 53Z" fill={cor2} opacity=".9" />
      <path d="M36 76l14 15 14-15 4 5-18 20-18-20Z" fill={cor2} />
      <path d="M41 58h18v18l-9 9-9-9Z" fill={pele} /><path d="M41 64q9 9 18 0v7q-9 8-18 0Z" fill="#0003" />
      <ellipse cx="50" cy="44" rx="20" ry="25" fill={pele} /><path d="M50 19q20 0 20 25T50 69Z" fill="#0001" />
      <path d={corte} fill={cabelo} />
      <path d="M37 40q4-3 9 0M54 40q5-3 9 0" stroke={cabelo} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <ellipse cx="42" cy="46" rx="2.6" ry="3.2" fill="#1a1410" /><ellipse cx="58" cy="46" rx="2.6" ry="3.2" fill="#1a1410" />
      <circle cx="43" cy="45" r=".9" fill="#fff" /><circle cx="59" cy="45" r=".9" fill="#fff" />
      {oculos && <path d="M35 41h13v9H35ZM52 41h13v9H52ZM48 44h4" fill="none" stroke="#1a1410" strokeWidth="1.8" />}
      <path d={`M43 58q7 ${boca} 14 0`} stroke="#5a2a20" strokeWidth="2" fill="none" strokeLinecap="round" />
      {barba && <path d="M31 50q2 22 19 23 17-1 19-23-4 13-19 13T31 50Z" fill={cabelo} opacity=".85" />}
      <path d="M27 44Q24 8 50 8t23 36" fill="none" stroke="#10161b" strokeWidth="5" />
      <rect x="21" y="38" width="10" height="17" rx="5" fill="#10161b" /><rect x="69" y="38" width="10" height="17" rx="5" fill="#10161b" />
      <rect x="23" y="41" width="3" height="11" rx="1.5" fill="#ffc93c" /><path d="M27 55q3 12 14 11" stroke="#10161b" strokeWidth="2.4" fill="none" />
    </ImagemOu>
  )
}

export function Rosto(p: { id: string; cor: string; cor2?: string }) {
  return <svg className="rosto" viewBox="0 0 100 130" aria-hidden="true"><BustoJogador {...p} /></svg>
}
