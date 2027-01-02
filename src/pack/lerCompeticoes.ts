import { distribuirDias } from '../mundo/agenda'
import { FORMATOS } from '../mundo/formatos/formato'
import {
  CATEGORIAS_BASE, ORIGENS, TIPOS_FASE, type CategoriaBase, type Competicao, type CompeticaoDaBase, type FaseCompeticao, type Liga, type Periodo, type Time, type Vaga,
} from '../tipos'
import type { Problema } from './csv'
import type { Leitor } from './leitor'

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']
const MAXIMO_SEMANAS = 104
const MAXIMO_TIMES = 64
/** Na fase regular. Em playoffs e torneios, um time pode jogar mais. */
const SERIES_POR_SEMANA = 2

interface Contexto {
  planilha: (arquivo: string, obrigatorias: string[], opcionais?: string[]) => Leitor[]
  idsRegioes: Set<string>
  ligas: Liga[]
  leitoresLigas: Leitor[]
  times: Time[]
  problemas: Problema[]
}
/** As do time principal não têm categoria. */
type Lida = Competicao & { categoria?: CategoriaBase }
interface FaseLida { l: Leitor; fase: FaseCompeticao; competicao: Lida }
interface VagaLida { l: Leitor; vaga: Vaga; competicao: Lida }

const ehDaBase = (c: Lida): c is CompeticaoDaBase => c.categoria !== undefined
/** Cada categoria joga com outros jogadores, e por isso tem as suas etapas e semanas. */
const chaveDaEtapa = (ligaId: string, etapa: number | undefined, categoria = '') => `${categoria}:${ligaId}:${etapa}`
const ultimaSemana = (f: FaseCompeticao) => f.semana + f.semanas - 1
const inicioDe = (c: Competicao) => Math.min(...c.fases.map((f) => f.semana))
const fimDe = (c: Competicao) => Math.max(...c.fases.map(ultimaSemana))
const melhorDe = (l: Leitor, coluna: string) => {
  const v = l.opcional(coluna)
  if (v === '') return undefined
  if (['1', '3', '5'].includes(v)) return Number(v) as 1 | 3 | 5
  l.problema(coluna, `"${v}" não é válido. Use 1, 3 ou 5.`)
  return undefined
}

