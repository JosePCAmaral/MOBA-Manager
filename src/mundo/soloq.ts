import { BASE, SOLOQ, STAFF } from '../motor/constantes'
import { qualidadeDaStaff } from '../motor/escalar'
import { calcularOver } from '../motor/jogador'
import { criarRng, escolherPeso, sortear, sortearEntre, sortearNormal } from '../motor/rng'
import { POSICOES, type Jogador, type Posicao } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Jovem, NumerosSoloQ } from './base'
import type { Carreira } from './carreira'
import { overDaEscalacao } from './desempenho'
import { criarJovem, semSoloQ } from './geracoes'
import { faixaPotencial } from './staff'
import { fimDe, semanaAbsoluta } from './temporada'
import { escalarNaCarreira } from './vestiario'

export interface Faixa { de: number; ate: number }

const ligasPrincipais = (c: Carreira) => c.mundo.ligas.filter((l) => l.tier === 1)
/** As regiões que têm soloQ. */
export const regioesDaSoloQ = (c: Carreira): string[] => [...new Set(ligasPrincipais(c).map((l) => l.regiaoId))]
const minhaRegiao = (c: Carreira) => c.mundo.ligas.find((l) => l.id === c.mundo.times.find((t) => t.id === c.timeId)!.ligaId)!.regiaoId
const ehTalento = (j: Jovem, regiaoId: string) => j.categoria === 'soloq' && j.regiaoId === regiaoId
const comJovens = (c: Carreira, jovens: Jovem[]): Carreira => ({ ...c, base: { ...c.base!, jovens } })

/** O que a soloQ mede. Macro, comunicação, teamfight e pressão ficam de fora. */
const nota = ({ atributos: a }: Jogador) => SOLOQ.pesos.mecanica * a.mecanica + SOLOQ.pesos.rota * a.rota + SOLOQ.pesos.farm * a.farm + SOLOQ.pesos.consistencia * a.consistencia

/** A nota média dos talentos de cada região. */
function mediasPorRegiao(c: Carreira): Map<string, number> {
  return new Map(regioesDaSoloQ(c).map((r) => {
    const notas = c.base!.jovens.filter((j) => ehTalento(j, r)).map(nota)
    return [r, notas.length > 0 ? notas.reduce((a, b) => a + b, 0) / notas.length : SOLOQ.notaPadrao]
  }))
}

/** Soma uma semana de jogos. */
function somarSemana(j: Jogador & { soloq: NumerosSoloQ }, media: number, semente: string, { jogos, chanceMaxima }: { jogos: { minimo: number; maximo: number }; chanceMaxima: number } = { jogos: SOLOQ.jogos, chanceMaxima: SOLOQ.chance.maxima }): NumerosSoloQ {
  const rng = criarRng(semente)
  const { chance, pontosPorJogo, abates, campeoes: quantos } = SOLOQ
  const quantosJogos = Math.round(sortearEntre(rng, jogos.minimo, jogos.maximo))
  const vence = Math.min(chanceMaxima, Math.max(chance.minima, chance.media + chance.porPonto * (nota(j) - media) + sortearNormal(rng, 0, chance.sorte)))
  const melhores = Object.entries(j.maestrias).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, quantos).map(([id]) => id)
  // Quem já jogou com cinco continua neles, mesmo que a maestria mude.
  const campeoes = { ...j.soloq.campeoes }
  const opcoes = Object.keys(campeoes).length >= quantos ? Object.keys(campeoes).sort() : melhores
  const n = { ...j.soloq, campeoes }
  for (let i = 0; i < quantosJogos; i++) {
    const venceu = sortear(rng) < vence
    const id = escolherPeso(rng, opcoes, (x) => j.maestrias[x] ?? 1)
    const antes = campeoes[id] ?? { jogos: 0, vitorias: 0 }
    campeoes[id] = { jogos: antes.jogos + 1, vitorias: antes.vitorias + (venceu ? 1 : 0) }
    n.jogos++
    n.vitorias += venceu ? 1 : 0
    n.pontos += venceu ? pontosPorJogo : -pontosPorJogo
  }
  const media100 = (base: number, atributo: number) => base * (1 + (atributo - abates.atributoMedio) / 100)
  const total = (porJogo: number) => Math.max(0, Math.round(quantosJogos * porJogo * sortearEntre(rng, 0.9, 1.1)))
  const papel = abates.porPosicao[j.posicao]
  n.abates += total(media100(papel.abates, j.atributos.mecanica) * (0.7 + 0.6 * vence))
  n.mortes += total(media100(papel.mortes, 2 * abates.atributoMedio - j.atributos.rota) * (1.3 - 0.6 * vence))
  n.assistencias += total(papel.assistencias * (0.7 + 0.6 * vence))
  return n
}

