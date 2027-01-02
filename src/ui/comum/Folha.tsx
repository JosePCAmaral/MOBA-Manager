import { useEffect, useRef, type ReactNode } from 'react'

/** Janela sobre a tela. Fecha no botão, tocando fora ou com Esc. */
export function Folha({ titulo, fechar, botao = 'Pronto', icone, explicacao, children }: {
  titulo: string; fechar: () => void; botao?: ReactNode; icone?: ReactNode; /** Uma linha abaixo do título. */ explicacao?: string; children: ReactNode
}) {
  const caixa = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = caixa.current!
    if (d.open) return
    if (d.showModal) d.showModal()
    else d.setAttribute('open', '')
  }, [])
  return (
    <dialog ref={caixa} className="folha" aria-label={titulo} onClose={fechar} onClick={(e) => { if (e.target === e.currentTarget) fechar() }}>
      <div>
        <header>{icone}{explicacao ? <div><h2>{titulo}</h2><p>{explicacao}</p></div> : <h2>{titulo}</h2>}<button onClick={fechar}>{botao}</button></header>
        {children}
      </div>
    </dialog>
  )
}
