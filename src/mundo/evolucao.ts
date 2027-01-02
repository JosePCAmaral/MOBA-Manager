import { ESTADO, EVOLUCAO, MAESTRIA, PESOS_OVER } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { criarRng, sortear, sortearEntre } from '../motor/rng'
import { ATRIBUTOS, type Atributo, type Campeao, type Jogador } from '../tipos'
import type { Carreira } from './carreira'
import { somarMaestria } from './desempenho'
import { limitarEnergia, type EstadoJogador, type Foco, type Intensidade } from './vestiario'

/** O treino de um jogador depois que alguém decidiu: eu ou o técnico. */
export interface Treino { foco: Exclude<Foco, { tipo: 'tecnico' }>; intensidade: Intensidade }

export interface SemanaDeTreino {
  /** Qualidade do técnico do time. */
  tecnico: number
  timeJogou: boolean
  /** Contando desde a primeira da carreira. */
  semana: number
  semanasDoAno: number
  campeoes: ReadonlyMap<string, Campeao>
  /** Quanto rende a semana, pelas horas que o time deixou para o treino individual. */
  rendimento?: number
  /** Uma por jogador e por semana. */
  semente: string
}

/** O que o técnico manda treinar. Quanto pior ele é, mais vezes erra o atributo. */
export function focoDoTecnico(j: Jogador, e: EstadoJogador, tecnico: number, semente: string): Treino {
  const { energiaDeDescanso, energiaDoForte, idadeDoForte, idadeDosAtributos, chanceDeErro } = EVOLUCAO.tecnico
  if (e.energia < energiaDeDescanso) return { foco: { tipo: 'descanso' }, intensidade: 'normal' }
  const intensidade = intensidadeDoTecnico(j, e, idadeDoForte, energiaDoForte)

  const pesos = PESOS_OVER[j.posicao]
  const melhor = ATRIBUTOS.reduce((m, a) => (pesos[a] * (99 - j.atributos[a]) > pesos[m] * (99 - j.atributos[m]) ? a : m))
  const rng = criarRng(`${semente}:foco`)
  if (sortear(rng) < chanceDeErro * (1 - tecnico / 99)) {
    const outros = ATRIBUTOS.filter((a) => a !== melhor)
    return { foco: { tipo: 'atributo', atributo: outros[Math.floor(sortear(rng) * outros.length)]! }, intensidade }
  }
  if (j.idade > idadeDosAtributos) {
    const [campeao] = Object.entries(j.maestrias).filter(([, m]) => m < MAESTRIA.dificilAcimaDe).sort((a, b) => b[1] - a[1])
    if (campeao) return { foco: { tipo: 'campeao', campeaoId: campeao[0] }, intensidade }
  }
  return { foco: { tipo: 'atributo', atributo: melhor }, intensidade }
}

const intensidadeDoTecnico = (j: Jogador, e: EstadoJogador, idade: number, energia: number): Intensidade =>
  j.idade <= idade && e.energia > energia ? 'forte' : 'normal'

/** Pontos de over por ano nesta idade, antes do treino. */
const pontosDaIdade = (idade: number) => EVOLUCAO.porIdade.find((x) => idade <= x.ate)!.pontos

/** Pontos de over por ano com este treino. Quem está no potencial não sobe, e a queda tem um piso. */
function pontosPorAno(j: Jogador, tecnico: number, treino: Pick<Treino, 'intensidade'> & { foco: Foco }): number {
  const pontos = pontosDaIdade(j.idade)
  const falta = j.potencial - calcularOver(j)
  if (pontos < 0) return falta >= EVOLUCAO.quedaMaxima ? 0 : pontos
  const distancia = Math.min(1, Math.max(0, falta) / EVOLUCAO.distanciaCheia)
  const intensidade = treino.foco.tipo === 'descanso' ? EVOLUCAO.descanso : EVOLUCAO.intensidade[treino.intensidade]
  return pontos * distancia * (EVOLUCAO.tecnico.minimo + (EVOLUCAO.tecnico.ganho * tecnico) / 99) * intensidade
}

/** A semana de treino de um jogador: atributos, maestrias e energia. Não mexe no foco guardado. */
export function treinarSemana(j: Jogador, e: EstadoJogador, ctx: SemanaDeTreino): { jogador: Jogador; estado: EstadoJogador } {
  const treino: Treino = e.foco.tipo === 'tecnico'
    ? focoDoTecnico(j, e, ctx.tecnico, ctx.semente)
    : { foco: e.foco, intensidade: e.intensidade }
  const { atributos, progresso } = evoluir(j, e, treino, ctx)
  const { maestrias, usos } = treinarCampeoes(j, e, treino, ctx)
  const custo = treino.foco.tipo === 'descanso' ? 0 : ESTADO.energiaDoTreino[treino.intensidade] * (ctx.rendimento ?? 1)
  return {
    jogador: { ...j, atributos, maestrias },
    estado: { ...e, progresso, usos, energia: limitarEnergia(e.energia + ESTADO.energiaDoDomingo - custo) },
  }
}

