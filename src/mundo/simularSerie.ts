import { politicaIA, type Estilo } from '../motor/decisoesIA'
import { distribuirPosicoes, iniciarDraft } from '../motor/draft'
import { completarDraft } from '../motor/draftIA'
import { simularPartida, type EstadoPartida } from '../motor/partida'
import { criarRng, sortear } from '../motor/rng'
import {
  bloqueados, criarSerie, definirLados, equipeDoLado, escalacoesDoJogo, escolhaIA, jogoDecisivo, ladoDaEquipe, outraEquipe, quemEscolhe,
  registrarJogo, sementeDoJogo, vencedorDaSerie, type ConfigSerie, type Equipe, type LadosDoJogo,
} from '../motor/serie'
import type { Escalacao, Lado, Posicao } from '../tipos'

/** O que fica guardado de um jogo na carreira. */
export interface JogoGuardado {
  vencedor: Equipe
  minutos: number
  abates: Record<Equipe, number>
  campeoes: Record<Equipe, Record<Posicao, string>>
}

/** O jogo com os números que só entram nas somas da competição. */
export interface ResumoJogo extends JogoGuardado {
  bans: string[]
  /** Cinco do time a e depois cinco do b. */
  stats: { jogadorId: string; abates: number; mortes: number; assistencias: number }[]
}

export interface ResumoSerie<Jogo = ResumoJogo> {
  placar: Record<Equipe, number>
  vencedor: Equipe
  jogos: Jogo[]
}

const ESTILOS: Estilo[] = ['agressivo', 'medio', 'passivo']
/** Cada time muda de estilo de um jogo para outro. Os três têm chances parecidas. */
const estiloDo = (semente: string, e: Equipe) => ESTILOS[Math.floor(sortear(criarRng(`${semente}:estilo:${e}`)) * ESTILOS.length)]!
const qualidade = (e: Escalacao) => (e.tecnico + e.analista) / 2

export function resumirJogo(p: EstadoPartida, lados: LadosDoJogo, bans: Record<Lado, string[]>): ResumoJogo {
  const abates = (l: Lado) => (l === 'azul' ? p.stats.slice(0, 5) : p.stats.slice(5)).reduce((n, s) => n + s.abates, 0)
  const [a, b] = [ladoDaEquipe(lados, 'a'), ladoDaEquipe(lados, 'b')]
  const stats = a === 'azul' ? p.stats : [...p.stats.slice(5), ...p.stats.slice(0, 5)]
  return {
    vencedor: equipeDoLado(lados, p.vencedor!),
    minutos: p.minuto,
    abates: { a: abates(a), b: abates(b) },
    campeoes: { a: p.config.campeoes[a], b: p.config.campeoes[b] },
    bans: [...bans.azul, ...bans.vermelho],
    stats: stats.map(({ jogadorId, abates, mortes, assistencias }) => ({ jogadorId, abates, mortes, assistencias })),
  }
}

/** A mesma série vista com os dois times trocados. */
export function inverterSerie(s: ResumoSerie): ResumoSerie {
  const trocar = <T,>({ a, b }: Record<Equipe, T>): Record<Equipe, T> => ({ a: b, b: a })
  return {
    placar: trocar(s.placar),
    vencedor: outraEquipe(s.vencedor),
    jogos: s.jogos.map((j) => ({
      ...j, vencedor: outraEquipe(j.vencedor), abates: trocar(j.abates), campeoes: trocar(j.campeoes),
      stats: [...j.stats.slice(5), ...j.stats.slice(0, 5)],
    })),
  }
}

/** Uma série inteira entre dois times da IA. */
export function simularSerie(config: ConfigSerie): ResumoSerie {
  const { mundo, patch } = config
  const jogos: ResumoJogo[] = []
  let serie = criarSerie(config)
  let vencedor = vencedorDaSerie(serie)
  while (!vencedor) {
    const semente = sementeDoJogo(serie)
    const escolha = escolhaIA(serie)
    const lados = definirLados(quemEscolhe(serie), escolha, escolhaIA(serie, escolha))
    const escalacoes = escalacoesDoJogo(serie, lados)
    const { bans, picks } = completarDraft(
      iniciarDraft(lados.primeiro, bloqueados(serie)), { mundo, escalacoes, patch }, criarRng(`${semente}:draft`),
    )
    const posicionar = (l: Lado) => distribuirPosicoes(picks[l], escalacoes[l], mundo.campeoes)
    const politica = (l: Lado) => politicaIA(estiloDo(semente, equipeDoLado(lados, l)), qualidade(escalacoes[l]))
    const partida = simularPartida(
      {
        semente, mundo, escalacoes, patch, decisivo: jogoDecisivo(serie),
        campeoes: { azul: posicionar('azul'), vermelho: posicionar('vermelho') },
      },
      { azul: politica('azul'), vermelho: politica('vermelho') },
    )
    const jogo = resumirJogo(partida, lados, bans)
    const { minutos, abates } = jogo
    jogos.push(jogo)
    serie = registrarJogo(serie, { lados, campeoes: partida.config.campeoes, vencedor: jogo.vencedor, minutos, abates })
    vencedor = vencedorDaSerie(serie)
  }
  return { placar: serie.placar, vencedor, jogos }
}