/** Lê as quatro planilhas do ano e confere se o calendário pode ser jogado. */
export function lerCompeticoes(ctx: Contexto): { competicoes: Competicao[]; competicoesDaBase: CompeticaoDaBase[]; calendario: Periodo[] } {
  const { planilha, idsRegioes, ligas, leitoresLigas, times, problemas } = ctx
  const erros = () => problemas.filter((p) => p.nivel === 'erro').length
  const antes = erros()
  const linhasCompeticoes = planilha('competicoes.csv', ['id', 'nome', 'pontos'], ['liga', 'etapa', 'sede', 'categoria', 'premios'])
  const linhasFases = planilha(
    'fases.csv', ['competicao', 'id', 'nome', 'tipo', 'semana', 'semanas', 'dias'],
    ['grupos', 'times', 'recebe', 'piores_ligas', 'avancam', 'melhor_de', 'melhor_de_decisivo', 'fearless'],
  )
  const linhasVagas = planilha('vagas.csv', ['competicao', 'fase', 'origem'], ['liga', 'etapa', 'posicao', 'liga_de', 'liga_posicao', 'exceto'])
  const linhasCalendario = planilha('calendario.csv', ['inicio', 'fim', 'nome', 'janela'])
  // Com uma planilha faltando, cada referência a ela repetiria o mesmo erro.
  if (erros() > antes) return { competicoes: [], competicoesDaBase: [], calendario: [] }

  const idsLigas = new Set(ligas.map((l) => l.id))
  const calendario = lerCalendario(linhasCalendario)

  const competicoes = linhasCompeticoes.map((l): Lida => ({
    id: l.texto('id'), nome: l.texto('nome'), pontos: lerPorColocacao(l, 'pontos', 'os pontos', '10 8 6 5'), fases: [],
    ...(l.opcional('premios') !== '' && { premios: lerPorColocacao(l, 'premios', 'os prêmios', '500000 300000 100000').map(Math.round) }),
    ...(l.opcional('liga') !== '' && { ligaId: l.referencia('liga', 'A liga', idsLigas, 'ligas.csv') }),
    ...((l.opcional('liga') !== '' || l.opcional('etapa') !== '') && { etapa: l.inteiro('etapa', 1, 20) }),
    ...(l.opcional('sede') !== '' && { sedes: lerSedes(l, idsRegioes) }),
    ...(l.opcional('categoria') !== '' && { categoria: l.lista('categoria', 'Categoria', CATEGORIAS_BASE) }),
  }))
  const resultado = () => ({ competicoes: competicoes.filter((c) => !ehDaBase(c)), competicoesDaBase: competicoes.filter(ehDaBase), calendario })
  const porId = new Map<string, Lida>()
  const etapas = new Map<string, Lida>()
  linhasCompeticoes.forEach((l, i) => {
    const c = competicoes[i]!
    if (c.id !== '' && porId.has(c.id)) l.problema('id', `O id "${c.id}" está repetido.`)
    else porId.set(c.id, c)
    if (ehDaBase(c) && c.ligaId === undefined) return l.problema('liga', 'Competições da base precisam de uma liga.')
    if (ehDaBase(c) && (ligas.find((x) => x.id === c.ligaId)?.tier ?? 1) !== 1) return l.problema('liga', 'Só ligas de tier 1 têm competições da base.')
    if (c.etapa === undefined) return
    if (c.ligaId === undefined) return l.problema('liga', 'Preencha a liga desta etapa, ou deixe a etapa vazia em um torneio.')
    const chave = chaveDaEtapa(c.ligaId, c.etapa, c.categoria)
    if (etapas.has(chave)) l.problema('etapa', `A liga "${c.ligaId}" já tem a etapa ${c.etapa}.`)
    else etapas.set(chave, c)
  })

  const fases = linhasFases.flatMap((l): FaseLida[] => {
    const fase = lerFase(l)
    const competicao = porId.get(l.referencia('competicao', 'A competição', new Set(porId.keys()), 'competicoes.csv'))
    if (!competicao) return []
    if (competicao.fases.some((f) => f.id === fase.id)) l.problema('id', `A fase "${fase.id}" está repetida em "${competicao.id}".`)
    competicao.fases.push(fase)
    return [{ l, fase, competicao }]
  })
  linhasCompeticoes.forEach((l, i) => {
    if (competicoes[i]!.fases.length === 0) l.problema('id', `A competição "${competicoes[i]!.id}" não tem fases.`)
  })
  leitoresLigas.forEach((l, i) => {
    // As divisões de baixo podem existir só para os treinos.
    if (ligas[i]!.tier === 1 && !competicoes.some((c) => !ehDaBase(c) && c.ligaId === ligas[i]!.id)) l.problema('id', `A liga "${ligas[i]!.nome}" não tem nenhuma competição.`)
  })

  const vagas = linhasVagas.flatMap((l): VagaLida[] => {
    const vaga = lerVaga(l, idsLigas, new Set(porId.keys()))
    const competicao = porId.get(l.referencia('competicao', 'A competição', new Set(porId.keys()), 'competicoes.csv'))
    const idFase = l.texto('fase')
    const fase = competicao?.fases.find((f) => f.id === idFase)
    if (competicao && !fase && idFase !== '') l.problema('fase', `A fase "${idFase}" não está em fases.csv para "${competicao.id}".`)
    const origem = vaga.ligaDe && porId.get(vaga.ligaDe.competicaoId)
    if (origem && ehDaBase(origem)) {
      l.problema('liga_de', `"${origem.nome}" é da base e não dá vaga a outras competições.`)
    }
    if (!competicao || !fase) return []
    if (ehDaBase(competicao) && (vaga.origem !== 'liga' || vaga.ligaId !== competicao.ligaId)) {
      l.problema('origem', `Na base entram todos os times da liga: use a origem "liga" com "${competicao.ligaId}".`)
    }
    fase.vagas.push(vaga)
    return [{ l, vaga, competicao }]
  })
  // As contas a seguir só fazem sentido com cada linha correta.
  if (erros() > antes) return resultado()

  const timesDaLiga = (id: string) => times.filter((t) => t.ligaId === id).length
  const fimDoAno = Math.max(...calendario.map((p) => p.fim))
  for (const lida of fases) conferirFase(lida, timesDaLiga, fimDoAno)
  if (erros() > antes) return resultado()

  const ligasDe = (c: Competicao, vistas: Competicao[] = []): string[] =>
    vistas.includes(c) ? [] : [...new Set(c.fases.flatMap((f) => f.vagas).flatMap((v) => ligasDaVaga(v, porId, (x) => ligasDe(x, [...vistas, c]))))]
  for (const lida of vagas) conferirVaga(lida, etapas, porId, ligasDe)
  conferirSemanas(fases, ligasDe)
  for (const c of competicoes) {
    for (const liga of ligas) {
      const possiveis = c.fases.flatMap((f) => f.vagas)
        .reduce((n, v) => n + (ligasDaVaga(v, porId, ligasDe).includes(liga.id) ? (v.origem === 'liga' ? timesDaLiga(liga.id) : 1) : 0), 0)
      if (possiveis > timesDaLiga(liga.id)) {
        problemas.push({
          nivel: 'erro', arquivo: 'vagas.csv',
          mensagem: `A liga "${liga.nome}" pode ter até ${possiveis} vagas em "${c.nome}", mas só tem ${timesDaLiga(liga.id)} times.`,
        })
      }
    }
  }
  return resultado()
}

