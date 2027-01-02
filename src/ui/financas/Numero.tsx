/** Um número inteiro para digitar, com botões de menos e mais. Vazio ou com letras vira NaN, e quem usa explica. */
export function Numero({ titulo, nome, valor, passo, minimo, maximo = Infinity, mudar }: {
  titulo: string; /** "o preço", para "Diminuir o preço". */ nome: string; valor: number; passo: number; minimo: number; maximo?: number; mudar: (v: number) => void
}) {
  const atual = Number.isNaN(valor) ? minimo : valor
  const ir = (v: number) => mudar(Math.min(maximo, Math.max(minimo, v)))
  return (
    <div className="valor numero" role="group" aria-label={titulo}>
      <span>{titulo}</span>
      <button aria-label={`Diminuir ${nome}`} disabled={atual <= minimo} onClick={() => ir(atual - passo)}>−</button>
      <input aria-label={titulo} type="text" inputMode="numeric" maxLength={9} value={Number.isNaN(valor) ? '' : valor} onChange={(e) => mudar(/^\d+$/.test(e.target.value) ? Number(e.target.value) : NaN)} />
      <button aria-label={`Aumentar ${nome}`} disabled={atual >= maximo} onClick={() => ir(atual + passo)}>+</button>
    </div>
  )
}
