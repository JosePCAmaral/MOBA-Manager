import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'

/** Maior que o intervalo de um toque duplo e menor que o tempo de ler um botão novo. */
const ESPERA = 400

const Contexto = createContext<() => void>(() => {})

/** Ignora toques logo depois de a tela mudar: o segundo toque seguido não acerta o botão que acabou de aparecer. */
export function ToqueSeguro({ espera = ESPERA, children }: { espera?: number | undefined; children: ReactNode }) {
  const mudouEm = useRef(-Infinity)
  const marcar = useRef(() => { mudouEm.current = performance.now() }).current
  return (
    <Contexto value={marcar}>
      <div style={{ display: 'contents' }} onClickCapture={(e) => {
        if (performance.now() - mudouEm.current >= espera) return
        e.preventDefault()
        e.stopPropagation()
      }}>
        {children}
      </div>
    </Contexto>
  )
}

/** Avisa que os botões da tela mudaram: ao abrir e sempre que `chave` mudar. */
export function useTelaNova(chave: string) {
  const marcar = useContext(Contexto)
  useLayoutEffect(marcar, [marcar, chave])
}