function lerCalendario(linhas: Leitor[]): Periodo[] {
  const periodos = linhas.map((l): Periodo => ({
    inicio: l.inteiro('inicio', 1, MAXIMO_SEMANAS), fim: l.inteiro('fim', 1, MAXIMO_SEMANAS), nome: l.texto('nome'), janela: l.simOuNao('janela'),
  }))
  linhas.forEach((l, i) => {
    const p = periodos[i]!
    if (p.fim < p.inicio) l.problema('fim', `O período termina antes de começar, na semana ${p.inicio}.`)
    if (i > 0 && p.inicio <= periodos[i - 1]!.fim) l.problema('inicio', 'Este período começa antes de o anterior terminar.')
  })
  return periodos
}

function lerPorColocacao(l: Leitor, coluna: string, oQue: string, exemplo: string): number[] {
  const partes = l.texto(coluna).split(/\s+/).filter((p) => p !== '')
  const numeros = partes.map(Number)
  if (numeros.every((n) => Number.isFinite(n) && n >= 0)) return numeros
  l.problema(coluna, `Escreva ${oQue} de cada colocação separados por espaço, como ${exemplo}.`)
  return []
}

function lerSedes(l: Leitor, idsRegioes: Set<string>): string[] {
  const sedes = l.opcional('sede').split(/\s+/)
  if (l.opcional('liga') !== '') l.problema('sede', 'Só torneios têm sede. Deixe vazia nas etapas de liga.')
  for (const s of sedes) if (!idsRegioes.has(s)) l.problema('sede', `A região "${s}" não está em regioes.csv.`)
  return sedes
}

