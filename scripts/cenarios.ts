// Cenários de balanceamento, usados pelo relatório e pelos testes.
import { identificarPlano, type Composicao, type Plano } from '../src/motor/composicao'
import { ENTROSAMENTO } from '../src/motor/constantes'
import { politicaIA, politicaOtima, type Politica } from '../src/motor/decisoesIA'
import { distribuirPosicoes, iniciarDraft } from '../src/motor/draft'
import { completarDraft } from '../src/motor/draftIA'
import { indexar, obterCampeao } from '../src/motor/indice'
import { simularPartida } from '../src/motor/partida'
import { criarRng } from '../src/motor/rng'
import { gerarMaestrias } from '../src/pack/completar'
import { lerPack } from '../src/pack/lerPack'
import { ATRIBUTOS, POSICOES, type Atributo, type Escalacao, type Jogador, type Lado, type Mundo, type Posicao } from '../src/tipos'
import { carregarPack } from './carregarPack'

export interface Resultado {
  nome: string
  meta: [number, number]
  valor: number
  /** Texto extra para o relatório. */
  detalhe?: string
}

export interface Lados {
  over: number
  politica: Politica
  staff: number
  /** Nota de 0 a 100. Sem ela, é a neutra. */
  entrosamento?: number
}

/** Time com todos os atributos iguais ao over. A pool muda a cada jogo e é a mesma nos dois lados. */
function escalacao(mundo: Mundo, lado: Lado, l: Lados, sementePool: string): Escalacao {
  const jogadores = Object.fromEntries(
    POSICOES.map((posicao): [Posicao, Jogador] => {
      const atributos = Object.fromEntries(ATRIBUTOS.map((a) => [a, l.over])) as Record<Atributo, number>
      const pool = { id: `${sementePool}:${posicao}`, posicao }
      return [posicao, { id: `${lado}-${posicao}`, nick: posicao, timeId: lado, regiaoId: '', posicao, idade: 22, potencial: 90, atributos, maestrias: gerarMaestrias(pool, {}, mundo.campeoes) }]
    }),
  ) as Record<Posicao, Jogador>
  const entrosamento = ((l.entrosamento ?? ENTROSAMENTO.inicial) - ENTROSAMENTO.inicial) * ENTROSAMENTO.porPonto
  const estados = Object.fromEntries(Object.values(jogadores).map((j) => [j.id, { forma: 0, moral: 0, energia: 0, entrosamento }]))
  return { timeId: lado, jogadores, reservas: [], estados, tecnico: l.staff, analista: l.staff }
}

const media = politicaIA('medio', 50)
export const normal: Lados = { over: 75, politica: media, staff: 50 }

export function carregarMundo(): Mundo {
  const { mundo, problemas } = lerPack(carregarPack('packs/base'))
  if (!mundo) throw new Error(JSON.stringify(problemas))
  return mundo
}

/** Um jogo completo, com draft da IA. O azul sempre escolhe primeiro. */
export function jogar(mundo: Mundo, semente: string, ficha: Record<Lado, Lados>) {
  const escalacoes = { azul: escalacao(mundo, 'azul', ficha.azul, semente), vermelho: escalacao(mundo, 'vermelho', ficha.vermelho, semente) }
  const draft = completarDraft(iniciarDraft('azul', []), { mundo, escalacoes, patch: {} }, criarRng(semente))
  const time = (l: Lado) => distribuirPosicoes(draft.picks[l], escalacoes[l], mundo.campeoes)
  const escolhidos = { azul: time('azul'), vermelho: time('vermelho') }
  const partida = simularPartida(
    { semente, mundo, escalacoes, campeoes: escolhidos, patch: {}, decisivo: false },
    { azul: ficha.azul.politica, vermelho: ficha.vermelho.politica },
  )
  return { draft, escolhidos, partida }
}

