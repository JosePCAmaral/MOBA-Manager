import { ajustarOver, calcularOver, gerarAtributos, gerarMaestrias } from '../motor/jogador'
import { regrasDaLiga } from '../motor/regras'
import {
  ATRIBUTOS,
  CLASSES,
  DANOS,
  FUNCOES,
  FUNCOES_STAFF,
  POSICOES,
  TRACOS,
  type Atributo,
  type Campeao,
  type Funcao,
  type Jogador,
  type Liga,
  type MembroStaff,
  type Mundo,
  type PassoDraft,
  type Patrocinador,
  type Regiao,
  type Regras,
  type Sinergia,
  type Time,
} from '../tipos'
import { lerCsv, type Problema } from './csv'
import { Leitor, paraSnake } from './leitor'
import { lerCompeticoes } from './lerCompeticoes'

export type { Problema } from './csv'

/** Nome do arquivo -> conteúdo em texto. */
export type ArquivosPack = Record<string, string>

export const VERSAO_FORMATO = 1
const JOGOS_MD5 = 5
const MINIMO_POR_POSICAO = 12
const PATCH_SEMANAS = 4
const ESTRANGEIROS = 2

export function lerPack(arquivos: ArquivosPack): { mundo?: Mundo; problemas: Problema[] } {
  const problemas: Problema[] = []
  const erro = (arquivo: string, mensagem: string, onde: Partial<Problema> = {}) =>
    problemas.push({ nivel: 'erro', arquivo, mensagem, ...onde })

  function planilha(arquivo: string, obrigatorias: string[], opcionais: string[] = []): Leitor[] {
    const texto = arquivos[arquivo]
    if (texto === undefined) {
      erro(arquivo, 'A planilha não está no pack.')
      return []
    }
    if (texto.includes('\uFFFD')) {
      erro(arquivo, 'Os acentos desta planilha não puderam ser lidos. No Excel, salve como "CSV UTF-8".')
      return []
    }
    const { colunas, linhas } = lerCsv(texto)
    for (const { linha } of linhas.filter((l) => l.sobra)) {
      erro(arquivo, 'A linha tem mais valores do que colunas. Se algum valor usa vírgula, como 0,02, escreva com ponto ou entre aspas.', { linha })
    }
    const ausentes = obrigatorias.filter((c) => !colunas.includes(c))
    for (const coluna of ausentes) erro(arquivo, `Falta a coluna "${coluna}".`, { linha: 1, coluna })
    for (const coluna of colunas) {
      if (coluna !== '' && !obrigatorias.includes(coluna) && !opcionais.includes(coluna)) {
        problemas.push({ nivel: 'aviso', arquivo, linha: 1, coluna, mensagem: `A coluna "${coluna}" não é usada.` })
      }
    }
    // Sem uma coluna obrigatória, cada linha repetiria o mesmo erro.
    return ausentes.length > 0 ? [] : linhas.map((l) => new Leitor(arquivo, l, problemas))
  }

  function comId<T extends { id: string }>(leitores: Leitor[], ler: (l: Leitor, id: string) => T): T[] {
    const vistos = new Set<string>()
    return leitores.map((l) => {
      const id = l.texto('id')
      if (id !== '' && vistos.has(id)) l.problema('id', `O id "${id}" está repetido.`)
      vistos.add(id)
      return ler(l, id)
    })
  }
  const ids = (itens: { id: string }[]) => new Set(itens.map((i) => i.id))

  lerManifesto(arquivos['pack.json'], erro)

  const regioes = comId(planilha('regioes.csv', ['id', 'nome']), (l, id): Regiao => ({ id, nome: l.texto('nome') }))
  const idsRegioes = ids(regioes)

  const leitoresLigas = planilha('ligas.csv', ['id', 'nome', 'regiao', 'tier'])
  const ligas = comId(leitoresLigas, (l, id): Liga => ({
    id,
    nome: l.texto('nome'),
    regiaoId: l.referencia('regiao', 'A região', idsRegioes, 'regioes.csv'),
    tier: l.numero('tier', 1, 10),
  }))
  const idsLigas = ids(ligas)

  const leitoresTimes = planilha('times.csv', ['id', 'nome', 'sigla', 'liga', 'cor1', 'cor2', 'orcamento'], ['fas'])
  const times = comId(leitoresTimes, (l, id): Time => ({
    id,
    nome: l.texto('nome'),
    sigla: l.texto('sigla'),
    ligaId: l.referencia('liga', 'A liga', idsLigas, 'ligas.csv'),
    cor1: l.cor('cor1'),
    cor2: l.cor('cor2'),
    orcamento: l.numero('orcamento', 0, 1e12),
    ...(l.opcional('fas') !== '' && { fas: l.inteiro('fas', 1, 1e10) }),
  }))
  const idsTimes = ids(times)
  const regiaoDoTime = new Map(times.map((t) => [t.id, ligas.find((x) => x.id === t.ligaId)?.regiaoId ?? '']))

  const colunasFuncoes = FUNCOES.map(paraSnake)
  const campeoes = comId(
    planilha(
      'campeoes.csv',
      ['id', 'nome', 'posicao', 'classe', 'dano', 'inicio', 'meio', 'fim', ...colunasFuncoes, 'dificuldade', 'traco'],
      ['posicao2'],
    ),
    (l, id): Campeao => ({
      id,
      nome: l.texto('nome'),
      posicao: l.lista('posicao', 'Posição', POSICOES),
      ...(l.opcional('posicao2') !== '' && { posicao2: l.lista('posicao2', 'Posição', POSICOES) }),
      classe: l.lista('classe', 'Classe', CLASSES),
      dano: l.lista('dano', 'Dano', DANOS),
      forca: { inicio: l.numero('inicio', 1, 10), meio: l.numero('meio', 1, 10), fim: l.numero('fim', 1, 10) },
      funcoes: Object.fromEntries(FUNCOES.map((f) => [f, l.numero(paraSnake(f), 0, 10)])) as Record<Funcao, number>,
      dificuldade: Math.round(l.numero('dificuldade', 1, 3)) as 1 | 2 | 3,
      traco: l.lista('traco', 'Traço', TRACOS, 'o'),
    }),
  )
  const idsCampeoes = ids(campeoes)

  const colunasAtributos = ATRIBUTOS.map(paraSnake)
  const jogadores = comId(
    planilha('jogadores.csv', ['id', 'nick', 'time', 'posicao', 'idade', 'over', 'potencial'], ['regiao', ...colunasAtributos]),
    (l, id): Jogador => {
      const posicao = l.lista('posicao', 'Posição', POSICOES)
      const over = Math.round(l.numero('over', 1, 99))
      const preenchidos = colunasAtributos.filter((c) => l.opcional(c) !== '')
      let atributos: Record<Atributo, number>
      if (preenchidos.length === ATRIBUTOS.length) {
        atributos = Object.fromEntries(ATRIBUTOS.map((a) => [a, l.numero(paraSnake(a), 1, 99)])) as Record<Atributo, number>
        if (calcularOver({ posicao, atributos }) !== over) {
          atributos = ajustarOver({ posicao, atributos } as Jogador, over).atributos
        }
      } else {
        if (preenchidos.length > 0) {
          const falta = colunasAtributos.find((c) => l.opcional(c) === '')!
          l.problema(falta, 'Preencha os 8 atributos ou deixe todos vazios para o jogo gerar.')
        }
        atributos = gerarAtributos({ id, posicao }, over)
      }
      let potencial = Math.round(l.numero('potencial', 1, 99))
      if (potencial < over) {
        l.problema('potencial', `O potencial (${potencial}) é menor que o over (${over}) e será usado ${over}.`, 'aviso')
        potencial = over
      }
      const timeId = l.opcional('time') === '' ? '' : l.referencia('time', 'O time', idsTimes, 'times.csv')
      const regiao = l.opcional('regiao')
      if (timeId === '' && regiao === '') l.problema('regiao', 'Jogador sem time precisa de uma região de regioes.csv.')
      return {
        id,
        nick: l.texto('nick'),
        timeId,
        regiaoId: regiao === '' ? regiaoDoTime.get(timeId) ?? '' : l.referencia('regiao', 'A região', idsRegioes, 'regioes.csv'),
        posicao,
        idade: l.numero('idade', 14, 60),
        potencial,
        atributos,
        maestrias: {},
      }
    },
  )
  const idsJogadores = ids(jogadores)

  // Opcional: sem a planilha, o jogo inventa os nomes.
  const nicks: string[] = []
  const emUso = new Set(jogadores.map((j) => j.nick))
  for (const l of arquivos['nicks.csv'] === undefined ? [] : planilha('nicks.csv', ['nick'])) {
    const nick = l.texto('nick')
    if (nicks.includes(nick)) l.problema('nick', `O nick "${nick}" está repetido.`)
    else if (emUso.has(nick)) l.problema('nick', `O nick "${nick}" já é de um jogador.`)
    nicks.push(nick)
  }

  // A planilha é opcional: sem ela, todo time tem uma staff mediana.
  const ocupadas = new Set<string>()
  const staff = arquivos['staff.csv'] === undefined ? [] : comId(planilha('staff.csv', ['id', 'nome', 'time', 'funcao', 'qualidade']), (l, id): MembroStaff => {
    const membro = {
      id, nome: l.texto('nome'), timeId: l.opcional('time') === '' ? '' : l.referencia('time', 'O time', idsTimes, 'times.csv'),
      funcao: l.lista('funcao', 'Função', FUNCOES_STAFF), qualidade: Math.round(l.numero('qualidade', 1, 99)),
    }
    const lugar = `${membro.timeId} ${membro.funcao}`
    if (membro.timeId !== '' && ocupadas.has(lugar)) l.problema('funcao', `O time "${membro.timeId}" já tem alguém nesta função.`)
    ocupadas.add(lugar)
    return membro
  })

  // Quem não tem a planilha joga com marcas genéricas.
  const patrocinadores = arquivos['patrocinadores.csv'] === undefined ? [] : comId(planilha('patrocinadores.csv', ['id', 'nome'], ['regiao']), (l, id): Patrocinador => ({
    id, nome: l.texto('nome'), ...(l.opcional('regiao') !== '' && { regiaoId: l.referencia('regiao', 'A região', idsRegioes, 'regioes.csv') }),
  }))

  const informadas = new Map<string, Record<string, number>>()
  for (const l of planilha('maestrias.csv', ['jogador', 'campeao', 'valor'])) {
    const jogador = l.referencia('jogador', 'O jogador', idsJogadores, 'jogadores.csv')
    const campeao = l.referencia('campeao', 'O campeão', idsCampeoes, 'campeoes.csv')
    const doJogador = informadas.get(jogador) ?? {}
    if (doJogador[campeao] !== undefined) l.problema('campeao', `A maestria de "${jogador}" em "${campeao}" está repetida.`)
    doJogador[campeao] = l.numero('valor', 0, 100)
    informadas.set(jogador, doJogador)
  }

  const sinergias = planilha('sinergias.csv', ['campeao_a', 'campeao_b', 'bonus']).map((l): Sinergia => ({
    campeaoA: l.referencia('campeao_a', 'O campeão', idsCampeoes, 'campeoes.csv'),
    campeaoB: l.referencia('campeao_b', 'O campeão', idsCampeoes, 'campeoes.csv'),
    bonus: l.numero('bonus', 0, 0.02),
  }))

  const { regras, regrasDasLigas, patchSemanas } = lerRegras(planilha('regras.csv', ['chave', 'valor'], ['liga']), idsLigas, arquivos['regras.csv'] !== undefined, erro)

  const { competicoes, competicoesDaBase, calendario } = lerCompeticoes({ planilha, idsRegioes, ligas, leitoresLigas, times, problemas })

  leitoresTimes.forEach((l, i) => {
    const doTime = jogadores.filter((j) => j.timeId === times[i]!.id)
    const faltam = POSICOES.filter((p) => !doTime.some((j) => j.posicao === p))
    if (faltam.length > 0) l.problema('id', `O time "${times[i]!.nome}" não tem jogador para: ${faltam.join(', ')}.`)
  })

  if (arquivos['campeoes.csv'] !== undefined) {
    const todas = [regras, ...ligas.map((l) => regrasDaLiga({ regras, regrasDasLigas }, l.id))]
    const minimo = Math.max(...todas.map((r) => r.draft.length + (r.fearless ? 10 * (JOGOS_MD5 - 1) : 0)))
    if (campeoes.length < minimo) {
      erro('campeoes.csv', `São necessários pelo menos ${minimo} campeões para uma MD5 com estas regras. Há ${campeoes.length}.`)
    }
    for (const p of POSICOES) {
      const quantos = campeoes.filter((c) => c.posicao === p).length
      if (quantos < MINIMO_POR_POSICAO) {
        erro('campeoes.csv', `A posição ${p} tem ${quantos} campeões. São necessários pelo menos ${MINIMO_POR_POSICAO}.`)
      }
    }
  }

  if (problemas.some((p) => p.nivel === 'erro')) return { problemas }
  for (const j of jogadores) j.maestrias = gerarMaestrias(j, informadas.get(j.id) ?? {}, campeoes)
  return { mundo: { regioes, ligas, times, jogadores, staff, campeoes, sinergias, regras, regrasDasLigas, patchSemanas, competicoes, competicoesDaBase, nicks, patrocinadores, calendario }, problemas }
}