/** Quem ainda não jogou nesta temporada começa com algumas semanas já jogadas. */
export function comHistorico(c: Carreira, entra: (j: Jovem) => boolean): Carreira {
  const medias = mediasPorRegiao(c)
  return comJovens(c, c.base!.jovens.map((j) => {
    if (!entra(j)) return j
    let soloq = semSoloQ()
    for (let s = 1; s <= SOLOQ.semanasDeHistorico; s++) {
      soloq = somarSemana({ ...j, soloq }, medias.get(j.regiaoId) ?? SOLOQ.notaPadrao, `${c.temporada.semente}:historico:${s}:${j.id}`)
    }
    return { ...j, soloq }
  }))
}

/** Os jogadores do elenco principal dos times da minha região, na liga mais alta dela. */
function profissionaisDaRegiao(c: Carreira): Jogador[] {
  const regiaoId = minhaRegiao(c)
  const ligas = new Set(ligasPrincipais(c).filter((l) => l.regiaoId === regiaoId).map((l) => l.id))
  const times = new Set(c.mundo.times.filter((t) => ligas.has(t.ligaId)).map((t) => t.id))
  return c.mundo.jogadores.filter((j) => times.has(j.timeId))
}

const semanaDoProfissional = (c: Carreira, j: Jogador, soloq: NumerosSoloQ, media: number, semana: string) =>
  somarSemana({ ...j, soloq }, media, `${c.temporada.semente}:${semana}:${j.id}`, SOLOQ.profissionais)

/** Os números dos profissionais, com histórico para quem ainda não tem. Quem deixou a liga sai. Com `semana`, todos os outros jogam mais uma. */
export function comProfissionais(c: Carreira, semana?: number): Carreira {
  const media = mediasPorRegiao(c).get(minhaRegiao(c)) ?? SOLOQ.notaPadrao
  const { profissionais: antes = {} } = c.base!
  const profissionais = Object.fromEntries(profissionaisDaRegiao(c).map((j): [string, NumerosSoloQ] => {
    const tinha = antes[j.id]
    if (tinha) return [j.id, semana === undefined ? tinha : semanaDoProfissional(c, j, tinha, media, `soloq:${semana}`)]
    let soloq: NumerosSoloQ = { ...semSoloQ(), pontos: SOLOQ.profissionais.pontosIniciais }
    for (let s = 1; s <= SOLOQ.semanasDeHistorico; s++) soloq = semanaDoProfissional(c, j, soloq, media, `historico:${s}`)
    return [j.id, soloq]
  }))
  return { ...c, base: { ...c.base!, profissionais } }
}

/** Completa a soloQ da região. As posições com menos gente saem mais. */
export function completarSoloQ(c: Carreira, regiaoId: string): Carreira {
  const novos = new Set<string>()
  for (let lista = c.base!.jovens.filter((j) => ehTalento(j, regiaoId)); lista.length < SOLOQ.porRegiao;) {
    const rng = criarRng(`${c.semente}:talento:${c.proximoId}`)
    const quantos = (p: Posicao) => lista.filter((j) => j.posicao === p).length
    const maior = Math.max(...POSICOES.map(quantos))
    const posicao = escolherPeso(rng, [...POSICOES], (p) => (maior - quantos(p) + 1) ** 2)
    const { de, ate } = SOLOQ.idade
    const idade = de + Math.floor(sortear(rng) * (ate - de + 1))
    const { jovem, carreira } = criarJovem(c, { regiaoId, posicao, idade, categoria: 'soloq', timeId: '' })
    c = comJovens(carreira, [...c.base!.jovens, jovem])
    novos.add(jovem.id)
    lista = [...lista, jovem]
  }
  return novos.size > 0 ? comHistorico(c, (j) => novos.has(j.id)) : c
}

const semanasParaObservar = (olheiro: number) => SOLOQ.observar.pior + ((SOLOQ.observar.melhor - SOLOQ.observar.pior) * (olheiro - 1)) / 98