function lerFase(l: Leitor): FaseCompeticao {
  const opcional = (coluna: string, max: number) => (l.opcional(coluna) === '' ? undefined : l.inteiro(coluna, 1, max))
  const dias = l.texto('dias').toLowerCase().replaceAll('á', 'a').split(/\s+/).filter((d) => d !== '')
  for (const d of dias) if (!DIAS.includes(d)) l.problema('dias', `"${d}" não é um dia. Use seg, ter, qua, qui, sex, sab ou dom.`)
  const [pioresLigas, md, decisivo] = [opcional('piores_ligas', MAXIMO_TIMES), melhorDe(l, 'melhor_de'), melhorDe(l, 'melhor_de_decisivo')]
  return {
    id: l.texto('id'), nome: l.texto('nome'), tipo: l.lista('tipo', 'Tipo', TIPOS_FASE, 'o'),
    grupos: opcional('grupos', MAXIMO_TIMES) ?? 1,
    times: opcional('times', MAXIMO_TIMES) ?? 0,
    ...(l.opcional('recebe') !== '' && { recebe: l.opcional('recebe') }),
    ...(pioresLigas !== undefined && { pioresLigas }),
    avancam: opcional('avancam', MAXIMO_TIMES) ?? 1,
    ...(md !== undefined && { melhorDe: md }),
    ...(decisivo !== undefined && { melhorDeDecisivo: decisivo }),
    ...(l.opcional('fearless') !== '' && { fearless: l.simOuNao('fearless') }),
    semana: l.inteiro('semana', 1, MAXIMO_SEMANAS), semanas: l.inteiro('semanas', 1, MAXIMO_SEMANAS),
    dias: [...new Set(dias.map((d) => DIAS.indexOf(d)))].sort((a, b) => a - b),
    vagas: [],
  }
}

function lerVaga(l: Leitor, idsLigas: Set<string>, idsCompeticoes: Set<string>): Vaga {
  const origem = l.lista('origem', 'Origem', ORIGENS)
  const [liga, ligaDe] = [l.opcional('liga'), l.opcional('liga_de')]
  const vaga: Vaga = { origem, exceto: l.opcional('exceto').split(/\s+/).filter((x) => x !== '') }
  for (const x of vaga.exceto) if (!idsLigas.has(x)) l.problema('exceto', `A liga "${x}" não está em ligas.csv.`)
  if (liga !== '' && ligaDe !== '') l.problema('liga', 'Use a coluna "liga" ou a "liga_de", não as duas.')
  else if (ligaDe !== '') {
    const competicaoId = l.referencia('liga_de', 'A competição', idsCompeticoes, 'competicoes.csv')
    vaga.ligaDe = { competicaoId, posicao: l.inteiro('liga_posicao', 1, MAXIMO_TIMES) }
    if (origem === 'liga') l.problema('origem', 'A origem "liga" precisa da coluna "liga".')
  } else if (origem === 'torneio') l.problema('liga_de', 'A origem "torneio" precisa das colunas "liga_de" e "liga_posicao".')
  else if (liga === '') l.problema('liga', 'Preencha a coluna "liga" ou a "liga_de".')
  else vaga.ligaId = l.referencia('liga', 'A liga', idsLigas, 'ligas.csv')
  if (origem === 'classificacao') {
    vaga.etapa = l.inteiro('etapa', 1, 20)
    vaga.posicao = l.inteiro('posicao', 1, MAXIMO_TIMES)
  }
  return vaga
}

const recebidos = (c: Competicao, f: FaseCompeticao) => c.fases.find((x) => x.id === f.recebe)?.avancam ?? 0
/** Os times que entram na competição, sem contar duas vezes quem passa de fase. */
const timesDe = (c: Competicao) => c.fases.reduce((n, f) => n + f.times - recebidos(c, f), 0)

/** As ligas que com certeza têm time na fase que cede os seus. Com `liga_de`, a liga pode repetir outra. */
function ligasCertas(c: Competicao, cedidos: number, timesDaLiga: (id: string) => number): Set<string> {
  const origem = c.fases.find((f) => f.vagas.length > 0)!
  // Com `times` preenchido, as últimas vagas podem ficar de fora.
  let lugares = origem.times ? origem.times - recebidos(c, origem) + cedidos : Infinity
  const certas = new Set<string>()
  for (const v of origem.vagas) {
    if (lugares <= 0) break
    if (v.ligaId !== undefined) certas.add(v.ligaId)
    lugares -= v.origem === 'liga' ? timesDaLiga(v.ligaId!) : 1
  }
  return certas
}

