import type { Mundo } from '../tipos'
import { simularJogo, simularMuitos, type Pedido } from './confrontar'

export type Mensagem =
  | { id: number; tipo: 'mundo'; mundo: Mundo }
  | { id: number; tipo: 'um'; pedido: Pedido }
  | { id: number; tipo: 'muitos'; pedido: Pedido; jogos: number }

let mundo: Mundo | undefined

self.onmessage = ({ data }: MessageEvent<Mensagem>) => {
  const { id } = data
  try {
    if (data.tipo === 'mundo') {
      mundo = data.mundo
      return
    }
    if (!mundo) throw new Error('O mundo ainda não foi carregado.')
    const resultado =
      data.tipo === 'um'
        ? simularJogo(mundo, data.pedido)
        : simularMuitos(mundo, data.pedido, data.jogos, (progresso) => self.postMessage({ id, progresso }))
    self.postMessage({ id, resultado })
  } catch (e) {
    self.postMessage({ id, erro: e instanceof Error ? e.message : String(e) })
  }
}