/** A virada de domingo: os números de quem joga a soloQ e a observação do olheiro. Só os meus, entre os jovens de times, jogam. */
export function jogarSoloQ(c: Carreira): Carreira {
  if (!c.base) return c
  const medias = mediasPorRegiao(c)
  const semana = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  const porSemana = Math.ceil(1000 / semanasParaObservar(qualidadeDaStaff(c.mundo, c.timeId, 'olheiro'))) / 1000
  const jovens = c.base.jovens.map((j): Jovem => {
    if (j.categoria !== 'soloq' && j.timeId !== c.timeId) return j
    return {
      ...j, soloq: somarSemana(j, medias.get(j.regiaoId) ?? SOLOQ.notaPadrao, `${c.temporada.semente}:soloq:${semana}:${j.id}`),
      observado: c.base!.observando.includes(j.id) ? Math.min(1, j.observado + porSemana) : j.observado,
    }
  })
  const completos = jovens.filter((j) => c.base!.observando.includes(j.id) && j.observado >= 1).map((j) => j.id)
  return comProfissionais({ ...c, base: { ...c.base, jovens, completos, observando: c.base.observando.filter((id) => !completos.includes(id)) } }, semana)
}

/** Tira os talentos da soloQ e da observação. */
function tirarDaSoloQ(c: Carreira, ids: ReadonlySet<string>): Carreira {
  const fora = (lista: string[]) => lista.filter((id) => !ids.has(id))
  return { ...c, base: { ...c.base!, jovens: c.base!.jovens.filter((j) => !ids.has(j.id)), observando: fora(c.base!.observando), completos: fora(c.base!.completos) } }
}

/** Saem os de pior pontuação, quem passou da idade e quem sobra; entram novos até completar. */
export function podarSoloQ(c: Carreira, regiaoId: string, piores: number): Carreira {
  const lista = c.base!.jovens.filter((j) => ehTalento(j, regiaoId))
  const naIdade = lista.filter((j) => j.idade <= BASE.idadeMaximaDaSoloQ).sort(porPontos)
  const ficam = new Set(naIdade.slice(0, Math.min(SOLOQ.porRegiao, Math.max(0, naIdade.length - piores))).map((j) => j.id))
  return completarSoloQ(tirarDaSoloQ(c, new Set(lista.filter((j) => !ficam.has(j.id)).map((j) => j.id))), regiaoId)
}

/** Os times da região, do mais forte ao mais fraco, levam um talento cada para a vaga que tiverem na base. */
function contratacoesDaIA(c: Carreira, regiaoId: string): Carreira {
  const ligas = new Set(ligasPrincipais(c).filter((l) => l.regiaoId === regiaoId).map((l) => l.id))
  const times = c.mundo.times.filter((t) => ligas.has(t.ligaId) && t.id !== c.timeId).map(({ id }) => ({ id, over: overDaEscalacao(escalarNaCarreira(c, id)) }))
    .sort((a, b) => b.over - a.over || (a.id < b.id ? -1 : 1))
  const levados = new Map<string, Pick<Jovem, 'timeId' | 'categoria'>>()
  for (const { id: timeId } of times) {
    const categorias = c.base!.times[timeId]
    const vaga = (cat: 'academy' | 'trainee') => categorias?.[cat] && c.base!.jovens.filter((j) => j.timeId === timeId && j.categoria === cat).length < BASE.tamanho[cat]
    const paraQual = (j: Jovem) => (vaga('trainee') && j.idade <= BASE.idadeMaxima.trainee ? 'trainee' : vaga('academy') ? 'academy' : null)
    const olheiro = qualidadeDaStaff(c.mundo, timeId, 'olheiro')
    const interesse = (j: Jovem) => {
      const { de, ate } = faixaPotencial(j, olheiro)
      return (de + ate) / 2 + (j.soloq.pontos - SOLOQ.pontosIniciais) / SOLOQ.pontosPorInteresse
    }
    const escolhido = c.base!.jovens.filter((j) => ehTalento(j, regiaoId) && !levados.has(j.id) && paraQual(j)).map((j) => ({ j, valor: interesse(j) }))
      .sort((a, b) => b.valor - a.valor || (a.j.id < b.j.id ? -1 : 1))[0]
    if (escolhido) levados.set(escolhido.j.id, { timeId, categoria: paraQual(escolhido.j)! })
  }
  const fora = (lista: string[]) => lista.filter((id) => !levados.has(id))
  return { ...c, base: {
    ...c.base!, observando: fora(c.base!.observando), completos: fora(c.base!.completos),
    jovens: c.base!.jovens.map((j) => (levados.has(j.id) ? { ...j, ...levados.get(j.id)! } : j)),
  } }
}

export const renovarSoloQ = (c: Carreira, regiaoId: string): Carreira => podarSoloQ(contratacoesDaIA(c, regiaoId), regiaoId, SOLOQ.saemPorEtapa)

