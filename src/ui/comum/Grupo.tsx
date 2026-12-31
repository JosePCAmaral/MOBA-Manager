/** Escolha de uma opção entre poucas, sempre visíveis. */
export function Grupo<T extends string | number>({ nome, valor, opcoes, mudar }: {
  nome: string; valor: T; opcoes: (readonly [T, string, ...string[]])[]; mudar: (v: T) => void
}) {
  return (
    <fieldset className="grupo">
      <legend>{nome}</legend>
      <div>
        {opcoes.map(([v, texto]) => (
          <label key={v}>
            <input type="radio" name={nome} checked={v === valor} onChange={() => mudar(v)} />
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
