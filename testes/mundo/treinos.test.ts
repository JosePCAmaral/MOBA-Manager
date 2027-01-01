import { describe, expect, it } from 'vitest'
import { ENTROSAMENTO, TREINO } from '../../src/motor/constantes'
import { criarRng, sortear } from '../../src/motor/rng'
import type { ConfigSerie } from '../../src/motor/serie'
import { avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, registrarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { aplicarSerie, overDaEscalacao } from '../../src/mundo/desempenho'
import { simularSerie } from '../../src/mundo/simularSerie'
import { configDaSerie, seriesDoDia } from '../../src/mundo/temporada'
import { adversariosPossiveis, agendaDeTreinos, campDe, definirTreinos, podeSurgirSerie, previsaoDeEnergia, rivaisDaSemana, treinarEmEquipe } from '../../src/mundo/treinos'
import { escalarNaCarreira, salaDe, type EstadoJogador } from '../../src/mundo/vestiario'
import { lerPack } from '../../src/pack/lerPack'
import { montarPasso, temPlacares } from '../../src/ui/carreira/avancarDias'
import { jogarAte } from '../dia/apoio'
import { comLigaSemJogos, packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

/** t1 a t8 e, sem jogos, t91 e t92 na região r1; t9 a t16 na r2. `sedes` vale para a Copa. */
function mundoCom(sedes = '') {
  const p = comLigaSemJogos(packComTorneio())
  const linhas = p['competicoes.csv']!.trimEnd().split('\n')
  const csv = linhas.map((l, i) => `${l},${i === 0 ? 'sede' : l.startsWith('copa') ? sedes : ''}`).join('\n') + '\n'
  return lerPack({ ...p, 'competicoes.csv': csv }).mundo!
}
const MODOS = { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false } as const
const rapido = (c: ConfigSerie) => (sortear(criarRng(c.semente)) < 0.5 ? placar((c.melhorDe + 1) / 2, 0) : placar(0, (c.melhorDe + 1) / 2))
const nova = (timeId = 't1', mundo = mundoCom()) => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente: 'treinos' })
function passar(c: Carreira, ate: (c: Carreira) => boolean): Carreira {
  while (!ate(c)) {
    if (minhaSerieDeHoje(c)) c = registrarMinhaSerie(c, jogarAte(criarMinhaSerie(c, MODOS), (d) => d.fase === 'fim'))
    c = avancarDia(c, rapido).carreira
  }
  return c
}
const ateDia = (c: Carreira, dia: number) => passar(c, (x) => x.dia >= dia)
const regiaoDe = (c: Carreira, id: string) => c.mundo.ligas.find((l) => l.id === c.mundo.times.find((t) => t.id === id)!.ligaId)!.regiaoId
const naCopa = (c: Carreira) => Object.values(c.temporada.competicoes['copa']!.entradas!).flat()
/** Segunda-feira da semana da Copa, vista por um time que está nela e por um que não está. */
const copa = (sedes = '') => ateDia(nova('t1', mundoCom(sedes)), 49)
const como = (c: Carreira, timeId: string): Carreira => ({ ...c, timeId })
const com = (c: Carreira, e: Partial<EstadoJogador>): Carreira => ({
  ...c, vestiario: { ...c.vestiario, jogadores: Object.fromEntries(Object.entries(c.vestiario.jogadores).map(([id, x]) => [id, { ...x, ...e }])) },
})

