import type { Mundo } from '../tipos'
import type { Motor, ResultadoJogo, ResultadoMuitos } from './confrontar'
import type { Mensagem } from './motor.worker'

interface Resposta { id: number; progresso?: number; resultado?: unknown; erro?: string }
interface Espera { ok: (v: unknown) => void; falha: (e: Error) => void; progresso?: ((n: number) => void) | undefined }

/** Roda as simulações fora da tela, para ela não travar. */
export function criarMotorWorker(mundo: Mundo): Motor {
  const worker = new Worker(new URL('./motor.worker.ts', import.meta.url), { type: 'module' })
  const esperas = new Map<number, Espera>()
  let proximo = 1

  worker.onmessage = ({ data }: MessageEvent<Resposta>) => {
    const espera = esperas.get(data.id)
    if (!espera) return
    if (data.progresso !== undefined) return espera.progresso?.(data.progresso)
    esperas.delete(data.id)
    if (data.erro !== undefined) espera.falha(new Error(data.erro))
    else espera.ok(data.resultado)
  }
  worker.onerror = () => {
    for (const e of esperas.values()) e.falha(new Error('A simulação parou de responder.'))
    esperas.clear()
  }

  const enviar = (m: Mensagem) => worker.postMessage(m)
  const pedir = <T,>(criar: (id: number) => Mensagem, progresso?: (n: number) => void) =>
    new Promise<T>((ok, falha) => {
      const id = proximo++
      esperas.set(id, { ok: ok as (v: unknown) => void, falha, progresso })
      enviar(criar(id))
    })

  enviar({ id: 0, tipo: 'mundo', mundo })
  return {
    simular: (pedido) => pedir<ResultadoJogo>((id) => ({ id, tipo: 'um', pedido })),
    simularMuitos: (pedido, jogos, progresso) =>
      pedir<ResultadoMuitos>((id) => ({ id, tipo: 'muitos', pedido, jogos }), progresso),
  }
}
