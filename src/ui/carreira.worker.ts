import type { Carreira } from '../mundo/carreira'
import { avancarDias, type Passo } from './carreira/avancarDias'

export type PedidoCarreira = { tipo: 'avancar'; carreira: Carreira } | { tipo: 'parar' }
/** `fim` chega depois do último passo, por parada ou por pedido. */
export type RespostaCarreira = { tipo: 'passo'; passo: Passo } | { tipo: 'fim' } | { tipo: 'erro'; mensagem: string }

/** Tempo para ler os placares de um dia, em ms. Em um avanço longo, os dias passam mais rápido. */
const ritmo = (p: Passo, n: number) => (Object.keys(p.competicoes).length === 0 ? 60 : n <= 10 ? 450 : 130)

const responder = (r: RespostaCarreira) => self.postMessage(r)
let parar = false
let ocupado = false

self.onmessage = async ({ data }: MessageEvent<PedidoCarreira>) => {
  if (data.tipo === 'parar') {
    parar = true
    return
  }
  if (ocupado) return
  ocupado = true
  parar = false
  try {
    await avancarDias(data.carreira, {
      passo: (passo) => responder({ tipo: 'passo', passo }), parou: () => parar,
      esperar: (p, n) => new Promise((ok) => { setTimeout(ok, ritmo(p, n)) }),
    })
    ocupado = false
    responder({ tipo: 'fim' })
  } catch (e) {
    ocupado = false
    responder({ tipo: 'erro', mensagem: e instanceof Error ? e.message : String(e) })
  }
}
