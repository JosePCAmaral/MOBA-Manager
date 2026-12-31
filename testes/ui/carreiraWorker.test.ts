import { afterEach, expect, it, vi } from 'vitest'
import type { Carreira } from '../../src/mundo/carreira'
import { criarAvancador } from '../../src/ui/carreiraWorker'

const abertos: Falso[] = []
class Falso {
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  pedidos: { tipo: string }[] = []
  encerrado = false
  constructor() { abertos.push(this) }
  postMessage(p: { tipo: string }) { this.pedidos.push(p) }
  terminate() { this.encerrado = true }
  responder(data: unknown) { this.onmessage?.({ data }) }
}
const carreira = (id: string) => ({ id }) as Carreira
const passo = { tipo: 'passo', passo: { dia: 1, competicoes: {}, parada: null } }

afterEach(() => { vi.unstubAllGlobals(); abertos.length = 0 })

it('um avanço novo com o antigo ainda em andamento não recebe nada do antigo', async () => {
  vi.stubGlobal('Worker', Falso)
  const a = criarAvancador()
  const [antigos, novos] = [vi.fn(), vi.fn()]
  const antigo = a.avancar(carreira('antiga'), antigos)
  a.parar()
  const novo = a.avancar(carreira('nova'), novos)
  await antigo
  expect(abertos).toHaveLength(2)
  expect(abertos[0]!.encerrado).toBe(true)
  abertos[0]!.responder(passo)
  abertos[0]!.responder({ tipo: 'fim' })
  expect(antigos).not.toHaveBeenCalled()
  expect(novos).not.toHaveBeenCalled()
  abertos[1]!.responder(passo)
  abertos[1]!.responder({ tipo: 'fim' })
  await novo
  expect(novos).toHaveBeenCalledTimes(1)
})

it('os botões da tela dos placares chegam ao worker', () => {
  vi.stubGlobal('Worker', Falso)
  const a = criarAvancador()
  void a.avancar(carreira('c'), vi.fn())
  a.continuar()
  a.pular()
  a.parar()
  expect(abertos[0]!.pedidos.map((p) => p.tipo)).toEqual(['avancar', 'continuar', 'pular', 'parar'])
})

it('depois de terminar, o mesmo worker serve para o próximo avanço', async () => {
  vi.stubGlobal('Worker', Falso)
  const a = criarAvancador()
  const um = a.avancar(carreira('c'), vi.fn())
  abertos[0]!.responder({ tipo: 'fim' })
  await um
  void a.avancar(carreira('c'), vi.fn())
  expect(abertos).toHaveLength(1)
  expect(abertos[0]!.pedidos).toHaveLength(2)
})
