import { agir, type Dia } from '../src/dia/dia'
import { criarMinhaSerie, registrarMinhaSerie, type Carreira } from '../src/mundo/carreira'

/** A série de hoje do meu time, com tudo simulado. */
export function jogarMinhaSerie(c: Carreira): Carreira {
  const modos = { modoDraft: 'simulado', modoPartida: 'direta' } as const
  let d: Dia = criarMinhaSerie(c, { ...modos, estilo: 'medio', relogio: false })
  while (d.fase !== 'fim') {
    if (d.fase !== 'lados') d = agir(d, { tipo: 'proximoJogo', ...modos })
    else d = agir(d, { tipo: 'lados', escolha: d.escolhaRival?.tipo === 'lado' ? { tipo: 'ordem', ordem: 'primeiro' } : { tipo: 'lado', lado: 'azul' } })
  }
  return registrarMinhaSerie(c, d)
}
