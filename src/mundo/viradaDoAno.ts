import { abrirBase, taparBuracos, virarBase } from './base'
import type { Carreira } from './carreira'
import type { Jogador } from '../tipos'
import { recolherSobra, riquezaDasLigas } from './contratos'
import { fecharAnoDasFinancas } from './financas'
import { semEstatisticas } from './estatisticas'
import { aposentar, completarLivres, renovarStaff } from './geracoes'
import { renovarDaIA, renovarOsMeus } from './mercadoDaIA'
import { cumprirContratos } from './negociar'
import { criarTemporada, diasDoAno, semanasDoAno, sementeDoAno, type Temporada } from './temporada'
import { oversDe } from './vestiario'

/** Quem para de jogar sai, os salários se ajustam ao dinheiro de cada liga, e a direção renova com os meus. */
function renovarOMeu(c: Carreira): Carreira {
  c = renovarStaff(aposentar(c))
  return renovarOsMeus({ ...c, mercado: { ...c.mercado, riqueza: riquezaDasLigas(c.mundo) } })
}

export interface MudancaNoElenco { jogadorId: string; nick: string; /** O outro time. Vazio: sem time. */ timeId: string; /** Acontece só quando o ano virar. */ naVirada: boolean }
/** O que mudou no meu time neste ano, e o que a virada vai mudar se eu não fizer mais nada. Quem se aposenta fica de fora. */
export function balancoDoAno(c: Carreira): { chegaram: MudancaNoElenco[]; sairam: MudancaNoElenco[]; renovam: { jogadorId: string; nick: string; fim: number; salario: number }[]; novatos: Jogador[] } {
  const comeco = (c.temporada.numero - 1) * semanasDoAno(c.mundo)
  const doAno = c.mercado.movimentos.filter((m) => m.semana > comeco)
  const renovada = renovarOMeu(c)
  const depois = new Map(cumprirContratos(renovada).mundo.jogadores.map((j) => [j.id, j]))
  const meu = (j: Jogador | undefined) => j?.timeId === c.timeId
  const mudou = (j: Jogador, timeId: string): MudancaNoElenco => ({ jogadorId: j.id, nick: j.nick, timeId, naVirada: true })
  const meus = c.mundo.jogadores.filter(meu)
  const vieram = new Set(doAno.filter((m) => m.para === c.timeId).map((m) => m.jogadorId))
  return {
    chegaram: [...doAno.filter((m) => m.para === c.timeId).map((m) => ({ jogadorId: m.jogadorId, nick: m.nick, timeId: m.de, naVirada: false })), ...c.mundo.jogadores.filter((j) => !meu(j) && meu(depois.get(j.id))).map((j) => mudou(j, j.timeId))],
    sairam: [...doAno.filter((m) => m.de === c.timeId).map((m) => ({ jogadorId: m.jogadorId, nick: m.nick, timeId: m.para, naVirada: false })), ...meus.filter((j) => depois.has(j.id) && !meu(depois.get(j.id))).map((j) => mudou(j, depois.get(j.id)!.timeId))],
    renovam: meus.flatMap((j) => {
      const novo = renovada.mercado.contratos[j.id]
      return novo && meu(depois.get(j.id)) && novo.fim > (c.mercado.contratos[j.id]?.fim ?? Infinity) ? [{ jogadorId: j.id, nick: j.nick, fim: novo.fim, salario: novo.salario }] : []
    }),
    novatos: c.vestiario.overNoComeco ? meus.filter((j) => c.vestiario.overNoComeco![j.id] === undefined && !vieram.has(j.id)) : [],
  }
}

/** Fecha a temporada e abre a seguinte. A ordem dos passos importa: quem para abre vaga, e no fim nenhum time tem posição vazia. */
export function virarAno(c: Carreira): Carreira {
  if (c.dia < diasDoAno(c.mundo)) throw new Error('O ano ainda não terminou.')
  const { temporada } = c
  const campeoes = Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  // Dos anos passados, o jogo só lê as classificações.
  const encerrada: Temporada = {
    ...temporada,
    competicoes: Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, { ...x, fases: [], estatisticas: semEstatisticas() }])),
  }
  const anteriores = [...c.anteriores, encerrada].slice(-2)
  const numero = temporada.numero + 1

  c = cumprirContratos(renovarDaIA(renovarOMeu(c)))
  const aniversario = <T extends Jogador>(lista: T[]) => lista.map((j) => ({ ...j, idade: j.idade + 1 }))
  c = { ...c, mundo: { ...c.mundo, jogadores: aniversario(c.mundo.jogadores) }, base: c.base && { ...c.base, jovens: aniversario(c.base.jovens) } }
  // Daqui em diante já é o ano novo: os contratos de quem chega contam a partir dele.
  const semente = sementeDoAno(c.semente, numero)
  c = { ...c, dia: 0, anteriores, historico: [...c.historico, { temporada: temporada.numero, campeoes }], temporada: { ...temporada, numero, semente } }
  c = virarBase(c)
  for (const t of c.mundo.times) c = taparBuracos(c, t.id)
  c = completarLivres(c)
  c = fecharAnoDasFinancas(c)
  return abrirBase({
    ...c,
    temporada: criarTemporada(c.mundo, numero, semente, anteriores),
    // Os dias recomeçam, e um treino antigo pareceria desta semana.
    vestiario: { ...c.vestiario, treinos: [], sessoesFeitas: {}, overNoComeco: oversDe(c.mundo) },
    mercado: {
      // Uma proposta do ano passado já não vale.
      ...c.mercado, propostas: [], caixa: recolherSobra(c),
      semTime: c.mundo.jogadores.filter((j) => j.timeId === '').map((j) => j.id),
    },
  })
}
