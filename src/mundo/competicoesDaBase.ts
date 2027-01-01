import { BASE, GERACOES } from '../motor/constantes'
import { criarRng, escolherPeso, sortear, sortearEntre, type Rng } from '../motor/rng'
import { outraEquipe, type ConfigSerie, type Equipe } from '../motor/serie'
import { ATRIBUTOS, CATEGORIAS_BASE, POSICOES, type Atributo, type CategoriaBase, type Escalacao, type Jogador, type Mundo, type Posicao } from '../tipos'
import type { Jovem } from './base'
import type { Carreira } from './carreira'
import { overDaEscalacao } from './desempenho'
import { semEstatisticas, type NumerosJogador } from './estatisticas'
import type { ResumoJogo, ResumoSerie } from './simularSerie'
import { abrirCompeticoes, criarTemporada, jogarDia, sementeDoAno, seriesDoDia, type Temporada } from './temporada'

const CONVIDADO = 'convidado:'

/** Completa um time que não tem ninguém na posição. Não evolui nem aparece nos números. */
const convidado = (timeId: string, regiaoId: string, posicao: Posicao): Jogador => ({
  id: `${CONVIDADO}${timeId}:${posicao}`, nick: 'Convidado', timeId, regiaoId, posicao, idade: GERACOES.buraco.idadeDoNovo, potencial: BASE.convidado,
  atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, BASE.convidado])) as Record<Atributo, number>, maestrias: {},
})

/** O mundo de uma categoria: só os times que a têm, com os jovens no lugar dos jogadores. */
export function mundoDaBase(c: Carreira, cat: CategoriaBase): Mundo {
  const { jovens, times: categorias } = c.base!
  const times = c.mundo.times.filter((t) => categorias[t.id]?.[cat])
  const quantos = (ligaId: string) => times.filter((t) => t.ligaId === ligaId).length
  const competicoes = c.mundo.competicoesDaBase.filter((x) => x.categoria === cat && quantos(x.ligaId!) >= 2)
    // O número do pack conta todos os times da liga, e o meu pode não ter a categoria.
    .map((x) => ({ ...x, fases: x.fases.map((f) => (f.recebe === undefined ? { ...f, times: Math.min(f.times, quantos(x.ligaId!)) } : f)) }))
  const daCategoria = jovens.filter((j) => j.categoria === cat)
  const ocupadas = new Set(daCategoria.map((j) => `${j.timeId} ${j.posicao}`))
  const regiao = new Map(c.mundo.ligas.map((l) => [l.id, l.regiaoId]))
  const convidados = times.flatMap((t) => POSICOES.filter((p) => !ocupadas.has(`${t.id} ${p}`)).map((p) => convidado(t.id, regiao.get(t.ligaId)!, p)))
  return { ...c.mundo, times, competicoes, jogadores: [...daCategoria, ...convidados] }
}

/** A carreira vista de uma categoria, para as telas de tabela, jogos e estatísticas. Os times são todos: uma categoria encerrada continua no que já jogou. */
export function visaoDaBase(c: Carreira, cat: CategoriaBase): Carreira {
  const temporada = c.base!.temporadas[cat]
  const competicoes = mundoDaBase(c, cat).competicoes.filter((x) => temporada.competicoes[x.id])
  return { ...c, mundo: { ...c.mundo, competicoes }, temporada }
}

export const criarTemporadaDaBase = (c: Carreira, cat: CategoriaBase): Temporada =>
  criarTemporada(mundoDaBase(c, cat), c.temporada.numero, `${sementeDoAno(c.semente, c.temporada.numero)}:${cat}`, [])

const comResultado = (x: Temporada['competicoes'][string]) => x.fases.some((f) => f.series.some((s) => s.resultado))

/** A competição que a categoria do meu time está jogando. Nula entre duas. */
export const competicaoEmAndamento = (c: Carreira, cat: CategoriaBase) => c.mundo.competicoesDaBase.find((x) => {
  const estado = c.base!.temporadas[cat].competicoes[x.id]
  return estado !== undefined && !estado.classificacao && comResultado(estado) && estado.fases[0]!.times.includes(c.timeId)
})

/** Refaz as vagas do que ainda não começou, depois que uma categoria foi aberta ou fechada. */
export function refazerVagas(c: Carreira, cat: CategoriaBase): Carreira {
  const t = c.base!.temporadas[cat]
  const competicoes = Object.fromEntries(Object.entries(t.competicoes)
    .map(([id, x]) => [id, comResultado(x) ? x : { entradas: null, fases: [], classificacao: null, estatisticas: semEstatisticas() }]))
  return { ...c, base: { ...c.base!, temporadas: { ...c.base!.temporadas, [cat]: abrirCompeticoes(mundoDaBase(c, cat), { ...t, competicoes }) } } }
}

/** Joga as séries de hoje da academy e do trainee de todos os times. */
export function jogarDiaDaBase(c: Carreira): Carreira {
  for (const cat of CATEGORIAS_BASE) {
    const antes = c.base?.temporadas[cat]
    if (!antes || seriesDoDia(antes, c.dia).every((x) => x.serie.resultado)) continue
    const jogos = new Map<string, number>()
    const mundo = mundoDaBase(c, cat)
    const jogada = jogarDia(mundo, antes, c.dia, (config) => {
      const r = simularPorFormula(config)
      for (const x of r.jogos.flatMap((j) => j.stats)) jogos.set(x.jogadorId, (jogos.get(x.jogadorId) ?? 0) + 1)
      return r
    })
    const competicoes = Object.fromEntries(Object.entries(jogada.competicoes).map(([id, x]) => {
      if (x === antes.competicoes[id] || !Object.keys(x.estatisticas.jogadores).some((j) => j.startsWith(CONVIDADO))) return [id, x]
      const jogadores = Object.fromEntries(Object.entries(x.estatisticas.jogadores).filter(([j]) => !j.startsWith(CONVIDADO)))
      return [id, { ...x, estatisticas: { ...x.estatisticas, jogadores } }]
    }))
    const jovens = c.base!.jovens.map((j): Jovem => (jogos.has(j.id) ? { ...j, jogosNaSemana: j.jogosNaSemana + jogos.get(j.id)! } : j))
    c = { ...c, base: { ...c.base!, jovens, temporadas: { ...c.base!.temporadas, [cat]: { ...jogada, competicoes } } } }
  }
  return c
}