/** Descobre quantos times a fase tem e confere formato, vagas e semanas. As fases anteriores já foram conferidas. */
function conferirFase({ l, fase: f, competicao: c }: FaseLida, timesDaLiga: (id: string) => number, fimDoAno: number) {
  const indice = c.fases.indexOf(f)
  if (f.recebe !== undefined) {
    const anterior = c.fases.slice(0, indice).find((x) => x.id === f.recebe)
    if (!anterior) return l.problema('recebe', `A fase "${f.recebe}" não existe em "${c.id}". Ela precisa estar em uma linha acima desta.`)
    const fim = ultimaSemana(anterior)
    if (f.semana <= fim) l.problema('semana', `A fase "${anterior.id}" só termina na semana ${fim}. Comece na semana ${fim + 1} ou depois.`)
  }

  const diretas = f.vagas.reduce((n, v) => n + (v.origem === 'liga' ? timesDaLiga(v.ligaId!) : 1), 0)
  const cedidas = diretas > 0 ? c.fases.reduce((n, x) => n + (x === f ? 0 : x.pioresLigas ?? 0), 0) : 0
  if (f.pioresLigas !== undefined && c.fases.filter((x) => x !== f && x.vagas.length > 0).length !== 1) {
    return l.problema('piores_ligas', 'Para usar esta coluna, todas as vagas da competição precisam estar em uma só outra fase.')
  }
  if (f.pioresLigas !== undefined) {
    const certas = ligasCertas(c, f.pioresLigas, timesDaLiga).size
    if (f.pioresLigas > certas) {
      return l.problema('piores_ligas', `Cada liga cede um time, e só ${certas} ${certas === 1 ? 'tem' : 'têm'} vaga certa em "${c.nome}" pela coluna "liga". Use no máximo ${certas}.`)
    }
  }
  const entram = diretas - cedidas + (f.pioresLigas ?? 0) + recebidos(c, f)
  if (f.times > entram) return l.problema('times', `A fase pede ${f.times} times, mas só entram ${entram}.`)
  f.times ||= entram
  if (f.times < 2) return l.problema('id', `A fase precisa de pelo menos 2 times, e entram ${f.times}. Confira vagas.csv e a coluna "recebe".`)

  if (ultimaSemana(f) > fimDoAno) l.problema('semana', `A fase vai até a semana ${ultimaSemana(f)}, mas o ano termina na ${fimDoAno}.`)
  if (f.avancam > f.times) return l.problema('avancam', `Passam ${f.avancam} times, mas a fase tem ${f.times}.`)
  const porGrupo = f.avancam / f.grupos
  if (f.tipo === 'suico' && f.grupos > 1) return l.problema('grupos', 'A fase suíça não tem grupos.')
  if (f.tipo === 'suico' && f.avancam !== f.times / 2) return l.problema('avancam', `Na fase suíça passa metade dos times: use ${f.times / 2}.`)
  if (f.tipo === 'eliminacao' && porGrupo !== 1) return l.problema('avancam', `Na eliminação simples passa 1 time por grupo: use ${f.grupos}.`)
  if (f.tipo === 'eliminacaoDupla' && porGrupo !== 1 && porGrupo !== 2) {
    return l.problema('avancam', `Na eliminação dupla passam 1 ou 2 times por grupo: use ${f.grupos} ou ${2 * f.grupos}.`)
  }
  if (f.times < 2 * f.grupos) return l.problema('grupos', 'Cada grupo precisa de pelo menos 2 times.')

  // O jogador pode fechar a categoria, e a competição segue sem o time dele.
  if (ehDaBase(c) && f.recebe === undefined) {
    if (f.tipo !== 'todosContraTodos') return l.problema('tipo', 'A primeira fase de uma competição da base precisa ser todos_contra_todos.')
    const sobram = f.times - 1
    const menorGrupo = Math.floor(sobram / f.grupos)
    if (menorGrupo < 2) return l.problema('grupos', `Um time pode fechar a base, e sobrariam ${sobram}. Cada grupo precisa de pelo menos 2.`)
    if (f.avancam > menorGrupo * f.grupos) return l.problema('avancam', `Um time pode fechar a base, e sobrariam ${sobram}. Use no máximo ${menorGrupo * f.grupos}.`)
  }

  let rodadas: number
  try {
    const nomes = Array.from({ length: f.times }, (_, i) => String(i))
    rodadas = FORMATOS[f.tipo].rodadas(nomes, { tipo: f.tipo, grupos: f.grupos, avancam: f.avancam, semente: '', regioes: {} })
  } catch (e) {
    return l.problema('tipo', (e as Error).message)
  }
  try {
    distribuirDias(rodadas, f.semana, f.semanas, f.dias)
  } catch (e) {
    return l.problema('semanas', (e as Error).message)
  }
  const porSemana = Math.ceil(rodadas / f.semanas)
  if (f.tipo === 'todosContraTodos' && porSemana > SERIES_POR_SEMANA) {
    l.problema('semanas', `Cada time jogaria ${porSemana} séries por semana, e o limite é ${SERIES_POR_SEMANA}. Use pelo menos ${Math.ceil(rodadas / SERIES_POR_SEMANA)} semanas.`)
  }
}

