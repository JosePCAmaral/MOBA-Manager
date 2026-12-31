import type { Carreira } from '../mundo/carreira'
import { avancarDias, criarLeitura, type Passo } from './carreira/avancarDias'

export type PedidoCarreira = { tipo: 'avancar'; carreira: Carreira } | { tipo: 'continuar' | 'pular' | 'parar' }
/** `fim` chega depois do último passo, por parada ou por pedido. */
export type RespostaCarreira = { tipo: 'passo'; passo: Passo } | { tipo: 'fim' } | { tipo: 'erro'; mensagem: string }

const responder = (r: RespostaCarreira) => self.postMessage(r)
const leitura = criarLeitura()
let ocupado = false

self.onmessage = async ({ data }: MessageEvent<PedidoCarreira>) => {
  if (data.tipo !== 'avancar') return leitura[data.tipo]()
  if (ocupado) return
  ocupado = true
  leitura.comecar()
  try {
    await avancarDias(data.carreira, {
      passo: (passo) => responder({ tipo: 'passo', passo }), parou: leitura.parou, esperar: leitura.esperar,
    })
    ocupado = false
    responder({ tipo: 'fim' })
  } catch (e) {
    ocupado = false
    responder({ tipo: 'erro', mensagem: e instanceof Error ? e.message : String(e) })
  }
}
