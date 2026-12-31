import { POSICOES } from '../tipos'
import type { ResumoSerie } from './simularSerie'

export interface NumerosJogador { jogos: number; vitorias: number; abates: number; mortes: number; assistencias: number }
export interface NumerosCampeao { escolhas: number; vitorias: number; bans: number }

/** As somas de uma competição. Quem não jogou não aparece. */
export interface Estatisticas {
  jogadores: Record<string, NumerosJogador>
  campeoes: Record<string, NumerosCampeao>
}

export const semEstatisticas = (): Estatisticas => ({ jogadores: {}, campeoes: {} })

export function somarSerie(e: Estatisticas, serie: ResumoSerie): Estatisticas {
  const jogadores = { ...e.jogadores }
  const campeoes = { ...e.campeoes }
  const campeao = (id: string, mais: Partial<NumerosCampeao>) => {
    const { escolhas, vitorias, bans } = campeoes[id] ?? { escolhas: 0, vitorias: 0, bans: 0 }
    campeoes[id] = { escolhas: escolhas + (mais.escolhas ?? 0), vitorias: vitorias + (mais.vitorias ?? 0), bans: bans + (mais.bans ?? 0) }
  }
  for (const jogo of serie.jogos) {
    jogo.stats.forEach((s, i) => {
      const n = jogadores[s.jogadorId] ?? { jogos: 0, vitorias: 0, abates: 0, mortes: 0, assistencias: 0 }
      jogadores[s.jogadorId] = {
        jogos: n.jogos + 1,
        vitorias: n.vitorias + (jogo.vencedor === (i < POSICOES.length ? 'a' : 'b') ? 1 : 0),
        abates: n.abates + s.abates,
        mortes: n.mortes + s.mortes,
        assistencias: n.assistencias + s.assistencias,
      }
    })
    for (const equipe of ['a', 'b'] as const) {
      for (const id of Object.values(jogo.campeoes[equipe])) campeao(id, { escolhas: 1, vitorias: jogo.vencedor === equipe ? 1 : 0 })
    }
    for (const id of jogo.bans) campeao(id, { bans: 1 })
  }
  return { jogadores, campeoes }
}
