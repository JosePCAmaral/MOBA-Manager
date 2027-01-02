import { MERCADO, STAFF } from '../motor/constantes'
import { qualidadeDaStaff } from '../motor/escalar'
import { calcularOver } from '../motor/jogador'
import { criarRng, sortear } from '../motor/rng'
import { FUNCOES_STAFF, type FuncaoStaff, type Jogador, type MembroStaff, type Mundo } from '../tipos'
import { DIAS_DA_SEMANA } from './agenda'
import type { Carreira } from './carreira'
import { podePagar } from './contratos'
import { overDaEscalacao } from './desempenho'
import { motivoDoSaldo } from './financas'
import { salarioDaStaff } from './receitas'
import { diasDoAno, semanaAbsoluta, semanasDoAno } from './temporada'
import { escalarNaCarreira } from './vestiario'

/** Onde o olheiro acha que está o potencial. Contém sempre o verdadeiro, em um ponto que só depende do jogador. */
export function faixaPotencial(j: Jogador, olheiro: number): { de: number; ate: number } {
  const over = calcularOver(j)
  const potencial = Math.max(j.potencial, over)
  const { pior, melhor } = STAFF.faixaPotencial
  const largura = Math.round(pior + ((melhor - pior) * (olheiro - 1)) / 98)
  const abaixo = Math.round(largura * sortear(criarRng(`potencial:${j.id}`)))
  return { de: Math.max(over, potencial - abaixo), ate: Math.min(99, potencial + largura - abaixo) }
}

const janelaNaSemana = (mundo: Mundo, semana: number) => mundo.calendario.some((p) => p.janela && semana >= p.inicio && semana <= p.fim)
const semanaNoAno = (c: Carreira) => ((semanaAbsoluta(c) - 1) % semanasDoAno(c.mundo)) + 1

/** Se hoje é semana de janela, para a staff e para os jogadores. */
export const janelaAberta = (c: Carreira) => janelaNaSemana(c.mundo, semanaNoAno(c))
/** Se a janela mais longa do calendário começa hoje. */
export function abriuAJanelaPrincipal(c: Carreira): boolean {
  if (c.dia % DIAS_DA_SEMANA !== 0 || c.dia >= diasDoAno(c.mundo)) return false
  const janelas = c.mundo.calendario.filter((p) => p.janela)
  const maior = Math.max(...janelas.map((p) => p.fim - p.inicio))
  return janelas.find((p) => p.fim - p.inicio === maior)?.inicio === semanaNoAno(c)
}
/** A semana, desde o começo da carreira, em que a última janela abriu. Zero antes da primeira. */
export function ultimaAbertura(c: Carreira): number {
  const ano = semanasDoAno(c.mundo)
  const aberta = (absoluta: number) => janelaNaSemana(c.mundo, ((absoluta - 1) % ano) + 1)
  for (let s = semanaAbsoluta(c); s > 0; s--) if (aberta(s) && ((s - 1) % ano === 0 || !aberta(s - 1))) return s
  return 0
}

/** Os times de tier 1, do maior over ao menor. */
function timesPorForca(c: Carreira): string[] {
  const tier1 = new Set(c.mundo.ligas.filter((l) => l.tier === 1).map((l) => l.id))
  return c.mundo.times.filter((t) => tier1.has(t.ligaId))
    .map(({ id }) => ({ id, over: overDaEscalacao(escalarNaCarreira(c, id)) }))
    .sort((a, b) => b.over - a.over || (a.id < b.id ? -1 : 1)).map((t) => t.id)
}

/** A maior qualidade que aceita um time, pelo lugar dele entre os de tier 1. */
function qualidadeQueAceita(ordem: string[], timeId: string): number {
  const lugar = ordem.indexOf(timeId)
  const posicao = lugar < 0 ? 0 : ordem.length === 1 ? 1 : 1 - lugar / (ordem.length - 1)
  return STAFF.aceita.minimo + STAFF.aceita.ganho * posicao
}

const livresNaFuncao = (staff: MembroStaff[], funcao: FuncaoStaff) => staff.filter((s) => s.timeId === '' && s.funcao === funcao)
  .sort((a, b) => b.qualidade - a.qualidade || (a.id < b.id ? -1 : 1))

/** Livres na função, do melhor ao pior, e se aceitam o meu time. */
export function candidatos(c: Carreira, funcao: FuncaoStaff): { membro: MembroStaff; aceita: boolean }[] {
  const maxima = qualidadeQueAceita(timesPorForca(c), c.timeId)
  return livresNaFuncao(c.mundo.staff, funcao).map((membro) => ({ membro, aceita: membro.qualidade <= maxima }))
}

export function podeContratar(c: Carreira, funcao: FuncaoStaff): 'sim' | 'foraDaJanela' | 'jaTrocou' {
  if (!janelaNaSemana(c.mundo, semanaNoAno(c))) return 'foraDaJanela'
  return c.vestiario.trocasStaff.includes(funcao) ? 'jaTrocou' : 'sim'
}