function evoluir(j: Jogador, e: EstadoJogador, { foco, intensidade }: Treino, ctx: SemanaDeTreino): Pick<Jogador, 'atributos'> & Pick<EstadoJogador, 'progresso'> {
  const atributos = { ...j.atributos }
  const progresso = { ...e.progresso }
  const { parado, jogosCheios, foco: noFoco, fora, variacao } = EVOLUCAO
  const pontos = pontosPorAno(j, ctx.tecnico, { foco, intensidade })
  const anual = pontos > 0 ? pontos * (ctx.rendimento ?? 1) : pontos
  // Quem não joga evolui menos. Semana sem jogos do time não castiga ninguém.
  const jogos = anual > 0 && ctx.timeJogou ? parado + (1 - parado) * Math.min(1, e.jogosNaSemana / jogosCheios) : 1
  const rng = criarRng(ctx.semente)
  for (const a of ATRIBUTOS) {
    const sorte = sortearEntre(rng, 1 - variacao, 1 + variacao)
    const fator = foco.tipo !== 'atributo' ? 1 : foco.atributo !== a ? (anual > 0 ? fora : 1) : anual > 0 ? noFoco : 0
    const ganho = (anual / ctx.semanasDoAno) * jogos * sorte * fator
    if (ganho === 0) continue
    const total = (progresso[a] ?? 0) + ganho
    const passo = Math.trunc(total)
    const muda = passo !== 0 && cabe(j, atributos, a, passo)
    if (muda) atributos[a] += passo
    progresso[a] = muda ? total - passo : Math.min(1, Math.max(-1, total))
  }
  return { atributos, progresso }
}

/** O atributo fica de 1 a 99, e o over, entre o piso da queda e o potencial. */
function cabe(j: Jogador, atributos: Record<Atributo, number>, a: Atributo, passo: number): boolean {
  const valor = atributos[a] + passo
  if (valor < 1 || valor > 99) return false
  const over = calcularOver({ posicao: j.posicao, atributos: { ...atributos, [a]: valor } })
  return passo > 0 ? over <= j.potencial : over >= j.potencial - EVOLUCAO.quedaMaxima
}

function treinarCampeoes(j: Jogador, e: EstadoJogador, { foco, intensidade }: Treino, ctx: SemanaDeTreino): Pick<Jogador, 'maestrias'> & Pick<EstadoJogador, 'usos'> {
  const maestrias = { ...j.maestrias }
  let usos = e.usos
  if (foco.tipo === 'campeao') {
    const atual = maestrias[foco.campeaoId] ?? 0
    const ganho = MAESTRIA.porTreino[ctx.campeoes.get(foco.campeaoId)!.dificuldade] * EVOLUCAO.intensidade[intensidade] * (ctx.rendimento ?? 1)
    maestrias[foco.campeaoId] = somarMaestria(atual, atual > MAESTRIA.dificilAcimaDe ? ganho / 2 : ganho)
    usos = { ...usos, [foco.campeaoId]: ctx.semana }
  }
  const { semanas, piso, perda } = MAESTRIA.semUso
  for (const [id, m] of Object.entries(maestrias)) {
    if (m > piso && ctx.semana - (usos[id] ?? 0) > semanas) maestrias[id] = Math.max(piso, somarMaestria(m, -perda))
  }
  return { maestrias, usos }
}

/** O que a ficha mostra no lugar do potencial exato, como se o jogador estivesse jogando. Um jovem no potencial é `lento`, como quem está perto dele: `estavel` entregaria o valor. */
export function ritmoDeEvolucao(j: Jogador, e: EstadoJogador, tecnico: number): 'rapido' | 'normal' | 'lento' | 'estavel' | 'queda' {
  const { idadeDoForte, energiaDoForte } = EVOLUCAO.tecnico
  const intensidade = e.foco.tipo === 'tecnico' ? intensidadeDoTecnico(j, e, idadeDoForte, energiaDoForte) : e.intensidade
  const anual = pontosPorAno(j, tecnico, { foco: e.foco, intensidade })
  const { rapido, normal, lento } = EVOLUCAO.ritmo
  if (pontosDaIdade(j.idade) > 0 && j.potencial - calcularOver(j) <= EVOLUCAO.quaseNoPotencial) return 'lento'
  return anual < 0 ? 'queda' : anual >= rapido ? 'rapido' : anual >= normal ? 'normal' : anual >= lento || pontosDaIdade(j.idade) > 0 ? 'lento' : 'estavel'
}

export function definirFoco(c: Carreira, jogadorId: string, foco: Foco, intensidade: Intensidade): Carreira {
  if (c.mundo.jogadores.find((j) => j.id === jogadorId)?.timeId !== c.timeId) throw new Error(`"${jogadorId}" não joga no seu time.`)
  if (foco.tipo === 'campeao' && !c.mundo.campeoes.some((x) => x.id === foco.campeaoId)) throw new Error(`O campeão "${foco.campeaoId}" não existe.`)
  const jogadores = { ...c.vestiario.jogadores, [jogadorId]: { ...c.vestiario.jogadores[jogadorId]!, foco, intensidade } }
  return { ...c, vestiario: { ...c.vestiario, jogadores } }
}
