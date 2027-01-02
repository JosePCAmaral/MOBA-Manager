import type { ReactNode } from 'react'

/** Escolha de uma opção entre poucas, sempre visíveis. */
export function Grupo<T extends string | number>({ nome, icone, valor, opcoes, mudar }: {
  nome: string; icone?: ReactNode; valor: T; opcoes: (readonly [T, string, ...string[]])[]; mudar: (v: T) => void
}) {
  return (
    <fieldset className="grupo">
      <legend>{icone}{nome}</legend>
      <div>
        {opcoes.map(([v, texto]) => (
          <label key={v}>
            <input type="radio" name={nome} checked={v === valor} onChange={(e) => {
              // Em uma lista que rola de lado, a opção pode estar cortada na beirada.
              e.target.parentElement?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
              mudar(v)
            }} />
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