/** Aberta: a última semana dela. Fechada: a semana em que a próxima abre. Nula se o calendário não tem nenhuma. */
export function proximaJanela(c: Carreira): { aberta: boolean; semana: number; anoQueVem: boolean } | null {
  const ano = semanasDoAno(c.mundo)
  const hoje = semanaNoAno(c)
  const aberta = janelaNaSemana(c.mundo, hoje)
  // Com o ano terminado, hoje já conta como a primeira semana do seguinte.
  const acabou = c.dia >= diasDoAno(c.mundo)
  if (aberta) {
    let semana = hoje
    while (semana < ano && janelaNaSemana(c.mundo, semana + 1)) semana++
    return { aberta, semana, anoQueVem: false }
  }
  for (let n = 1; n < ano; n++) {
    const semana = ((hoje + n - 1) % ano) + 1
    if (janelaNaSemana(c.mundo, semana)) return { aberta, semana, anoQueVem: semana < hoje || acabou }
  }
  return null
}

/** O novo entra no time, e quem estava na função fica livre. */
const trocar = (staff: MembroStaff[], timeId: string, novo: MembroStaff) => staff.map((s) =>
  s.id === novo.id ? { ...s, timeId } : s.timeId === timeId && s.funcao === novo.funcao ? { ...s, timeId: '' } : s)

/** Quanto a folha muda por ano se esta pessoa entrar no lugar de quem está na função. */
export function diferencaDaStaff(c: Carreira, membroId: string): number {
  const novo = c.mundo.staff.find((s) => s.id === membroId)!
  const atual = c.mundo.staff.find((s) => s.timeId === c.timeId && s.funcao === novo.funcao)
  const { ligaId } = c.mundo.times.find((t) => t.id === c.timeId)!
  return salarioDaStaff(c.mundo, novo.qualidade, ligaId) - (atual ? salarioDaStaff(c.mundo, atual.qualidade, ligaId) : 0)
}
/** Por que o dinheiro não dá para esta pessoa. Nulo: dá. */
export function motivoDaStaff(c: Carreira, membroId: string): string | null {
  const porAno = diferencaDaStaff(c, membroId)
  const saldo = porAno > 0 ? motivoDoSaldo(c) : null
  return saldo ?? (podePagar(c, c.timeId, { agora: 0, porAno }) === 'sim' ? null : `Os salários passariam de ${Math.round(MERCADO.folhaMaxima * 100)}% do orçamento.`)
}

export function contratar(c: Carreira, membroId: string): Carreira {
  const membro = c.mundo.staff.find((s) => s.id === membroId)
  if (!membro || membro.timeId !== '') throw new Error(`"${membroId}" não está livre.`)
  if (podeContratar(c, membro.funcao) !== 'sim') throw new Error('Não dá para trocar esta função agora.')
  if (!candidatos(c, membro.funcao).some((x) => x.membro.id === membroId && x.aceita)) throw new Error(`"${membroId}" não aceita o seu time.`)
  const motivo = motivoDaStaff(c, membroId)
  if (motivo !== null) throw new Error(motivo)
  return {
    ...c, mundo: { ...c.mundo, staff: trocar(c.mundo.staff, c.timeId, membro) },
    vestiario: { ...c.vestiario, trocasStaff: [...c.vestiario.trocasStaff, membro.funcao] },
  }
}

/** Cada time da IA troca quem está bem abaixo do melhor que o aceita. Os mais fortes escolhem antes. */
function contratacoesDaIA(c: Carreira): Mundo {
  const ordem = timesPorForca(c)
  let { mundo } = c
  for (const timeId of ordem) {
    if (timeId === c.timeId) continue
    const maxima = qualidadeQueAceita(ordem, timeId)
    for (const funcao of FUNCOES_STAFF) {
      const melhor = livresNaFuncao(mundo.staff, funcao).find((s) => s.qualidade <= maxima)
      if (melhor && melhor.qualidade - qualidadeDaStaff(mundo, timeId, funcao) >= STAFF.vantagemParaTrocar) {
        mundo = { ...mundo, staff: trocar(mundo.staff, timeId, melhor) }
      }
    }
  }
  return mundo
}

/** Depois do domingo: os outros times contratam se a janela fechou, e as minhas trocas e as conversas zeram se uma vai abrir. */
export function seguirJanela(c: Carreira): Carreira {
  const ano = semanasDoAno(c.mundo)
  const fechada = semanaNoAno({ ...c, dia: c.dia - 1 })
  const aberta = (semana: number) => semana >= 1 && semana <= ano && janelaNaSemana(c.mundo, semana)
  const seguinte = (fechada % ano) + 1
  const mundo = aberta(fechada) && !aberta(fechada + 1) ? contratacoesDaIA(c) : c.mundo
  const abre = aberta(seguinte) && !aberta(seguinte - 1)
  return abre || mundo !== c.mundo ? { ...c, mundo, vestiario: abre ? { ...c.vestiario, trocasStaff: [] } : c.vestiario, mercado: abre ? { ...c.mercado, conversas: {}, negocios: {} } : c.mercado } : c
}
