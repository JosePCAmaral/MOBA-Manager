import type { Carreira } from '../mundo/carreira'
import type { PedidoCarreira, RespostaCarreira } from './carreira.worker'
import type { Passo } from './carreira/avancarDias'

/** Joga os dias seguintes, um passo por dia, até uma parada ou um pedido para parar. */
export interface Avancador {
  avancar(c: Carreira, passo: (p: Passo) => void): Promise<void>
  /** O dia em andamento ainda termina. */
  parar(): void
}

/** Avança fora da tela, para ela não travar. */
export function criarAvancador(): Avancador {
  let worker: Worker | null = null
  const enviar = (p: PedidoCarreira) => worker?.postMessage(p)
  return {
    avancar: (carreira, passo) => new Promise((ok, falha) => {
      const w = (worker ??= new Worker(new URL('./carreira.worker.ts', import.meta.url), { type: 'module' }))
      const falhar = (mensagem: string) => {
        // Um worker que falhou não é reaproveitado.
        w.terminate()
        worker = null
        falha(new Error(mensagem))
      }
      w.onmessage = ({ data }: MessageEvent<RespostaCarreira>) => {
        if (data.tipo === 'passo') passo(data.passo)
        else if (data.tipo === 'fim') ok()
        else falhar(data.mensagem)
      }
      w.onerror = () => falhar('A simulação parou de responder.')
      enviar({ tipo: 'avancar', carreira })
    }),
    parar: () => enviar({ tipo: 'parar' }),
  }
}