describe('com quem dá para treinar', () => {
  it('durante a etapa, só há adversários da mesma região, dos dois tiers', () => {
    const c = nova()
    const times = adversariosPossiveis(c, 1)
    expect(times).toContain('t91')
    expect(times.some((t) => c.mundo.times.find((x) => x.id === t)!.ligaId === 'l1')).toBe(true)
    expect(times).not.toContain('t1')
    expect(times.every((t) => regiaoDe(c, t) === 'r1')).toBe(true)
    const overs = times.map((t) => overDaEscalacao(escalarNaCarreira(c, t)))
    expect(overs).toEqual([...overs].sort((a, b) => b - a))
  })

  it('no torneio, entram os participantes de outras regiões e os times da sede', () => {
    const c = copa('r2')
    const eu = naCopa(c).find((t) => regiaoDe(c, t) === 'r1')!
    expect(campDe(c, eu)).toEqual({ competicaoId: 'copa', sede: 'r2' })
    const times = adversariosPossiveis(como(c, eu), 50)
    const rivais = seriesDoDia(c.temporada, 54).concat(seriesDoDia(c.temporada, 55)).map((x) => x.serie).filter((s) => [s.a, s.b].includes(eu)).flatMap((s) => [s.a, s.b])
    const esperados = c.mundo.times.map((t) => t.id).filter((t) => !rivais.includes(t) && t !== eu && (naCopa(c).includes(t) || regiaoDe(c, t) === 'r2'))
    expect(rivais).toHaveLength(2)
    expect([...times].sort()).toEqual(esperados.sort())
    expect(times.some((t) => naCopa(c).includes(t))).toBe(true)
  })

  it('sem sede, só com quem está no torneio; em casa, não com quem viajou', () => {
    const c = copa()
    const eu = naCopa(c)[0]!
    expect(campDe(c, eu)).toEqual({ competicaoId: 'copa', sede: null })
    expect(adversariosPossiveis(como(c, eu), 50).every((t) => naCopa(c).includes(t))).toBe(true)
    const fora = c.mundo.times.find((t) => t.ligaId === 'l1' && !naCopa(c).includes(t.id))!.id
    expect(campDe(c, fora)).toBeNull()
    expect(adversariosPossiveis(como(c, fora), 50).some((t) => naCopa(c).includes(t))).toBe(false)
  })

  it('a sede muda de um ano para o outro, na ordem da planilha', () => {
    const c = copa('r2 r1')
    const ano = (numero: number) => campDe({ ...c, temporada: { ...c.temporada, numero } }, naCopa(c)[0]!)!.sede
    expect([ano(1), ano(2), ano(3)]).toEqual(['r2', 'r1', 'r2'])
  })

  it('eliminado do torneio, volta a treinar na própria região', () => {
    // No fim da fase suíça do Mundial, quatro dos oito ficam de fora.
    const c = passar(nova(), (x) => x.temporada.competicoes['final']!.fases.some((f) => f.faseId === 'mata'))
    const fases = c.temporada.competicoes['final']!.fases
    const mata = fases.find((f) => f.faseId === 'mata')!.times
    const eliminados = fases.find((f) => f.faseId === 'suica')!.times.filter((t) => !mata.includes(t))
    expect(eliminados.length).toBeGreaterThan(0)
    expect(mata.every((t) => campDe(c, t)?.competicaoId === 'final')).toBe(true)
    expect(eliminados.every((t) => campDe(c, t) === null)).toBe(true)
    expect(adversariosPossiveis(como(c, eliminados[0]!), c.dia).every((t) => regiaoDe(c, t) === regiaoDe(c, eliminados[0]!))).toBe(true)
  })

  it('depois do torneio, ninguém continua nele', () => {
    const c = ateDia(nova(), 85)
    expect(c.mundo.times.filter((t) => campDe(c, t.id))).toEqual([])
  })
})

describe('o que a tela de treino mostra', () => {
  it('os rivais da semana podem treinar em algum dia dela; depois do último dia de treino, os da próxima', () => {
    const c = nova()
    const em = (dias: number[], x = c) => new Set(dias.flatMap((d) => adversariosPossiveis(x, d)))
    expect(rivaisDaSemana(c).length).toBeGreaterThan(0)
    expect(new Set(rivaisDaSemana(c))).toEqual(em([1, 2, 3]))
    const sexta = { ...c, dia: 4 }
    expect(new Set(rivaisDaSemana(sexta))).toEqual(em([8, 9, 10], sexta))
  })

  it('a previsão de energia nunca melhora ao aumentar a intensidade', () => {
    const id = 't1-topo'
    const cansado = com(nova(), { energia: -0.04 })
    const ordem = ['cai', 'igual', 'sobe', 'cheia']
    const notas = (['forte', 'normal', 'leve', 'descanso'] as const).map((i) => ordem.indexOf(previsaoDeEnergia(cansado, id, i)))
    expect(notas).toEqual([...notas].sort((a, b) => a - b))
    expect(previsaoDeEnergia(cansado, id, 'descanso')).toBe('sobe')
    expect(previsaoDeEnergia(nova(), id, 'descanso')).toBe('cheia')
  })

  it('no mata-mata, avisa que pode surgir série enquanto o time não cai; na fase de pontos, não', () => {
    expect(podeSurgirSerie(nova())).toBe(false)
    const c = copa()
    for (const t of naCopa(c)) expect(podeSurgirSerie(como(c, t))).toBe(true)
    const jogada = (x: Carreira) => x.temporada.competicoes['copa']!.fases[0]!.series.find((s) => s.resultado)
    const depois = passar(c, (x) => jogada(x) !== undefined)
    const { a, b, resultado } = jogada(depois)!
    const [venceu, perdeu] = resultado!.vencedor === 'a' ? [a, b] : [b, a]
    expect([venceu, perdeu].map((t) => podeSurgirSerie(como(depois, t)))).toEqual([true, false])
  })
})

