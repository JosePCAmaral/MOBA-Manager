import { dinheiro } from '../nomes'

/** Quanto cada toque muda: perto de 5% e nunca menos do que aparece na tela. */
export function passoDe(valor: number): number {
  const casa = 10 ** Math.floor(Math.log10(Math.max(1, valor * 0.05)))
  return Math.max(valor >= 1e6 ? 1e5 : valor >= 1e3 ? 100 : 1, Math.round((valor * 0.05) / casa) * casa)
}

/** Um valor em dinheiro com botões de menos e mais. `nome`: "a oferta", para "Diminuir a oferta". */
export function Valor({ titulo, nome, valor, passo, minimo = passo, maximo = Infinity, mudar }: {
  titulo: string; nome: string; valor: number; passo: number; minimo?: number; maximo?: number; mudar: (v: number) => void
}) {
  return (
    <div className="valor" role="group" aria-label={titulo}>
      <span>{titulo}</span>
      <button aria-label={`Diminuir ${nome}`} disabled={valor <= minimo} onClick={() => mudar(Math.max(minimo, valor - passo))}>−</button>
      <output>{dinheiro(valor)}</output>
      <button aria-label={`Aumentar ${nome}`} disabled={valor >= maximo} onClick={() => mudar(Math.min(maximo, valor + passo))}>+</button>
    </div>
  )
}