/** A vaga só pode usar resultados de competições que já terminaram. */
function conferirVaga({ l, vaga: v, competicao: c }: VagaLida, etapas: Map<string, Competicao>, porId: Map<string, Competicao>, ligasDe: (c: Competicao) => string[]) {
  function conferir(origem: Competicao, posicao: number, colunaFim: string, colunaPosicao: string) {
    if (fimDe(origem) >= inicioDe(c)) l.problema(colunaFim, `"${origem.nome}" termina na semana ${fimDe(origem)}, e "${c.nome}" começa na ${inicioDe(c)}.`)
    if (posicao > timesDe(origem)) l.problema(colunaPosicao, `"${origem.nome}" só tem ${timesDe(origem)} times.`)
  }
  if (v.ligaDe) conferir(porId.get(v.ligaDe.competicaoId)!, v.ligaDe.posicao, 'liga_de', 'liga_posicao')
  if (v.origem !== 'classificacao') return
  // Com `liga_de`, a liga só se conhece durante o ano: todas as possíveis precisam servir.
  for (const liga of ligasDaVaga(v, porId, ligasDe)) {
    const etapa = etapas.get(chaveDaEtapa(liga, v.etapa))
    if (!etapa) l.problema('etapa', `A liga "${liga}" não tem a etapa ${v.etapa}.`)
    else conferir(etapa, v.posicao!, 'etapa', 'posicao')
  }
}

/** As ligas que podem ocupar a vaga. */
function ligasDaVaga(v: Vaga, porId: Map<string, Competicao>, ligasDe: (c: Competicao) => string[]): string[] {
  if (v.ligaId !== undefined) return [v.ligaId]
  return ligasDe(porId.get(v.ligaDe!.competicaoId)!).filter((x) => !v.exceto.includes(x))
}

/** Um time não pode estar em duas competições na mesma semana. */
function conferirSemanas(fases: FaseLida[], ligasDe: (c: Competicao) => string[]) {
  fases.forEach(({ l, fase, competicao }, i) => {
    const conflito = fases.slice(0, i).find((x) =>
      x.competicao !== competicao && x.competicao.categoria === competicao.categoria && x.fase.semana <= ultimaSemana(fase) && fase.semana <= ultimaSemana(x.fase)
      && ligasDe(x.competicao).some((id) => ligasDe(competicao).includes(id)))
    if (conflito) {
      l.problema('semana', `Os mesmos times podem estar em "${conflito.competicao.nome}" na semana ${Math.max(fase.semana, conflito.fase.semana)}.`)
    }
  })
}