describe('a agenda da semana', () => {
  it('o adversário escolhido define o dia: se ele só pode em outro dia de treino, o treino vai para lá', () => {
    const c = nova()
    const rivalId = rivaisDaSemana(c).find((id) => c.mundo.times.find((t) => t.id === id)!.ligaId === 'l1')!
    const ocupado = { ...c, temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, {
      ...x, fases: x.fases.map((f) => ({ ...f, series: f.series.map((s, i, todas) => (i === todas.findIndex((y) => (y.a === rivalId || y.b === rivalId) && y.a !== 't1' && y.b !== 't1') ? { ...s, dia: 2 } : s)) })),
    }])) } }
    expect(adversariosPossiveis(ocupado, 2)).not.toContain(rivalId)
    const livre = TREINO.dias[1].find((d) => adversariosPossiveis(ocupado, d).includes(rivalId))!
    expect(livre).toBeDefined()
    expect(agendaDeTreinos(definirTreinos(ocupado, { quantidade: 1, rivalId })).treinos).toEqual([{ dia: livre, rivalId }])
    expect(agendaDeTreinos(definirTreinos(ocupado, { quantidade: 1, rivalId: null })).treinos[0]!.dia).toBe(2)
  })

  it('uma semana com série tem um treino na quarta; sem série, dois, na terça e na quinta, com times diferentes', () => {
    expect(agendaDeTreinos(nova()).treinos.map((t) => t.dia)).toEqual([2])
    const ferias = agendaDeTreinos(ateDia(nova(), 84))
    expect(ferias.treinos.map((t) => t.dia)).toEqual([85, 87])
    expect(new Set(ferias.treinos.map((t) => t.rivalId)).size).toBe(2)
  })

  it('não treina em dia de série nem com quem vai enfrentar até domingo', () => {
    // A liga do t9 joga quinta e sexta.
    for (let n = 9; n <= 16; n++) {
      const c = definirTreinos(nova(`t${n}`), { quantidade: 2, rivalId: null })
      const minhas = [3, 4].flatMap((d) => seriesDoDia(c.temporada, d)).map((x) => x.serie).filter((s) => s.a === c.timeId || s.b === c.timeId)
      const { treinos } = agendaDeTreinos(c)
      expect(treinos.length).toBe(2)
      for (const t of treinos) {
        expect(minhas.map((s) => s.dia)).not.toContain(t.dia)
        expect(minhas.flatMap((s) => [s.a, s.b])).not.toContain(t.rivalId)
        expect(seriesDoDia(c.temporada, t.dia).flatMap((x) => [x.serie.a, x.serie.b])).not.toContain(t.rivalId)
      }
    }
  })

  it('vale o rival que escolhi, se ele puder; senão, o de força mais próxima', () => {
    const c = nova('t4')
    const rival = adversariosPossiveis(c, 2).at(-1)!
    expect(agendaDeTreinos(definirTreinos(c, { quantidade: 1, rivalId: rival })).treinos).toEqual([{ dia: 2, rivalId: rival }])
    const over = (t: string) => overDaEscalacao(escalarNaCarreira(c, t))
    const perto = agendaDeTreinos(definirTreinos(c, { quantidade: 1, rivalId: 't12' })).treinos[0]!.rivalId
    const menor = Math.min(...adversariosPossiveis(c, 2).map((t) => Math.abs(over(t) - over('t4'))))
    expect(Math.abs(over(perto) - over('t4'))).toBe(menor)
  })

  it('o técnico varia: quem treinou comigo nas duas semanas anteriores fica para depois', () => {
    const c = ateDia(nova(), 84)
    const rivais = ateDia(c, 98).vestiario.treinos.slice(-4).map((t) => t.rivalId)
    expect(new Set(rivais).size).toBe(4)
    // Só com dois rivais na região, eles se revezam.
    const poucos = { ...c, mundo: { ...c.mundo, times: c.mundo.times.map((t) => (['t1', 't91', 't92'].includes(t.id) ? { ...t, ligaId: 'acesso' } : { ...t, ligaId: 'l2' })) } }
    const [a, b, x, y] = ateDia(poucos, 98).vestiario.treinos.slice(-4).map((t) => t.rivalId)
    expect([x, y]).toEqual([a, b])
    expect(a).not.toBe(b)
  })

  it('cansado, o técnico cancela; com zero treinos pedidos, também é descanso', () => {
    expect(agendaDeTreinos(com(nova(), { energia: -0.04 }))).toEqual({ treinos: [], motivo: 'descanso' })
    expect(agendaDeTreinos(definirTreinos(nova(), { quantidade: 0, rivalId: null }))).toEqual({ treinos: [], motivo: 'descanso' })
    expect(agendaDeTreinos(com(definirTreinos(nova(), { quantidade: 1, rivalId: null }), { energia: -0.04 })).treinos).toHaveLength(1)
  })

  it('sem adversário livre, a semana segue e o motivo é semRival', () => {
    const c = nova()
    const sozinho = { ...c, mundo: { ...c.mundo, ligas: c.mundo.ligas.map((l) => (l.id === 'l1' ? { ...l, regiaoId: 'longe' } : l)), times: c.mundo.times.map((t) => (['t1', 't91', 't92'].includes(t.id) ? t : { ...t, ligaId: 'l2' })) } }
    expect(agendaDeTreinos(sozinho)).toEqual({ treinos: [], motivo: 'semRival' })
    expect(ateDia(sozinho, 5).vestiario.treinos).toEqual([])
  })

  it('depois de quinta não há mais dia, e quem já treinou não tem motivo para mostrar', () => {
    expect(agendaDeTreinos({ ...nova(), dia: 4 })).toEqual({ treinos: [], motivo: 'semDia' })
    expect(agendaDeTreinos(ateDia(nova(), 4))).toEqual({ treinos: [], motivo: null })
  })

  it('não aceita um rival que não existe nem o próprio time', () => {
    expect(() => definirTreinos(nova(), { quantidade: 1, rivalId: 'sumiu' })).toThrow()
    expect(() => definirTreinos(nova(), { quantidade: 1, rivalId: 't1' })).toThrow()
  })
})

