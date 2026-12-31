import type { Lado } from '../tipos'
import type { Decisao } from './decisoes'
import { valorEsperado } from './decisoesIA'
import { chanceJogada, type EstadoPartida, type Jogada, type Neutro } from './estado'

export type Fator = 'elenco' | 'maestria' | 'draft' | 'patch' | 'estado' | 'inicio' | 'decisoes' | 'objetivos'

/** Soma do peso de cada fator. Positivo favorece o azul; negativo, o vermelho. */
export type RegistroFatores = Record<Fator, number>

export interface ResumoPartida {
  /** Os três fatores que mais pesaram, do maior para o menor. */
  fatores: { fator: Fator; favorece: Lado; peso: number; texto: string }[]
  /** Aviso para quando os três fatores, somados, favoreciam quem perdeu. */
  zebra: string | null
  destaqueId: string
}

const NEUTROS: [Fator, Neutro, number][] = [
  ['elenco', 'elenco', 1],
  ['maestria', 'maestria', 1],
  ['draft', 'draft', 1],
  ['patch', 'patch', 1],
  ['estado', 'estado', 1],
  // A vantagem de ouro é em boa parte consequência dos outros fatores.
  ['inicio', 'ouro', 0.4],
  ['objetivos', 'objetivos', 1],
]

const TEXTOS: Record<Fator, (time: string) => string> = {
  elenco: (t) => `${t} tinha jogadores melhores.`,
  maestria: (t) => `${t} jogou com campeões que domina mais.`,
  draft: (t) => `${t} montou uma composição melhor no draft.`,
  patch: (t) => `${t} usou campeões mais fortes no patch atual.`,
  estado: (t) => `${t} estava em um dia melhor.`,
  inicio: (t) => `${t} aproveitou melhor a vantagem de ouro.`,
  decisoes: (t) => `${t} tomou decisões melhores durante o jogo.`,
  objetivos: (t) => `${t} ganhou força com dragões e Colosso.`,
}

export const criarRegistro = (): RegistroFatores => ({
  elenco: 0, maestria: 0, draft: 0, patch: 0, estado: 0, inicio: 0, decisoes: 0, objetivos: 0,
})

/** Mede quanto cada fator mudou a chance de uma disputa que valia `valor` em ouro. */
export function registrarDisputa(e: EstadoPartida, azul: Jogada, vermelho: Jogada, valor: number) {
  const real = chanceJogada(e, 'azul', azul, vermelho)
  for (const [fator, neutro, escala] of NEUTROS) {
    e.registro[fator] += (real - chanceJogada(e, 'azul', azul, vermelho, neutro)) * valor * escala
  }
}

/** O lado que fugiu da melhor opção perde a diferença de valor. */
export function registrarDecisao(e: EstadoPartida, d: Decisao, escolhas: Record<Lado, string>) {
  const perda = (l: Lado) => {
    const valores = d.opcoes[l].map((o) => ({ id: o.id, valor: valorEsperado(d, l, o) }))
    return Math.max(...valores.map((v) => v.valor)) - valores.find((v) => v.id === escolhas[l])!.valor
  }
  e.registro.decisoes += (perda('vermelho') - perda('azul')) * 0.5
}

export function resumirPartida(e: EstadoPartida): ResumoPartida {
  const vencedor = e.vencedor
  if (!vencedor) throw new Error('A partida ainda não terminou.')
  const nome = (l: Lado) =>
    e.config.mundo.times.find((t) => t.id === e.config.escalacoes[l].timeId)?.nome ?? (l === 'azul' ? 'Azul' : 'Vermelho')

  const fatores = (Object.keys(e.registro) as Fator[])
    .map((fator) => {
      const favorece: Lado = e.registro[fator] >= 0 ? 'azul' : 'vermelho'
      return { fator, favorece, peso: Math.abs(e.registro[fator]), texto: TEXTOS[fator](nome(favorece)) }
    })
    .sort((a, b) => b.peso - a.peso)
    .slice(0, 3)

  const perdedor: Lado = vencedor === 'azul' ? 'vermelho' : 'azul'
  const saldo = fatores.reduce((n, f) => n + (f.favorece === vencedor ? f.peso : -f.peso), 0)
  const zebra = saldo < 0 ? `O jogo pendia para ${nome(perdedor)}, mas ${nome(vencedor)} venceu as disputas que decidiram.` : null

  const doVencedor = new Set(Object.values(e.config.escalacoes[vencedor].jogadores).map((j) => j.id))
  const abatesDoTime = Math.max(1, e.stats.filter((s) => doVencedor.has(s.jogadorId)).reduce((n, s) => n + s.abates, 0))
  const nota = (s: EstadoPartida['stats'][number]) =>
    s.abates * 2 + s.assistencias * 1.2 - s.mortes * 1.5 + ((s.abates + s.assistencias) / abatesDoTime) * 4 + s.ouro / 4000
  const destaque = e.stats.filter((s) => doVencedor.has(s.jogadorId)).reduce((a, b) => (nota(b) > nota(a) ? b : a))
  return { fatores, zebra, destaqueId: destaque.jogadorId }
}
