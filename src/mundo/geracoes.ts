import { GERACOES, MERCADO, SOLOQ } from '../motor/constantes'
import { calcularOver, gerarAtributos, gerarMaestrias } from '../motor/jogador'
import { criarRng, escolherPeso, sortear, sortearEntre, sortearNormal, type Rng } from '../motor/rng'
import { FUNCOES_STAFF, POSICOES, type Jogador, type MembroStaff, type Mundo, type Posicao } from '../tipos'
import type { Aposentado, Jovem, NumerosSoloQ } from './base'
import type { Carreira } from './carreira'
import { salarioNaLiga, type Contrato } from './contratos'
import { semanaAbsoluta } from './temporada'
import { estadoNeutro, type EstadoJogador } from './vestiario'

/** Quem se aposenta na próxima virada, do maior over ao menor. A resposta não muda até lá, a não ser que alguém troque de situação. */
export const quemSeAposenta = (c: Carreira): Aposentado[] => quemPara(c).filter((a) => a.idade >= GERACOES.aposentadoria.idadeMinima)

/** Quem deixa o jogo: os aposentados e os novos que passaram um ano inteiro sem time. */
function quemPara(c: Carreira): Aposentado[] {
  const { porIdade, semTime, idadeMinima } = GERACOES.aposentadoria
  const parados = new Set(c.mercado.semTime ?? [])
  return c.mundo.jogadores.flatMap((j): Aposentado[] => {
    const idade = j.idade + 1
    const livre = j.timeId === ''
    if (idade < idadeMinima && !(livre && parados.has(j.id))) return []
    const chance = (porIdade.find((x) => idade <= x.ate)?.chance ?? 1) + (livre && idade >= semTime.idade ? semTime.mais : 0)
    if (sortear(criarRng(`${c.temporada.semente}:aposentar:${j.id}`)) >= chance) return []
    return [{ jogadorId: j.id, nick: j.nick, posicao: j.posicao, timeId: j.timeId, idade, over: calcularOver(j), temporada: c.temporada.numero }]
  }).sort((a, b) => b.over - a.over || (a.jogadorId < b.jogadorId ? -1 : 1))
}

const semChaves = <T,>(o: Record<string, T>, ids: ReadonlySet<string>): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([id]) => !ids.has(id)))

/** Tira os jogadores do mundo e de tudo que aponta para eles. */
export function tirarDoMundo(c: Carreira, ids: ReadonlySet<string>): Carreira {
  if (ids.size === 0) return c
  const ficam = (lista: string[]) => lista.filter((id) => !ids.has(id))
  const { vestiario: v, mercado: m } = c
  return {
    ...c,
    mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((j) => !ids.has(j.id)) },
    vestiario: {
      ...v, jogadores: semChaves(v.jogadores, ids),
      titulares: Object.fromEntries(Object.entries(v.titulares).filter(([, id]) => !ids.has(id))),
      relatorio: v.relatorio.filter((x) => !ids.has(x.jogadorId)),
      ...(v.overNoComeco && { overNoComeco: semChaves(v.overNoComeco, ids) }),
    },
    mercado: {
      ...m, contratos: semChaves(m.contratos, ids), preContratos: semChaves(m.preContratos, ids), conversas: semChaves(m.conversas, ids),
      naoRenovar: ficam(m.naoRenovar), aVenda: ficam(m.aVenda), propostas: m.propostas.filter((p) => !ids.has(p.jogadorId)),
      ...(m.semTime && { semTime: ficam(m.semTime) }),
    },
  }
}

export function aposentar(c: Carreira): Carreira {
  const param = quemPara(c)
  const saem = quemSeAposenta(c)
  const lembrados = new Set(saem.filter((a) => a.timeId !== c.timeId).slice(0, GERACOES.aposentadoria.lembrados))
  return {
    ...tirarDoMundo(c, new Set(param.map((a) => a.jogadorId))),
    aposentados: [...c.aposentados, ...saem.filter((a) => a.timeId === c.timeId || lembrados.has(a))],
  }
}

