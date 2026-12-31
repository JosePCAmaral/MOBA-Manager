/** Anda por uma lista de rodadas ou temporadas, uma por vez. */
export function Passador({ texto, detalhe, anterior, proximo, i, total, mudar }: {
  texto: string; detalhe?: string; anterior: string; proximo: string; i: number; total: number; mudar: (i: number) => void
}) {
  const seta = (nome: string, para: number, caminho: string) => (
    <button aria-label={nome} disabled={para < 0 || para >= total} onClick={() => mudar(para)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={caminho} fill="none" stroke="currentColor" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  )
  return (
    <div className="passador">
      {seta(anterior, i - 1, 'M15 4 7 12l8 8')}
      <p aria-live="polite"><b>{texto}</b>{detalhe && <small>{detalhe}</small>}</p>
      {seta(proximo, i + 1, 'M9 4l8 8-8 8')}
    </div>
  )
}