export function medir(jogos: number): Resultado[] {
  const mundo = carregarMundo()
  const indice = indexar(mundo)
  const campeoes = new Map<string, { jogos: number; vitorias: number }>()
  const planos = new Map<Plano, { jogos: number; vitorias: number }>()
  let minutos = 0
  let abates = 0
  let assistencias = 0
  let decisoes = 0
  let total = 0

  /** Porcentagem de vitórias do time A, que joga metade dos jogos em cada lado. */
  function cenario(nome: string, a: Lados, b: Lados, parelho: boolean, alternar = true): number {
    let vitorias = 0
    for (let i = 0; i < jogos; i++) {
      const semente = `${nome}:${i}`
      const ladoA: Lado = alternar && i % 2 === 1 ? 'vermelho' : 'azul'
      const ficha = { azul: ladoA === 'azul' ? a : b, vermelho: ladoA === 'azul' ? b : a }
      const { draft, escolhidos, partida: e } = jogar(mundo, semente, ficha)
      if (e.vencedor === ladoA) vitorias++
      if (!parelho) continue
      total++
      minutos += e.minuto
      decisoes += e.totalDecisoes
      abates += e.stats.reduce((s, x) => s + x.abates, 0)
      assistencias += e.stats.reduce((s, x) => s + x.assistencias, 0)
      const comp = (l: Lado) => Object.fromEntries(POSICOES.map((p) => [p, obterCampeao(indice, escolhidos[l][p])])) as Composicao
      const plano = { azul: identificarPlano(comp('azul'), indice.referencia), vermelho: identificarPlano(comp('vermelho'), indice.referencia) }
      for (const l of ['azul', 'vermelho'] as Lado[]) {
        const venceu = e.vencedor === l ? 1 : 0
        for (const id of draft.picks[l]) somar(campeoes, id, venceu)
        if (plano.azul !== plano.vermelho) somar(planos, plano[l], venceu)
      }
    }
    return (vitorias / jogos) * 100
  }

  const r: Resultado[] = []
  const meta = (nome: string, min: number, max: number, valor: number, detalhe?: string) =>
    r.push({ nome, meta: [min, max], valor, ...(detalhe && { detalhe }) })

  meta('Times iguais, vitórias do azul (%)', 48, 52, cenario('iguais', normal, normal, true, false))
  meta('Time com +5 de over (%)', 65, 75, cenario('mais5', { ...normal, over: 80 }, normal, false))
  meta('Time com +10 de over (%)', 82, 92, cenario('mais10', { ...normal, over: 85 }, normal, false))
  meta('Staff 99 contra 1, só no draft (%)', 60, 70, cenario('draft', { ...normal, staff: 99 }, { ...normal, staff: 1 }, false))
  meta('Entrosamento 75 contra 60 (%)', 50, 53, cenario('entrosamento', { ...normal, entrosamento: 75 }, normal, false))
  meta('Agressivo contra médio (%)', 48, 52, cenario('agressivo', { ...normal, politica: politicaIA('agressivo', 50) }, normal, true))
  meta('Passivo contra médio (%)', 48, 52, cenario('passivo', { ...normal, politica: politicaIA('passivo', 50) }, normal, true))
  meta('Decisões ótimas contra IA média (%)', 52, 58, cenario('otima', { ...normal, politica: politicaOtima }, normal, true))
  meta('Duração média (min)', 28, 34, minutos / total)
  meta('Abates por jogo', 18, 35, abates / total)
  meta('Assistências por abate', 1.8, 2.5, assistencias / abates)
  meta('Decisões por jogo', 5, 7, decisoes / total)
  for (const [plano, x] of [...planos].sort()) {
    meta(`Plano ${plano} (%)`, 46, 54, (x.vitorias / x.jogos) * 100, `${x.jogos} jogos`)
  }

  const fora: string[] = []
  for (const [id, x] of campeoes) {
    if (x.jogos < 200) continue
    const taxa = (x.vitorias / x.jogos) * 100
    const margem = (2 * 50) / Math.sqrt(x.jogos)
    if (taxa < 44 - margem || taxa > 56 + margem) fora.push(`${obterCampeao(indice, id).nome} ${taxa.toFixed(0)}% (${x.jogos})`)
  }
  const usados = [...campeoes.values()].filter((x) => x.jogos >= 200).length
  meta('Campeões fora de 44% a 56%', 0, 0, fora.length, `${usados} campeões medidos. ${fora.join(', ')}`)
  return r
}

function somar<K>(m: Map<K, { jogos: number; vitorias: number }>, k: K, venceu: number) {
  const x = m.get(k) ?? { jogos: 0, vitorias: 0 }
  x.jogos++
  x.vitorias += venceu
  m.set(k, x)
}

export const dentro = (x: Resultado) => x.valor >= x.meta[0] && x.valor <= x.meta[1]
