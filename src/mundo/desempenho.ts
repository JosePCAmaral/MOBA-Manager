import { ESTADO, MAESTRIA } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import type { ConfigSerie, Equipe } from '../motor/serie'
import { POSICOES, type Escalacao } from '../tipos'
import type { ResumoJogo, ResumoSerie } from './simularSerie'
import { limitarEnergia, limitarForma, limitarMoral, type Sala } from './vestiario'

/** A chance de o meu time vencer, só pelo over. */
export const chanceEsperada = (meuOver: number, overRival: number) => 1 / (1 + Math.exp(-ESTADO.pesoOver * (meuOver - overRival)))

const overMedio = (e: Escalacao) => POSICOES.reduce((s, p) => s + calcularOver(e.jogadores[p]), 0) / POSICOES.length
const saldo = (s: ResumoJogo['stats'][number]) => s.abates + s.assistencias / 2 - s.mortes

/** O que um jogador fez na série. */
interface Atuacao { equipe: Equipe; notas: number[]; campeoes: string[] }

/**
 * Forma, moral, energia e maestria de quem jogou. Quem jogou vem dos números de cada jogo, para valer depois de uma troca.
 * `moral` é o que a série acumulou por pedidos negados no draft.
 */
export function aplicarSerie(s: Sala, config: ConfigSerie, r: ResumoSerie, semana: number, moral: Record<string, number> = {}): Sala {
  const over = { a: overMedio(config.escalacoes.a), b: overMedio(config.escalacoes.b) }
  const esperado = { a: chanceEsperada(over.a, over.b), b: chanceEsperada(over.b, over.a) }

  const atuacoes = new Map<string, Atuacao>()
  for (const jogo of r.jogos) {
    jogo.stats.forEach((x, i) => {
      const equipe: Equipe = i < POSICOES.length ? 'a' : 'b'
      const lugar = i % POSICOES.length
      const rival = jogo.stats[equipe === 'a' ? i + POSICOES.length : lugar]!
      const atuacao = atuacoes.get(x.jogadorId) ?? { equipe, notas: [], campeoes: [] }
      const resultado = (jogo.vencedor === equipe ? 1 : 0) - esperado[equipe]
      atuacao.notas.push(ESTADO.notaResultado * resultado + ESTADO.notaAtuacao * Math.tanh((saldo(x) - saldo(rival)) / ESTADO.escalaAtuacao))
      atuacao.campeoes.push(jogo.campeoes[equipe][POSICOES[lugar]!])
      atuacoes.set(x.jogadorId, atuacao)
    })
  }
  if (atuacoes.size === 0) return s

  const jogadores = { ...s.vestiario.jogadores }
  for (const [id, { equipe, notas, campeoes }] of atuacoes) {
    const e = jogadores[id]!
    const ultimas = [...e.ultimas, ...notas].slice(-ESTADO.jogosDaForma)
    const daSerie = ESTADO.moralPorSerie * ((r.vencedor === equipe ? 1 : 0) - esperado[equipe])
    jogadores[id] = {
      ...e, ultimas,
      // Um jogo que falta conta zero.
      forma: limitarForma((ESTADO.formaMaxima * ultimas.reduce((n, x) => n + x, 0)) / ESTADO.jogosDaForma),
      moral: limitarMoral(e.moral + daSerie + (moral[id] ?? 0)),
      energia: limitarEnergia(e.energia - ESTADO.energiaPorJogo * notas.length),
      jogosNaSemana: e.jogosNaSemana + notas.length,
      usos: { ...e.usos, ...Object.fromEntries(campeoes.map((c) => [c, semana])) },
    }
  }
  const comMaestria = s.mundo.jogadores.map((j) => {
    const atuacao = atuacoes.get(j.id)
    if (!atuacao) return j
    const maestrias = { ...j.maestrias }
    for (const c of atuacao.campeoes) maestrias[c] = somarMaestria(maestrias[c] ?? 0, MAESTRIA.porJogo)
    return { ...j, maestrias }
  })
  return { ...s, mundo: { ...s.mundo, jogadores: comMaestria }, vestiario: { ...s.vestiario, jogadores } }
}

/** Com uma casa decimal, de 0 a 100. */
export const somarMaestria = (atual: number, mais: number) => Math.min(100, Math.max(0, Math.round((atual + mais) * 10) / 10))
