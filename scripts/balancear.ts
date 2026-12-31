import { dentro, medir } from './cenarios'

const jogos = Number(process.argv[2] ?? 4000)
const inicio = performance.now()
const resultados = medir(jogos)
for (const x of resultados) {
  const meta = x.meta[0] === x.meta[1] ? `${x.meta[0]}` : `${x.meta[0]} a ${x.meta[1]}`
  console.log(`${dentro(x) ? 'ok   ' : 'FORA '} ${x.nome.padEnd(40)} ${x.valor.toFixed(1).padStart(6)}   meta ${meta}   ${x.detalhe ?? ''}`)
}
console.log(`${jogos} jogos por cenário, em ${((performance.now() - inicio) / 1000).toFixed(0)} s.`)