type Erro = (arquivo: string, mensagem: string, onde?: Partial<Problema>) => void

function lerManifesto(texto: string | undefined, erro: Erro) {
  if (texto === undefined) return erro('pack.json', 'O arquivo não está no pack.')
  let dados: unknown
  try {
    dados = JSON.parse(texto.replace(/^\uFEFF/, ''))
  } catch {
    return erro('pack.json', 'O arquivo não é um JSON válido.')
  }
  const m = (typeof dados === 'object' && dados !== null ? dados : {}) as Record<string, unknown>
  for (const campo of ['id', 'nome']) {
    if (typeof m[campo] !== 'string' || m[campo] === '') erro('pack.json', `Falta o campo "${campo}".`)
  }
  if (m['versaoFormato'] !== VERSAO_FORMATO) {
    erro('pack.json', `Este jogo lê packs com versaoFormato ${VERSAO_FORMATO}. O pack usa "${String(m['versaoFormato'])}".`)
  }
}

const CHAVES_REGRAS = ['fearless', 'draft', 'melhor_de']

/** Linhas sem liga valem para todas. Linhas com liga mudam só aquela regra, só naquela liga. */
function lerRegras(leitores: Leitor[], idsLigas: Set<string>, existe: boolean, erro: Erro): Pick<Mundo, 'regras' | 'regrasDasLigas' | 'patchSemanas'> {
  const gerais: Partial<Regras> = {}
  const porLiga = new Map<string, Partial<Regras>>()
  const vistas = new Set<string>()
  let patchSemanas = PATCH_SEMANAS
  for (const l of leitores) {
    const liga = l.opcional('liga') === '' ? '' : l.referencia('liga', 'A liga', idsLigas, 'ligas.csv')
    const chave = l.texto('chave').toLowerCase()
    const valor = l.texto('valor')
    if (vistas.has(`${liga}:${chave}`)) l.problema('chave', `A regra "${chave}" está repetida${liga && ` para a liga "${liga}"`}.`)
    vistas.add(`${liga}:${chave}`)
    if (liga && !porLiga.has(liga)) porLiga.set(liga, {})
    const regras = liga ? porLiga.get(liga)! : gerais
    if (chave === 'fearless') {
      if (!['sim', 'nao', 'não'].includes(valor.toLowerCase())) l.problema('valor', `"${valor}" não é válido. Use sim ou nao.`)
      regras.fearless = valor.toLowerCase() === 'sim'
    } else if (chave === 'melhor_de') {
      if (!['1', '3', '5'].includes(valor)) l.problema('valor', `"${valor}" não é válido. Use 1, 3 ou 5.`)
      else regras.melhorDe = Number(valor) as 1 | 3 | 5
    } else if (chave === 'draft') {
      const passos = valor.toUpperCase().split(/\s+/)
      const picks = (vez: string) => passos.filter((p) => p === `P${vez}`).length
      if (!passos.every((p) => /^[BP][12]$/.test(p)) || picks('1') !== 5 || picks('2') !== 5) {
        l.problema('valor', 'Use B1, B2, P1 e P2 separados por espaço, com 5 escolhas (P) para cada time.')
      } else {
        regras.draft = passos.map((p): PassoDraft => ({ tipo: p[0] === 'B' ? 'ban' : 'pick', vez: p[1] === '1' ? 1 : 2 }))
      }
    } else if (chave === 'estrangeiros') {
      regras.estrangeiros = l.inteiro('valor', 0, 20)
    } else if (chave === 'patch_semanas') {
      if (liga) l.problema('liga', 'O patch vale para todas as ligas. Deixe a coluna "liga" vazia.')
      patchSemanas = l.inteiro('valor', 0, 52)
    } else {
      l.problema('chave', `A regra "${chave}" não é usada.`, 'aviso')
    }
  }
  if (existe) for (const c of CHAVES_REGRAS) if (!vistas.has(`:${c}`)) erro('regras.csv', `Falta a regra "${c}" para todas as ligas.`)
  return { regras: { melhorDe: 3, fearless: true, draft: [], estrangeiros: ESTRANGEIROS, ...gerais }, regrasDasLigas: Object.fromEntries(porLiga), patchSemanas }
}