/** Tudo o que o jovem fez nas competições da base neste ano. Nulo se ainda não jogou. */
export function numerosDoJovem(c: Carreira, jovemId: string): NumerosJogador | null {
  const partes = CATEGORIAS_BASE.flatMap((cat) => Object.values(c.base?.temporadas[cat].competicoes ?? {})).flatMap((x) => x.estatisticas.jogadores[jovemId] ?? [])
  if (partes.length === 0) return null
  return partes.reduce((a, b) => ({
    jogos: a.jogos + b.jogos, vitorias: a.vitorias + b.vitorias, abates: a.abates + b.abates, mortes: a.mortes + b.mortes, assistencias: a.assistencias + b.assistencias,
  }))
}

/** Os campeões que cada um mais domina, sem repetir no jogo. */
function escolherCampeoes(config: ConfigSerie): ResumoJogo['campeoes'] {
  const usados = new Set<string>()
  const { campeoes } = config.mundo
  const escolher = (e: Escalacao) => Object.fromEntries(POSICOES.map((p) => {
    const { maestrias } = e.jogadores[p]
    const livres = campeoes.filter((x) => !usados.has(x.id))
    const daPosicao = livres.filter((x) => x.posicao === p || x.posicao2 === p)
    const melhor = (daPosicao.length > 0 ? daPosicao : livres).reduce((m, x) => ((maestrias[x.id] ?? 0) > (maestrias[m.id] ?? 0) ? x : m))
    usados.add(melhor.id)
    return [p, melhor.id]
  })) as Record<Posicao, string>
  return { a: escolher(config.escalacoes.a), b: escolher(config.escalacoes.b) }
}

function jogarUm(config: ConfigSerie, chanceDeA: number, rng: Rng): ResumoJogo {
  const vencedor: Equipe = sortear(rng) < chanceDeA ? 'a' : 'b'
  const { minimo, maximo, vantagem } = BASE.abates
  const quantos = (venceu: boolean) => Math.round(sortearEntre(rng, venceu ? minimo + vantagem : minimo, venceu ? maximo : maximo - vantagem))
  const abates = { a: quantos(vencedor === 'a'), b: quantos(vencedor === 'b') }
  const times = { a: POSICOES.map((p) => config.escalacoes.a.jogadores[p]), b: POSICOES.map((p) => config.escalacoes.b.jogadores[p]) }
  const linhas = { a: times.a.map((j) => ({ jogadorId: j.id, abates: 0, mortes: 0, assistencias: 0 })), b: times.b.map((j) => ({ jogadorId: j.id, abates: 0, mortes: 0, assistencias: 0 })) }
  const lugares = POSICOES.map((_, i) => i)
  // O expoente separa quem tem o atributo alto de quem tem o médio.
  const peso = (valor: number) => (valor / 50) ** BASE.expoenteDoAtributo
  for (const e of ['a', 'b'] as const) {
    for (let n = 0; n < abates[e]; n++) {
      const autor = escolherPeso(rng, lugares, (i) => peso(times[e][i]!.atributos.mecanica) * BASE.pesoDeAbate[POSICOES[i]!])
      linhas[e][autor]!.abates++
      linhas[outraEquipe(e)][Math.floor(sortear(rng) * lugares.length)]!.mortes++
      let ajudantes = lugares.filter((i) => i !== autor)
      for (let k = Math.floor(sortearEntre(rng, 1, 4)); k > 0; k--) {
        const quem = escolherPeso(rng, ajudantes, (i) => peso((times[e][i]!.atributos.teamfight + times[e][i]!.atributos.macro) / 2))
        linhas[e][quem]!.assistencias++
        ajudantes = ajudantes.filter((i) => i !== quem)
      }
    }
  }
  return { vencedor, minutos: Math.round(sortearEntre(rng, 24, 40)), abates, campeoes: escolherCampeoes(config), bans: [], stats: [...linhas.a, ...linhas.b] }
}

/** Uma série só com contas, sem draft nem mapa: a força decide a chance, e os números saem dos atributos. */
export function simularPorFormula(config: ConfigSerie): ResumoSerie {
  const diferenca = overDaEscalacao(config.escalacoes.a) - overDaEscalacao(config.escalacoes.b)
  const chance = 1 / (1 + Math.exp(-BASE.pesoOver * diferenca))
  const placar = { a: 0, b: 0 }
  const jogos: ResumoJogo[] = []
  const paraVencer = (config.melhorDe + 1) / 2
  while (Math.max(placar.a, placar.b) < paraVencer) {
    const jogo = jogarUm(config, chance, criarRng(`${config.semente}:jogo${jogos.length + 1}`))
    jogos.push(jogo)
    placar[jogo.vencedor]++
  }
  return { placar, vencedor: placar.a > placar.b ? 'a' : 'b', jogos }
}

