import { ENTROSAMENTO, ESTADO, MAESTRIA, MERCADO } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { ATRIBUTOS, POSICOES, type Jogador } from '../tipos'
import { treinarBase } from './base'
import type { Carreira } from './carreira'
import { salarioNaLiga } from './contratos'
import { somarMaestria } from './desempenho'
import { treinarSemana } from './evolucao'
import { fecharSemanaDaOrg } from './financas'
import { negociarDaIA } from './mercadoDaIA'
import { seguirPatch } from './patches'
import { seguirJanela } from './staff'
import { seguirSoloQ } from './soloq'
import { semanaAbsoluta, semanasDoAno } from './temporada'
import { rendimentoDaSemana } from './treinos'
import { escalarNaCarreira, limitarMoral, treinarEntrosamento, type EstadoJogador, type Vestiario } from './vestiario'

/** Fecha a semana, depois dos jogos de domingo: treino, recuperação, o humor de quem ficou no banco, os pagamentos, o mercado dos outros times, a janela da staff e o patch. */
export function virarSemana(c: Carreira): Carreira {
  const jogadores = { ...c.vestiario.jogadores }
  const times = { ...c.vestiario.times }
  const treinados = new Map<string, Jogador>()
  const campeoes = new Map(c.mundo.campeoes.map((x) => [x.id, x]))
  // O dia já passou: a semana que fecha é a de ontem.
  const semana = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  const rendimento = rendimentoDaSemana(c)
  for (const time of c.mundo.times) {
    const meu = time.id === c.timeId
    const { entrosamento, ultimaEscalacao } = times[time.id]!
    const lembrado = entrosamento * (1 - ENTROSAMENTO.esquecido)
    // Os treinos do meu time já contaram no dia deles.
    times[time.id] = { ultimaEscalacao, entrosamento: meu ? lembrado : treinarEntrosamento(lembrado, 1) }
    const { jogadores: titulares, reservas, tecnico } = escalarNaCarreira(c, time.id)
    const elenco = [...POSICOES.map((p) => titulares[p]), ...reservas]
    const jogosDoTime = elenco.reduce((s, j) => s + jogadores[j.id]!.jogosNaSemana, 0) / POSICOES.length
    const timeJogou = elenco.some((j) => jogadores[j.id]!.jogosNaSemana > 0)
    for (const j of elenco) {
      const e = jogadores[j.id]!
      // Uma semana sem jogos do time não deixa ninguém no banco.
      const semanasParado = e.jogosNaSemana > 0 ? 0 : e.semanasParado + (timeJogou ? 1 : 0)
      const titular = titulares[j.posicao]
      const incomodado = timeJogou && titular !== j && semanasParado >= ESTADO.banco.semanas
        && calcularOver(titular) - calcularOver(j) <= ESTADO.banco.diferencaDeOver
      // Nos outros times, quem decide é sempre o técnico.
      const { jogador, estado } = treinarSemana(j, meu ? e : { ...e, foco: { tipo: 'tecnico' } }, {
        tecnico, timeJogou, semana, semanasDoAno: semanasDoAno(c.mundo), campeoes, semente: `${c.temporada.semente}:semana:${semana}:${j.id}`, ...(meu && { rendimento }),
      })
      const contrato = c.mercado.contratos[j.id]
      const presencas = meu && contrato?.titularidade ? (timeJogou ? [...(e.presencas ?? []), [e.jogosNaSemana, jogosDoTime] as [number, number]].slice(-MERCADO.humor.semanas) : e.presencas) : undefined
      const contrariado = (presencas && promessaQuebrada(presencas) ? MERCADO.humor.promessa : 0)
        + (contrato && contrato.salario < MERCADO.humor.salarioBaixo * salarioNaLiga(c.mercado, calcularOver(j), time.ligaId) ? MERCADO.humor.salario : 0)
      const comEquipe = meu || titular !== j ? { jogador, estado } : treinarComOutroTime(jogador, estado, semana)
      treinados.set(j.id, comEquipe.jogador)
      const { presencas: _, ...resto } = comEquipe.estado
      jogadores[j.id] = {
        ...resto, ...(presencas && { presencas }), foco: e.foco, semanasParado, jogosNaSemana: 0,
        moral: limitarMoral(e.moral * (1 - ESTADO.moralEsquecida) - (incomodado ? ESTADO.banco.perda : 0) - contrariado),
      }
    }
  }
  const mundo = { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => treinados.get(j.id) ?? j) }
  const relatorio = c.mundo.jogadores.flatMap((j, i) => (j.timeId === c.timeId ? mudancas(j, mundo.jogadores[i]!) : []))
  return seguirPatch(seguirJanela(negociarDaIA(fecharSemanaDaOrg(seguirSoloQ(treinarBase({ ...c, mundo, vestiario: { ...c.vestiario, jogadores, times, relatorio, sessoesFeitas: {} } }, semana))))))
}

/** Com semanas suficientes para julgar, ele jogou menos do que o prometido. */
function promessaQuebrada(presencas: [number, number][]): boolean {
  const [dele, doTime] = presencas.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0])
  return presencas.length >= MERCADO.humor.semanas && dele < MERCADO.humor.parteDosJogos * doTime
}

/** O treino em equipe dos times da IA, que não é jogado: um pouco de maestria nos melhores campeões. */
function treinarComOutroTime(j: Jogador, e: EstadoJogador, semana: number): { jogador: Jogador; estado: EstadoJogador } {
  const { campeoes, ganho } = MAESTRIA.daIA
  const melhores = Object.entries(j.maestrias).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, campeoes)
  return {
    jogador: { ...j, maestrias: { ...j.maestrias, ...Object.fromEntries(melhores.map(([id, m]) => [id, somarMaestria(m, ganho)])) } },
    estado: { ...e, usos: { ...e.usos, ...Object.fromEntries(melhores.map(([id]) => [id, semana])) } },
  }
}

const mudancas = (antes: Jogador, depois: Jogador): Vestiario['relatorio'] => ATRIBUTOS
  .filter((a) => antes.atributos[a] !== depois.atributos[a])
  .map((atributo) => ({ jogadorId: antes.id, atributo, de: antes.atributos[atributo], para: depois.atributos[atributo] }))
