import { memo } from 'react'
import { ACAMPAMENTOS, CAMINHOS, COVIL_BATEDOR, COVIL_DRAGAO, girar, type Ponto } from '../../dia/mapa'
import { criarRng, sortear } from '../../motor/rng'

const RIO: Ponto[] = [[56, 66], [84, 92], [132, 132], [200, 200], [268, 268], [316, 308], [344, 334]]
const { topo: TOPO, meio: MEIO, baixo: BAIXO } = CAMINHOS

/** O monstro de cada acampamento, na ordem de ACAMPAMENTOS. */
const MORADORES: (keyof typeof BICHOS)[] = ['sapo', 'golem', 'lobo', 'ave', 'brasa', 'pedra']

/** Trilhas da selva azul: ligam rotas, acampamentos e rio. */
const TRILHAS: Ponto[][] = [
  [[34, 206], [62, 170], [84, 146], [106, 128]],
  [[62, 170], [104, 184], [140, 168]],
  [[104, 184], [102, 230], [66, 256], [38, 262]],
  [[102, 230], [132, 250]],
  [[104, 184], [146, 208], [164, 226]],
  [[146, 262], [186, 256], [226, 246], [240, 240]],
  [[186, 256], [176, 292], [212, 294], [250, 262]],
  [[212, 294], [230, 332], [262, 326], [280, 300]],
  [[230, 332], [196, 338], [176, 292], [128, 300]],
  [[196, 338], [190, 368]],
  [[262, 326], [274, 366]],
]

const linha = (p: readonly Ponto[]) => {
  let d = `M${p[0]![0]} ${p[0]![1]}`
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b] = [p[i]!, p[i + 1]!]
    d += `Q${a[0]} ${a[1]} ${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`
  }
  return `${d}L${p.at(-1)![0]} ${p.at(-1)![1]}`
}
function distancia([x, y]: Ponto, caminhos: readonly (readonly Ponto[])[]): number {
  let menor = Infinity
  for (const c of caminhos) {
    for (let i = 1; i < c.length; i++) {
      const [[ax, ay], [bx, by]] = [c[i - 1]!, c[i]!]
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
      menor = Math.min(menor, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)))
    }
  }
  return menor
}

const TRILHAS_TODAS = [...TRILHAS, ...TRILHAS.map((t) => t.map(girar))]
const CLAREIRAS: [centro: Ponto, raio: number][] = [
  ...ACAMPAMENTOS.flatMap((a): [Ponto, number][] => [[a, 13], [girar(a), 13]]), [COVIL_BATEDOR, 25], [COVIL_DRAGAO, 25],
]
/** Copas das árvores: enchem o que não é rota, rio, trilha, clareira ou base. */
const ARVORES = (() => {
  const r = criarRng('arvores')
  const lista: { x: number; y: number; r: number; tom: number }[] = []
  for (let i = 0; i < 5200 && lista.length < 620; i++) {
    const p: Ponto = [sortear(r) * 400, sortear(r) * 400]
    const raio = 5 + sortear(r) * 4.5
    if (distancia(p, [TOPO, MEIO, BAIXO]) < 15 + raio || distancia(p, [RIO]) < 17 + raio) continue
    if (distancia(p, TRILHAS_TODAS) < 5.5 + raio) continue
    if (CLAREIRAS.some(([c, livre]) => Math.hypot(p[0] - c[0], p[1] - c[1]) < livre + raio)) continue
    if (Math.hypot(p[0] - 34, p[1] - 366) < 74 + raio || Math.hypot(p[0] - 366, p[1] - 34) < 74 + raio) continue
    if (lista.some((a) => Math.hypot(a.x - p[0], a.y - p[1]) < 5.2)) continue
    lista.push({ x: p[0], y: p[1], r: raio, tom: sortear(r) })
  }
  return lista.sort((a, b) => a.y - b.y)
})()

