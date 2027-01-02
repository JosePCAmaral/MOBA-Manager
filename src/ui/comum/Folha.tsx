import { useEffect, useRef, type ReactNode } from 'react'

const Certo = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** Janela sobre a tela. Fecha no botão, tocando fora ou com Esc. */
export function Folha({ titulo, fechar, botao = 'Pronto', icone, explicacao, children }: {
  titulo: string; fechar: () => void; botao?: string; icone?: ReactNode; /** Uma linha abaixo do título. */ explicacao?: string; children: ReactNode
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
        <header>{icone}{explicacao ? <div><h2>{titulo}</h2><p>{explicacao}</p></div> : <h2>{titulo}</h2>}{botao === 'Pronto' ? <button className="pronto" onClick={fechar}><Certo />Pronto</button> : <button onClick={fechar}>{botao}</button>}</header>
        {children}
      </div>
    </dialog>
  )
}