describe('o treino', () => {
  it('acontece com os rivais que a agenda mostrava na segunda', () => {
    const c = ateDia(nova(), 84)
    const { treinos } = agendaDeTreinos(c)
    expect(treinos).toHaveLength(2)
    expect(ateDia(c, 89).vestiario.treinos.slice(-2).map(({ dia, rivalId }) => ({ dia, rivalId }))).toEqual(treinos)
  })

  it('usa as regras da minha liga e não muda tabela, estatísticas, forma, moral nem o rival', () => {
    const c = { ...nova('t9'), dia: 2 }
    let usada: ConfigSerie | null = null
    const d = treinarEmEquipe(c, (x) => { usada = x; return simularSerie(x) })
    const [treino] = d.vestiario.treinos
    expect(treino).toMatchObject({ dia: 2, rivalId: agendaDeTreinos(c).treinos[0]!.rivalId })
    expect(usada!).toMatchObject({ melhorDe: 3, decisivo: false, semente: `${c.temporada.semente}:treino:2` })
    expect(d.temporada).toBe(c.temporada)
    const titulares = Object.values(escalarNaCarreira(c, 't9').jogadores).map((j) => j.id)
    for (const j of c.mundo.jogadores) {
      const [antes, depois] = [c.vestiario.jogadores[j.id]!, d.vestiario.jogadores[j.id]!]
      const jogador = d.mundo.jogadores.find((x) => x.id === j.id)!
      if (titulares.includes(j.id)) {
        expect(depois).toEqual({ ...antes, energia: -TREINO.energia, usos: depois.usos })
        const usados = Object.keys(depois.usos)
        expect(usados.length).toBeGreaterThan(0)
        for (const u of usados) expect(jogador.maestrias[u]!).toBeGreaterThan(j.maestrias[u] ?? 0)
        expect(treino!.campeoes).toEqual(expect.arrayContaining(usados))
      } else {
        expect(depois).toBe(antes)
        expect(jogador).toBe(j)
      }
    }
  })

  it('rende mais contra times fortes, entre 0,6 e 1,3', () => {
    const ganho = (timeId: string, rivalId: string) => treinarEmEquipe({ ...definirTreinos(nova(timeId), { quantidade: 1, rivalId }), dia: 2 }, rapido).vestiario.times[timeId]!.entrosamento - ENTROSAMENTO.inicial
    const base = ENTROSAMENTO.porTreino * (100 - ENTROSAMENTO.inicial)
    expect(ganho('t1', 't91')).toBeCloseTo(base * 1.3, 8)
    const c = nova('t8')
    const fraco = adversariosPossiveis(c, 2).at(-1)!
    const fator = 1 + (overDaEscalacao(escalarNaCarreira(c, fraco)) - overDaEscalacao(escalarNaCarreira(c, 't8'))) / 20
    expect(ganho('t8', fraco)).toBeCloseTo(base * fator, 8)
  })

  it('mesma carreira, mesmos treinos, e guarda só os últimos', () => {
    const c = ateDia(nova(), 60)
    expect(c.vestiario.treinos).toHaveLength(TREINO.guardados)
    expect(passar(nova(), (x) => x.dia >= 60)).toEqual(c)
  })

  it('no ano novo, a lista recomeça', () => {
    expect(virarAno(ateDia(nova(), 98)).vestiario.treinos).toEqual([])
  })

  it('o passo do dia leva o treino, e o dia espera a leitura', () => {
    const antes = { ...nova(), dia: 2 }
    const { carreira: depois, parada } = avancarDia(antes, rapido)
    const passo = montarPasso(antes, depois, parada)
    expect(passo.treino).toEqual(depois.vestiario.treinos[0])
    expect(temPlacares(passo)).toBe(true)
    const seguinte = avancarDia(depois, rapido)
    expect(montarPasso(depois, seguinte.carreira, null).treino).toBeUndefined()
  })
})