/** Depois do último domingo de cada etapa, a soloQ da região se renova. */
export function seguirSoloQ(c: Carreira): Carreira {
  if (!c.base) return c
  const semana = Math.ceil(c.dia / DIAS_DA_SEMANA)
  return regioesDaSoloQ(c).filter((r) => {
    const ligas = ligasPrincipais(c).filter((l) => l.regiaoId === r).map((l) => l.id)
    return c.mundo.competicoes.some((x) => x.ligaId !== undefined && ligas.includes(x.ligaId) && fimDe(x) === semana)
  }).reduce(renovarSoloQ, jogarSoloQ(c))
}

const porPontos = (a: Pick<Jovem, 'id' | 'soloq'>, b: Pick<Jovem, 'id' | 'soloq'>) => b.soloq.pontos - a.soloq.pontos || b.soloq.vitorias - a.soloq.vitorias || (a.id < b.id ? -1 : 1)

/** `jovem` é nulo para quem está no elenco principal de um time. */
export interface LinhaDaSoloQ { lugar: number; jogador: Jogador; jovem: Jovem | null; soloq: NumerosSoloQ }

/** Os talentos da região e, na minha, os jovens da minha base e os profissionais. O lugar é sempre o do ranking inteiro. */
export function rankingDaSoloQ(c: Carreira, { regiaoId, posicao, quem = 'todos' }: { regiaoId: string; posicao?: Posicao; quem?: 'todos' | 'jovens' | 'profissionais' }): LinhaDaSoloQ[] {
  const minha = regiaoId === minhaRegiao(c)
  const jovens = c.base!.jovens.filter((j) => ehTalento(j, regiaoId) || (minha && j.timeId === c.timeId)).map((j) => ({ jogador: j as Jogador, jovem: j as Jovem | null, soloq: j.soloq }))
  // Quem chegou à liga no meio da semana entra no domingo.
  const profissionais = (minha ? profissionaisDaRegiao(c) : []).flatMap((jogador) => {
    const soloq = c.base!.profissionais?.[jogador.id]
    return soloq ? [{ jogador, jovem: null, soloq }] : []
  })
  return [...jovens, ...profissionais].sort((a, b) => porPontos({ id: a.jogador.id, soloq: a.soloq }, { id: b.jogador.id, soloq: b.soloq })).map((x, i) => ({ ...x, lugar: i + 1 }))
    .filter((x) => (posicao === undefined || x.jogador.posicao === posicao) && (quem === 'todos' || (quem === 'jovens') === (x.jovem !== null)))
}

/** O que dá para saber de um jovem: as faixas estreitam com a observação e contêm sempre o valor verdadeiro. Dos meus, sei o que o olheiro sabe. */
export function estimativa(c: Carreira, j: Jovem): { over: Faixa; potencial: Faixa } {
  const sabe = j.timeId === c.timeId ? 1 : j.observado
  const over = calcularOver(j)
  const lado = sortear(criarRng(`over:${j.id}`))
  const resto = SOLOQ.faixaOver * (1 - sabe)
  const abaixo = Math.round(SOLOQ.faixaOver * lado)
  const faixaOver = { de: over - Math.round((abaixo * resto) / SOLOQ.faixaOver), ate: over + Math.round(((SOLOQ.faixaOver - abaixo) * resto) / SOLOQ.faixaOver) }
  // Por dentro está o que o olheiro vê no fim; por fora, a faixa de quem não observou nada.
  const fim = faixaPotencial(j, qualidadeDaStaff(c.mundo, c.timeId, 'olheiro'))
  const largura = STAFF.faixaPotencial.pior
  const potencialAbaixo = Math.round(largura * sortear(criarRng(`potencial:${j.id}`)))
  const inicio = { de: Math.min(fim.de, j.potencial - potencialAbaixo), ate: Math.max(fim.ate, Math.min(99, j.potencial + largura - potencialAbaixo)) }
  return {
    over: faixaOver,
    potencial: { de: Math.max(faixaOver.de, Math.floor(inicio.de + (fim.de - inicio.de) * sabe)), ate: Math.ceil(inicio.ate + (fim.ate - inicio.ate) * sabe) },
  }
}

export function observar(c: Carreira, jovemId: string, sim: boolean): Carreira {
  const { observando, jovens } = c.base!
  if (!sim) return { ...c, base: { ...c.base!, observando: observando.filter((id) => id !== jovemId) } }
  const j = jovens.find((x) => x.id === jovemId)
  if (j?.categoria !== 'soloq') throw new Error(`"${jovemId}" não está na soloQ.`)
  if (j.observado >= 1 || observando.includes(jovemId)) return c
  if (observando.length >= SOLOQ.observar.maximo) throw new Error(`O olheiro já acompanha ${SOLOQ.observar.maximo} talentos.`)
  return { ...c, base: { ...c.base!, observando: [...observando, jovemId] } }
}
