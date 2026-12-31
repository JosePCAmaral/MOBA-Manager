import type { Acao, Dia } from '../dia/dia'
import { Draft } from './draft/Draft'
import { Lados } from './draft/Lados'
import { Partida } from './partida/Partida'
import type { SaidasDaSerie } from './resultado/Resultado'

/** As telas de uma série, do sorteio dos lados ao placar final. Serve ao amistoso e à carreira. */
export function Serie({ dia, enviar, ...saidas }: { dia: Dia; enviar: (a: Acao) => void } & SaidasDaSerie) {
  const chave = dia.serie.config.semente + dia.sementeJogo
  switch (dia.fase) {
    case 'lados':
      return <Lados dia={dia} enviar={enviar} pausar={saidas.pausar} />
    case 'draft':
    case 'posicoes':
      return <Draft key={chave} dia={dia} enviar={enviar} pausar={saidas.pausar} />
    default:
      return <Partida key={chave} dia={dia} enviar={enviar} {...saidas} />
  }
}