const niveis = new WeakMap<Mundo['jogadores'], Map<string, number>>()
/** O over médio do melhor de cada posição nos times da liga principal da região. */
export function nivelDaRegiao(mundo: Mundo, regiaoId: string): number {
  const guardados = niveis.get(mundo.jogadores) ?? new Map<string, number>()
  niveis.set(mundo.jogadores, guardados)
  const pronto = guardados.get(regiaoId)
  if (pronto !== undefined) return pronto
  const ligas = mundo.ligas.filter((l) => l.regiaoId === regiaoId)
  const tier = Math.min(...ligas.map((l) => l.tier))
  const daRegiao = new Set(ligas.filter((l) => l.tier === tier).map((l) => l.id))
  // Região sem liga: vale o mundo inteiro.
  const times = new Set(mundo.times.filter((t) => daRegiao.size === 0 || daRegiao.has(t.ligaId)).map((t) => t.id))
  const melhores = new Map<string, number>()
  for (const j of mundo.jogadores) {
    const lugar = `${j.timeId} ${j.posicao}`
    if (times.has(j.timeId)) melhores.set(lugar, Math.max(melhores.get(lugar) ?? 0, calcularOver(j)))
  }
  const nivel = melhores.size === 0 ? GERACOES.nivelSemTimes : [...melhores.values()].reduce((a, b) => a + b, 0) / melhores.size
  guardados.set(regiaoId, nivel)
  return nivel
}

/** Um nome que ninguém em atividade usa. */
export function criarNick(c: Carreira, rng: Rng): string {
  const usados = new Set([...c.mundo.jogadores.map((j) => j.nick), ...(c.base?.jovens ?? []).map((j) => j.nick), ...c.mundo.staff.map((s) => s.nome)])
  const livres = c.mundo.nicks.filter((n) => !usados.has(n))
  if (livres.length > 0) return livres[Math.floor(sortear(rng) * livres.length)]!
  const um = <T,>(lista: readonly T[]) => lista[Math.floor(sortear(rng) * lista.length)]!
  const { silabas, finais } = GERACOES.nomes
  for (let tamanho = 2; ; tamanho++) {
    for (let i = 0; i < 40; i++) {
      const partes: string[] = []
      while (partes.length < tamanho + (sortear(rng) < 0.4 ? 1 : 0)) {
        const s = um(silabas)
        if (!partes.includes(s)) partes.push(s)
      }
      const nome = partes.join('') + um(finais)
      const nick = nome[0]!.toUpperCase() + nome.slice(1)
      if (!usados.has(nick)) return nick
    }
  }
}

export const semSoloQ = (): NumerosSoloQ => ({ pontos: SOLOQ.pontosIniciais, jogos: 0, vitorias: 0, abates: 0, mortes: 0, assistencias: 0, campeoes: {} })
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Um talento novo, ainda fora da carreira. Ela só anda o número do próximo jogador. */
export function criarJovem(
  c: Carreira, p: { regiaoId: string; posicao: Posicao; idade: number; categoria: Jovem['categoria']; timeId: string },
): { jovem: Jovem; carreira: Carreira } {
  const id = `g${c.proximoId}`
  const rng = criarRng(`${c.semente}:jovem:${id}`)
  const { base, soloq, faltaPorIdade, variacao } = GERACOES.talento
  const { abaixo, desvio } = p.categoria === 'soloq' ? soloq : base
  const potencial = Math.round(limitar(sortearNormal(rng, nivelDaRegiao(c.mundo, p.regiaoId) - abaixo, desvio), 30, 99))
  const falta = faltaPorIdade.find((x) => p.idade <= x.ate)!.pontos + Math.round(sortearEntre(rng, -variacao, variacao))
  const jogador: Jogador = {
    id, nick: criarNick(c, rng), timeId: p.timeId, regiaoId: p.regiaoId, posicao: p.posicao, idade: p.idade, potencial,
    atributos: gerarAtributos({ id, posicao: p.posicao }, limitar(potencial - falta, 20, 99)),
    maestrias: gerarMaestrias({ id, posicao: p.posicao }, {}, c.mundo.campeoes),
  }
  return {
    jovem: { ...jogador, categoria: p.categoria, progresso: {}, foco: { tipo: 'tecnico' }, jogosNaSemana: 0, observado: 0, soloq: semSoloQ() },
    carreira: { ...c, proximoId: c.proximoId + 1 },
  }
}

