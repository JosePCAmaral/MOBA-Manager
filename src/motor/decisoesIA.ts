import type { Lado } from '../tipos'
import { DECISOES } from './constantes'
import type { Decisao, Opcao } from './decisoes'
import { outroLado } from './draft'
import type { EstadoPartida } from './estado'
import { criarRng, sortearNormal } from './rng'

export type Estilo = 'agressivo' | 'medio' | 'passivo'
/** Devolve o id da opção escolhida. */
export type Politica = (d: Decisao, lado: Lado, e: EstadoPartida) => string

/** Quanto a opção rende em média, em ouro, supondo que o rival dispute mais quando está melhor. */
export function valorEsperado(d: Decisao, lado: Lado, opcao: Opcao): number {
  const rival = outroLado(lado)
  const { premio, compensacao } = d.valores[lado]
  const premioRival = d.valores[rival].premio
  const chanceRival = Math.max(...d.opcoes[rival].filter((o) => o.postura === 'disputar').map((o) => o.chance))
  const disputa = Math.min(0.9, Math.max(0.1, 0.6 + (chanceRival - 0.5) * 2))
  const cede = (1 - disputa) / 2
  if (opcao.postura === 'disputar') {
    const luta = opcao.chance * (premio + DECISOES.valorLuta) - (1 - opcao.chance) * (premioRival + DECISOES.valorLuta)
    return disputa * luta + (1 - disputa) * premio
  }
  const perda = disputa * premioRival + cede * DECISOES.ouroCeder
  if (opcao.postura === 'trocar') return opcao.chance * compensacao - (1 - opcao.chance) * DECISOES.custoTrocaFalha - perda
  return DECISOES.ouroCeder - perda
}

function escolher(d: Decisao, lado: Lado, ajuste: (o: Opcao) => number): string {
  const notas = d.opcoes[lado].map((o) => ({ id: o.id, nota: valorEsperado(d, lado, o) + ajuste(o) }))
  return notas.reduce((a, b) => (b.nota > a.nota ? b : a)).id
}

export function politicaIA(estilo: Estilo, qualidade: number): Politica {
  const { pior, melhor } = DECISOES.erroIA
  const erro = pior + ((melhor - pior) * (qualidade - 1)) / 98
  const favorita = estilo === 'agressivo' ? 'disputar' : estilo === 'passivo' ? 'ceder' : null
  return (d, lado, e) => {
    const r = criarRng(`${e.config.semente}:ia:${d.id}:${lado}`)
    return escolher(d, lado, (o) => sortearNormal(r, 0, erro) + (o.postura === favorita ? DECISOES.viesEstilo : 0))
  }
}

/** Sempre a opção de maior valor esperado, sem erro. */
export const politicaOtima: Politica = (d, lado) => escolher(d, lado, () => 0)