/** Monstros próprios, em uma área de 20 x 20 centrada em zero. */
const BICHOS = {
  sapo: <><ellipse cy="2" rx="8" ry="6" fill="#7fbf4d" /><circle cx="-4" cy="-4" r="3" fill="#7fbf4d" /><circle cx="4" cy="-4" r="3" fill="#7fbf4d" /><circle cx="-4" cy="-4.5" r="1.3" fill="#16241a" /><circle cx="4" cy="-4.5" r="1.3" fill="#16241a" /><path d="M-5 3q5 4 10 0" stroke="#2f5b22" strokeWidth="1.4" fill="none" /></>,
  golem: <><path d="M-8 8-9-2-4-8H4L9-2 8 8Z" fill="#4f8fe8" /><path d="M-9-2-13 5l3 4 3-7ZM9-2l4 7-3 4-3-7Z" fill="#3a6fc0" /><path d="M-4-2h3v3h-3ZM1-2h3v3H1Z" fill="#d9f3ff" /><path d="M-4-8 0-13 4-8Z" fill="#a9dcff" /></>,
  lobo: <><path d="M-8-9-3-5H3L8-9 7 1 0 9-7 1Z" fill="#a9b6c2" /><path d="M-3 3H3L0 8Z" fill="#5b6873" /><path d="M-5-1l4 1-3 2ZM5-1 1 0l3 2Z" fill="#ffd34d" /></>,
  ave: <><path d="M0-3Q-8-12-13-5q3 1 4 5 4 1 6 4ZM0-3Q8-12 13-5q-3 1-4 5-4 1-6 4Z" fill="#c9584a" /><ellipse cy="1" rx="4.5" ry="6" fill="#e67a5b" /><path d="M-2 0H2L0 5Z" fill="#ffc93c" /><circle cx="-1.8" cy="-2" r="1" fill="#1c1210" /><circle cx="1.8" cy="-2" r="1" fill="#1c1210" /></>,
  brasa: <><path d="M-9 8Q-12-1-5-5q0-5 5-8 5 3 5 8 7 4 4 13Z" fill="#e8492f" /><path d="M-4 8q-3-7 4-12 7 5 4 12Z" fill="#ffb13b" /><path d="M-5-1l4 1-3 2ZM5-1 1 0l3 2Z" fill="#3a0f0a" /></>,
  pedra: <><path d="M-10 7-8-2-1-5 3 0 2 7Z" fill="#a08a6c" /><path d="M0 8 2-3 8-5l4 7-2 6Z" fill="#87735a" /><path d="M-6 1h2v2h-2ZM5 1h2v2H5Z" fill="#ffe9b0" /></>,
}

const Clareira = ({ em: [x, y], r }: { em: Ponto; r: number }) => <ellipse cx={x} cy={y} rx={r} ry={r * 0.92} />

/** Os dois monstros grandes, em uma área de 40 x 40 centrada em zero. */
export const Dragao = () => (
  <g>
    <path d="M-4-2Q-20-18-19 6q5-5 9-2 1-4 6-1ZM4-2Q20-18 19 6q-5-5-9-2-1-4-6-1Z" fill="#c2452d" />
    <path d="M-7 14Q-10 0 0-3 10 0 7 14 0 19-7 14Z" fill="#e8653a" /><path d="M-3 13Q-4 4 0 3 4 4 3 13 0 15-3 13Z" fill="#ffd08a" />
    <path d="M-7-4-9-15l5 4h8l5-4L7-4 0 3Z" fill="#e8653a" /><path d="M-5-7l4 1-3 2ZM5-7 1-6l3 2Z" fill="#fff3a8" />
  </g>
)
export const Batedor = () => (
  <g>
    <path d="M-15 12Q-20-4-9-6-13-15-2-15 0-19 4-15 14-15 10-6 20-3 15 12 0 20-15 12Z" fill="#6f49a8" />
    <path d="M-13 2l-6-9 9 4ZM13 2l6-9-9 4Z" fill="#d6c2f5" /><path d="M-9 5Q0 13 9 5 7 14 0 14T-9 5Z" fill="#2a1546" /><path d="M-6 7l2 4 2-3 2 4 2-4 2 3 2-4Z" fill="#fff" />
    <circle cx="-6" cy="-3" r="2.4" fill="#ffe14d" /><circle cx="6" cy="-3" r="2.4" fill="#ffe14d" /><circle cy="-8" r="2.4" fill="#ffe14d" />
  </g>
)

/** Torre com a base em (0, 0). */
export const Torre = ({ cor, brilho }: { cor: string; brilho: string }) => (
  <g>
    <ellipse cy="1" rx="10" ry="4.5" fill="#0006" /><path d="M-8 0-6-6H6L8 0Q0 5-8 0Z" fill="#8f8a78" />
    <path d="M-5-5-4-18H4L5-5Q0-3-5-5Z" fill="#cfc8b0" /><path d="M0-4V-18H4L5-5Z" fill="#0002" /><path d="M-7-17H7L5-22H-5Z" fill={cor} /><path d="M0-33 5-26 0-20-5-26Z" fill={brilho} stroke={cor} strokeWidth="1.5" />
  </g>
)

