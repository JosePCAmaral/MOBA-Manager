/** Seta que sai desta tela. O que está em andamento já está guardado, então não pede confirmação. */
export function Voltar({ voltar, nome = 'Voltar' }: { voltar: () => void; nome?: string }) {
  return (
    <button className="voltar" aria-label={nome} title={nome} onClick={voltar}>
      <SetaVoltar />
    </button>
  )
}

export const SetaVoltar = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