describe('entrosamento', () => {
  const nota = (c: Carreira, id: string) => c.vestiario.times[id]!.entrosamento

  it('cai 5% no domingo; os outros times recebem o ganho de um treino e maestria nos três melhores campeões dos titulares', () => {
    const c = { ...nova(), dia: 6, temporada: { ...nova().temporada, competicoes: {} } }
    const d = avancarDia({ ...c, mundo: { ...c.mundo, competicoes: [] } }, rapido).carreira
    expect(nota(d, 't1')).toBeCloseTo(57, 10)
    expect(nota(d, 't2')).toBeCloseTo(57 + 0.08 * 43, 10)
    const maestrias = (x: Carreira) => x.mundo.jogadores.find((j) => j.id === 't92-topo')!.maestrias
    const melhores = Object.entries(maestrias(c)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([id]) => id)
    for (const id of melhores) expect(maestrias(d)[id]! - maestrias(c)[id]!).toBeCloseTo(Math.min(0.4, 100 - maestrias(c)[id]!), 5)
  })

  it('o técnico não troca quem vinha jogando por um reserva quase igual, só por um claramente melhor', () => {
    const c = nova()
    const titular = c.mundo.jogadores.find((j) => j.id === 't1-meio')!
    const comReserva = (mais: number): Carreira => ({
      ...c,
      mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, { ...titular, id: 'reserva', atributos: Object.fromEntries(Object.entries(titular.atributos).map(([a, v]) => [a, v + mais])) as typeof titular.atributos }] },
      vestiario: {
        ...c.vestiario, jogadores: { ...c.vestiario.jogadores, reserva: c.vestiario.jogadores['t1-meio']! },
        times: { ...c.vestiario.times, t1: { entrosamento: 60, ultimaEscalacao: ['t1-meio'] } },
      },
    })
    expect(escalarNaCarreira(comReserva(1), 't1').jogadores.meio.id).toBe('t1-meio')
    expect(escalarNaCarreira(comReserva(4), 't1').jogadores.meio.id).toBe('reserva')
  })

  it('cada titular diferente da última série oficial custa 6', () => {
    const c = nova()
    const x = seriesDoDia(c.temporada, 5)[0]!
    const [a] = [x.serie.a]
    const config = configDaSerie(c.mundo, c.temporada, x, salaDe(c))
    const r = simularSerie(config)
    const primeira = aplicarSerie(salaDe(c), config, r, 1)
    const titulares = Object.values(config.escalacoes.a.jogadores).map((j) => j.id)
    expect(primeira.vestiario.times[a]).toEqual({ entrosamento: 60, ultimaEscalacao: titulares })
    const repetida = aplicarSerie(primeira, config, r, 1)
    expect(repetida.vestiario.times[a]!.entrosamento).toBe(60)
    const outros = { ...primeira, vestiario: { ...primeira.vestiario, times: { ...primeira.vestiario.times, [a]: { entrosamento: 60, ultimaEscalacao: ['x', 'y', ...titulares.slice(2)] } } } }
    expect(aplicarSerie(outros, config, r, 1).vestiario.times[a]).toEqual({ entrosamento: 48, ultimaEscalacao: titulares })
  })
})