/** O terreno. Torres, objetivos e jogadores são desenhados por cima. */
export const MapaIlustrado = memo(function MapaIlustrado() {
  const base = (cor: string, claro: string) => (
    <>
      <path d="M-6 406V292Q34 286 62 306T112 406Z" fill="#6d6a5e" /><path d="M-6 406V300Q32 294 57 313T104 406Z" fill="#aaa38d" />
      <path d="M-6 406V312Q28 306 50 322T94 406Z" fill={cor} opacity=".55" />
      <circle cx="36" cy="364" r="23" fill="#d6cfb6" /><circle cx="36" cy="364" r="17" fill="none" stroke={claro} strokeWidth="2.5" />
      <path d="M36 343v42M15 364h42" stroke={claro} strokeWidth="1.5" opacity=".7" />
    </>
  )
  return (
    <g>
      <defs>
        <linearGradient id="mapa-chao" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#2c6a4f" /><stop offset=".47" stopColor="#3c7450" /><stop offset=".53" stopColor="#56713f" /><stop offset="1" stopColor="#6d5c34" /></linearGradient>
        <linearGradient id="mapa-rio" x2="1" y2="1"><stop stopColor="#2aa3b8" /><stop offset=".5" stopColor="#37bccb" /><stop offset="1" stopColor="#2a98b5" /></linearGradient>
        <radialGradient id="mapa-sombra" r=".75"><stop offset=".72" stopColor="#06110d" stopOpacity="0" /><stop offset="1" stopColor="#06110d" stopOpacity=".6" /></radialGradient>
      </defs>
      <rect width="400" height="400" fill="url(#mapa-chao)" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {TRILHAS_TODAS.map((t, i) => <path key={i} d={linha(t)} stroke="#7d8a55" strokeWidth="13" />)}
        <path d={linha(RIO)} stroke="#1c4a46" strokeWidth="40" /><path d={linha(RIO)} stroke="url(#mapa-rio)" strokeWidth="32" />
        <path d={linha(RIO.map(([x, y]) => [x + 5, y - 5]))} stroke="#d2fbf6" strokeWidth="1.6" strokeDasharray="16 26" opacity=".6" />
        <path d={linha(RIO.map(([x, y]) => [x - 6, y + 6]))} stroke="#d2fbf6" strokeWidth="1.6" strokeDasharray="10 34" opacity=".6" />
      </g>
      <g fill="#8b9560">{ACAMPAMENTOS.map((a, i) => <g key={i}><Clareira em={a} r={15} /><Clareira em={girar(a)} r={15} /></g>)}</g>
      {[[COVIL_BATEDOR, '#6b4d8f', '#8f6fb8'], [COVIL_DRAGAO, '#8a4a2a', '#c07a3e']].map(([em, escuro, claro]) => (
        <g key={escuro as string}><g fill="#3b4540"><Clareira em={em as Ponto} r={27} /></g><g fill={escuro as string}><Clareira em={em as Ponto} r={22} /></g><g fill={claro as string} opacity=".55"><Clareira em={em as Ponto} r={14} /></g></g>
      ))}
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        {[TOPO, MEIO, BAIXO].map((p, i) => <path key={i} d={linha(p)} stroke="#4b3f28" strokeWidth="27" opacity=".55" />)}
        {[TOPO, MEIO, BAIXO].map((p, i) => <path key={i} d={linha(p)} stroke="#c9ad78" strokeWidth="21" />)}
        {[TOPO, MEIO, BAIXO].map((p, i) => <path key={i} d={linha(p)} stroke="#e3cc9b" strokeWidth="9" opacity=".5" />)}
        <path d="M184 184 216 216" stroke="#37bccb" strokeWidth="21" strokeLinecap="butt" opacity=".62" />
      </g>
      {base('#1f7ae0', '#6db8ff')}<g transform="rotate(180 200 200)">{base('#d93a45', '#ff9aa0')}</g>
      {ARVORES.map((a, i) => {
        const vermelho = a.x - a.y > 0
        const cores = vermelho ? ['#4d5a2a', '#66702f', '#7d8038'] : ['#1d5540', '#27694a', '#348058']
        return (
          <g key={i}>
            <ellipse cx={a.x + 1.5} cy={a.y + 3} rx={a.r} ry={a.r * 0.85} fill="#0b201a" opacity=".5" />
            <circle cx={a.x} cy={a.y} r={a.r} fill={cores[a.tom < 0.5 ? 0 : 1]} /><circle cx={a.x - a.r * 0.25} cy={a.y - a.r * 0.3} r={a.r * 0.55} fill={cores[a.tom < 0.5 ? 1 : 2]} />
          </g>
        )
      })}
      {ACAMPAMENTOS.flatMap((a, n) => [a, girar(a)].map(([x, y], i) => <g key={`${n}-${i}`} transform={`translate(${x} ${y})`}><ellipse cy="8" rx="10" ry="3" fill="#0004" />{BICHOS[MORADORES[n]!]}</g>))}
      <rect width="400" height="400" fill="url(#mapa-sombra)" />
    </g>
  )
})