/** Põe jogadores sem time em cada região até ela ter `porRegiao`. As posições com menos gente vêm primeiro. */
export function completarLivres(c: Carreira): Carreira {
  const { porRegiao, idade: idades, abaixo, sobra } = MERCADO.livres
  for (const regiaoId of new Set(c.mundo.ligas.map((l) => l.regiaoId))) {
    const nivel = nivelDaRegiao(c.mundo, regiaoId)
    for (let livres = c.mundo.jogadores.filter((j) => j.timeId === '' && j.regiaoId === regiaoId); livres.length < porRegiao;) {
      const quantos = (p: Posicao) => livres.filter((j) => j.posicao === p).length
      const posicao = POSICOES.reduce((m, p) => (quantos(p) < quantos(m) ? p : m))
      const id = `g${c.proximoId}`
      const rng = criarRng(`${c.semente}:livre:${id}`)
      const idade = idades.de + Math.floor(sortear(rng) * (idades.ate - idades.de + 1))
      const over = Math.round(limitar(nivel - sortearEntre(rng, abaixo.de, abaixo.ate), 30, 99))
      const { de, a } = sobra.find((x) => idade <= x.ate)!
      const jogador: Jogador = {
        id, nick: criarNick(c, rng), timeId: '', regiaoId, posicao, idade, potencial: Math.min(99, over + Math.round(sortearEntre(rng, de, a))),
        atributos: gerarAtributos({ id, posicao }, over), maestrias: gerarMaestrias({ id, posicao }, {}, c.mundo.campeoes),
      }
      c = porNoElenco({ ...c, proximoId: c.proximoId + 1 }, jogador, null)
      livres = [...livres, jogador]
    }
  }
  return c
}

/** O estado de quem chega ao elenco: neutro, e com todos os campeões em dia. */
export const estadoDeChegada = (c: Carreira, j: Jogador): EstadoJogador =>
  ({ ...estadoNeutro(), usos: Object.fromEntries(Object.keys(j.maestrias).map((id) => [id, semanaAbsoluta(c)])) })

/** Põe no fim do elenco de um time, ou entre os livres, alguém que não estava em `mundo.jogadores`. Livre não tem contrato. */
export function porNoElenco(c: Carreira, j: Jogador, contrato: Contrato | null, estado: Partial<EstadoJogador> = {}): Carreira {
  const { id, nick, timeId, regiaoId, posicao, idade, potencial, atributos, maestrias } = j
  return {
    ...c,
    mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, { id, nick, timeId, regiaoId, posicao, idade, potencial, atributos, maestrias }] },
    vestiario: {
      ...c.vestiario, jogadores: { ...c.vestiario.jogadores, [id]: { ...estadoDeChegada(c, j), ...estado } },
      ...(c.vestiario.overNoComeco && { overNoComeco: { ...c.vestiario.overNoComeco, [id]: calcularOver(j) } }),
    },
    ...(contrato && { mercado: { ...c.mercado, contratos: { ...c.mercado.contratos, [id]: contrato } } }),
  }
}

/** O contrato de quem sobe ou chega sem negociar: o salário de referência e uma multa normal sobre ele. */
export function contratoDeReferencia(c: Carreira, over: number, timeId: string, anos: number): Contrato {
  const salario = salarioNaLiga(c.mercado, over, c.mundo.times.find((t) => t.id === timeId)!.ligaId)
  return { salario, fim: c.temporada.numero + anos - 1, multa: MERCADO.multa.normal * MERCADO.valor.anosDeSalario * salario, titularidade: false }
}

/** Uma parte da staff livre e dos outros times deixa a profissão, e entra gente nova, livre, nas mesmas funções. */
export function renovarStaff(c: Carreira): Carreira {
  const { saem, qualidade } = GERACOES.staff
  const rng = criarRng(`${c.temporada.semente}:staff`)
  let restam = c.mundo.staff.filter((s) => s.timeId !== c.timeId)
  const fora: MembroStaff[] = []
  for (let n = Math.round(saem * restam.length); n > 0; n--) {
    const escolhido = escolherPeso(rng, restam, () => 1)
    fora.push(escolhido)
    restam = restam.filter((s) => s !== escolhido)
  }
  for (const funcao of FUNCOES_STAFF) {
    for (const _ of fora.filter((s) => s.funcao === funcao)) {
      const novo: MembroStaff = {
        id: `g${c.proximoId}`, nome: criarNick(c, rng), timeId: '', funcao, qualidade: Math.round(sortearEntre(rng, qualidade.minima, qualidade.maxima)),
      }
      c = { ...c, proximoId: c.proximoId + 1, mundo: { ...c.mundo, staff: [...c.mundo.staff, novo] } }
    }
  }
  return fora.length === 0 ? c : { ...c, mundo: { ...c.mundo, staff: c.mundo.staff.filter((s) => !fora.includes(s)) } }
}
