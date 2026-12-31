import type { Competicao, FaseCompeticao, Mundo, Vaga } from '../tipos'
import { FORMATOS, type ConfigFase } from './formatos/formato'
import { calcularRanking, etapasEncerradas, pontosDoAno } from './ranking'
import type { Temporada } from './temporada'

/**
 * Quem entra em cada fase da competição, na ordem das vagas. Só pode ser chamada com as competições anteriores encerradas.
 * As fases mais adiantadas são resolvidas primeiro: quem já vai direto não disputa a entrada.
 */
export function resolverVagas(mundo: Mundo, t: Temporada, c: Competicao): Record<string, string[]> {
  const dentro = new Set<string>()
  const porFase: Record<string, string[]> = {}
  const ranking = calcularRanking(mundo, t)
  const ligaDoTime = (id: string) => mundo.times.find((x) => x.id === id)!.ligaId
  const proximoEmPontos = (liga: string) => pontosDoAno(mundo, t, liga).map((x) => x.timeId).find((x) => !dentro.has(x))
  const cedidas = c.fases.reduce((n, f) => n + (f.pioresLigas ?? 0), 0)

  for (const f of [...c.fases].reverse()) {
    const times: string[] = (porFase[f.id] = [])
    if (f.vagas.length === 0) continue
    const recebidos = c.fases.find((x) => x.id === f.recebe)?.avancam ?? 0
    const lugares = f.times - recebidos + cedidas
    const entrar = (id: string | undefined) => {
      if (id === undefined || dentro.has(id) || times.length >= lugares) return
      dentro.add(id)
      times.push(id)
    }
    const ligas = new Set<string>()
    for (const v of f.vagas) {
      const dono = v.ligaDe && donoDaVaga(t, v, ligaDoTime)
      const liga = v.ligaId ?? ligaDoTime(dono!)
      ligas.add(liga)
      if (v.origem === 'liga') ranking.times.filter((x) => ligaDoTime(x.id) === liga).forEach((x) => entrar(x.id))
      else if (v.origem === 'classificacao') entrar(etapaDa(mundo, t, liga, v.etapa!)[v.posicao! - 1])
      else if (v.origem === 'pontos') entrar(proximoEmPontos(liga))
      else entrar(!dentro.has(dono!) && foiAosPlayoffs(mundo, t, dono!, liga) ? dono : proximoEmPontos(liga))
    }
    // Uma vaga repetida deixa um lugar vazio: entra o melhor do ranking entre as ligas desta fase.
    for (const x of ranking.times) if (ligas.has(ligaDoTime(x.id))) entrar(x.id)
    if (times.length < lugares) throw new Error(`Faltam times para "${c.nome}".`)
  }

  const entrada = c.fases.find((f) => f.pioresLigas !== undefined)
  if (entrada) {
    const origem = porFase[c.fases.find((f) => f.vagas.length > 0)!.id]!
    const presentes = ranking.ligas.map((l) => l.id).filter((l) => origem.some((x) => ligaDoTime(x) === l))
    for (const liga of presentes.slice(-entrada.pioresLigas!)) {
      const ultimo = origem.findLastIndex((x) => ligaDoTime(x) === liga)
      porFase[entrada.id]!.push(...origem.splice(ultimo, 1))
    }
  }
  return porFase
}

/** O time que dá a liga à vaga: o daquela posição ou o primeiro abaixo dele que não seja de uma liga excluída. */
function donoDaVaga(t: Temporada, v: Vaga, ligaDoTime: (id: string) => string): string {
  const { competicaoId, posicao } = v.ligaDe!
  const lista = t.competicoes[competicaoId]!.classificacao!
  return lista.slice(posicao - 1).find((x) => !v.exceto.includes(ligaDoTime(x))) ?? lista[posicao - 1]!
}

const etapaDa = (mundo: Mundo, t: Temporada, liga: string, etapa: number): string[] =>
  t.competicoes[mundo.competicoes.find((c) => c.ligaId === liga && c.etapa === etapa)!.id]!.classificacao!

/** Se o time chegou à última fase da etapa mais recente da liga dele. */
function foiAosPlayoffs(mundo: Mundo, t: Temporada, time: string, liga: string): boolean {
  const ultima = etapasEncerradas(mundo, t, liga)[0]
  return ultima !== undefined && t.competicoes[ultima.id]!.fases.at(-1)!.times.includes(time)
}

const MAXIMO_PERMUTADO = 4
function permutacoes<T>(itens: T[]): T[][] {
  return itens.length < 2 ? [itens] : itens.flatMap((x, i) => permutacoes(itens.filter((_, k) => k !== i)).map((p) => [x, ...p]))
}

/**
 * Em torneios, muda a ordem da metade de baixo dos cabeças de chave para times da mesma região não se cruzarem logo.
 * Se possível, eles também ficam em lados opostos da chave.
 */
export function separarRegioes(times: string[], f: FaseCompeticao, c: ConfigFase): string[] {
  const metade = times.length / 2
  if (!f.tipo.startsWith('eliminacao') || f.grupos > 1 || metade > MAXIMO_PERMUTADO || !Number.isInteger(metade)) return times
  const mesma = (a: string, b: string) => c.regioes[a] === c.regioes[b]
  const custo = (ordem: string[]) => {
    const pares = FORMATOS[f.tipo].proximas(ordem, [], c).map((s) => [s.a, s.b])
    const lados = [pares.slice(0, pares.length / 2), pares.slice(pares.length / 2)].map((l) => l.flat())
    const repetidos = (l: string[]) => l.reduce((n, x, i) => n + l.slice(i + 1).filter((y) => mesma(x, y)).length, 0)
    return 10 * pares.reduce((n, p) => n + repetidos(p), 0) + lados.reduce((n, l) => n + repetidos(l), 0)
  }
  // A primeira ordem é a original, então ela fica se nenhuma outra for melhor.
  let melhor = { ordem: times, custo: custo(times) }
  for (const p of permutacoes(times.slice(metade))) {
    const ordem = [...times.slice(0, metade), ...p]
    const x = custo(ordem)
    if (x < melhor.custo) melhor = { ordem, custo: x }
  }
  return melhor.ordem
}
