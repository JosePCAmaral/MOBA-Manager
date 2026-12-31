import { createContext, useContext, useState, type ReactNode } from 'react'

/** Endereço das imagens do data pack, por id. Quem não tem imagem usa o desenho gerado. */
export interface Imagens {
  times: Record<string, string>
  jogadores: Record<string, string>
  campeoes: Record<string, string>
}
export const SEM_IMAGENS: Imagens = { times: {}, jogadores: {}, campeoes: {} }
export const ContextoImagens = createContext<Imagens>(SEM_IMAGENS)

/** A imagem do pack dentro de um SVG ou, se faltar ou não abrir, o desenho. */
export function ImagemOu({ tipo, id, caixa, encaixe = 'slice', children }: {
  tipo: keyof Imagens; id: string; caixa: [x: number, y: number, largura: number, altura: number]; encaixe?: 'slice' | 'meet'; children: ReactNode
}) {
  const mapa = useContext(ContextoImagens)[tipo]
  const url = Object.hasOwn(mapa, id) ? mapa[id] : undefined
  const [quebrada, setQuebrada] = useState<string | null>(null)
  if (!url || quebrada === url) return children
  const [x, y, width, height] = caixa
  const alinhar = encaixe === 'meet' && tipo === 'jogadores' ? 'xMidYMax' : 'xMidYMid'
  return <image href={url} x={x} y={y} width={width} height={height} preserveAspectRatio={`${alinhar} ${encaixe}`} onError={() => setQuebrada(url)} />
}
