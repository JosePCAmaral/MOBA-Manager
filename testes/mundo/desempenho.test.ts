import { describe, expect, it } from 'vitest'
import { simularSerie, type ResumoSerie } from '../../src/mundo/simularSerie'
import type { ConfigSerie } from '../../src/motor/serie'
import { agir } from '../../src/dia/dia'
import { avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, registrarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { aplicarSerie, chanceEsperada } from '../../src/mundo/desempenho'
import { inverterSerie } from '../../src/mundo/simularSerie'
import { configDaSerie, semanaAbsoluta, seriesDoDia } from '../../src/mundo/temporada'
import { salaDe, type EstadoJogador, type Sala } from '../../src/mundo/vestiario'
import { definirTreinos } from '../../src/mundo/treinos'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'
import { jogarAte } from '../dia/apoio'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const pack = packComTorneio()
/** Os times vão de over 70 (t1) a 85 (t16). O t16 tem um reserva quase igual no meio e um muito pior no topo. */
const mundo = lerPack({
  ...pack,
  'jogadores.csv': `${pack['jogadores.csv']!.trimEnd()}\nquase,Quase,t16,meio,20,83,90\nfraco,Fraco,t16,topo,18,60,90\n`,
}).mundo!
/** Sem treinos contra outros times, que gastariam energia. Metade dos períodos é individual, e o treino rende o normal. */
const semEquipe = (c: Carreira) => definirTreinos(c, { dias: Array.from({ length: 7 }, () => ['individual', 'folga']), rivalId: null })
const nova = (timeId = 't16', semente = 'desempenho') => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente })
const MODOS = { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false } as const
const rapido = (x: ConfigSerie) => placar((x.melhorDe + 1) / 2, 0)
const ateMinha = (c: Carreira): Carreira => (minhaSerieDeHoje(c) ? c : ateMinha(avancarDia(c, rapido).carreira))

/** Uma série entre dois times, com `vitorias` do primeiro. Todos com a mesma linha de abates. */
function serie(a: string, b: string, vencedores: ('a' | 'b')[], stats = { abates: 2, mortes: 2, assistencias: 2 }): [ConfigSerie, ResumoSerie] {
  const t = nova().temporada
  const x = { ...seriesDoDia(t, [...Array(40).keys()].find((d) => seriesDoDia(t, d).length > 0)!)[0]! }
  const base = configDaSerie(mundo, t, x, salaDe(nova()))
  const escalacao = (id: string) => ({ ...base.escalacoes.a, timeId: id, jogadores: Object.fromEntries(POSICOES.map((p) => [p, mundo.jogadores.find((j) => j.id === `${id}-${p}`)!])) as ConfigSerie['escalacoes']['a']['jogadores'] })
  const campeoes = (de: number) => Object.fromEntries(POSICOES.map((p, i) => [p, `c${de + i}`])) as ResumoSerie['jogos'][number]['campeoes']['a']
  const jogos = vencedores.map((vencedor) => ({
    vencedor, minutos: 30, abates: { a: 10, b: 10 }, campeoes: { a: campeoes(1), b: campeoes(11) }, bans: [],
    stats: [a, b].flatMap((id) => POSICOES.map((p) => ({ jogadorId: `${id}-${p}`, ...stats }))),
  }))
  const n = vencedores.filter((v) => v === 'a').length
  return [{ ...base, escalacoes: { a: escalacao(a), b: escalacao(b) } }, { placar: { a: n, b: jogos.length - n }, vencedor: n * 2 > jogos.length ? 'a' : 'b', jogos }]
}
const de = (s: Sala, id: string): EstadoJogador => s.vestiario.jogadores[id]!
const inicio = salaDe(nova())
const jogar = (s: Sala, ...x: Parameters<typeof serie>) => aplicarSerie(s, ...serie(...x), 1)

describe('depois de uma série', () => {
  it('times iguais: 50%; 5 de over a mais: 70%', () => {
    expect(chanceEsperada(80, 80)).toBe(0.5)
    expect(chanceEsperada(85, 80)).toBeCloseTo(0.7, 2)
    expect(chanceEsperada(80, 85)).toBeCloseTo(0.3, 2)
  })

  it('com troca no meio, o esperado de cada jogo é o de quem jogou nele', () => {
    const [config, r] = serie('t16', 't15', ['a', 'b'])
    const fraco = mundo.jogadores.find((j) => j.id === 'fraco')!
    const titular = config.escalacoes.a.jogadores.topo
    const trocada: ConfigSerie = { ...config, escalacoes: { ...config.escalacoes, a: { ...config.escalacoes.a, jogadores: { ...config.escalacoes.a.jogadores, topo: fraco }, reservas: [titular] } } }
    const comTroca: ResumoSerie = { ...r, jogos: [r.jogos[0]!, { ...r.jogos[1]!, stats: r.jogos[1]!.stats.map((x) => (x.jogadorId === titular.id ? { ...x, jogadorId: 'fraco' } : x)) }] }
    const sem = aplicarSerie(inicio, config, r, 1)
    const com = aplicarSerie(inicio, trocada, comTroca, 1)
    const notas = (s: Sala) => de(s, 't16-meio').ultimas
    expect(notas(com)[0]).toBe(notas(sem)[0])
    // Com o time mais fraco, a derrota pesa menos.
    expect(notas(com)[1]).toBeGreaterThan(notas(sem)[1]!)
    expect(de(com, 't16-topo').ultimas).toHaveLength(1)
    expect(de(com, 'fraco').ultimas).toHaveLength(1)
  })

  it('a troca na minha série chega à carreira, e o entrosamento cai uma vez', () => {
    const emTres = { ...mundo, competicoes: mundo.competicoes.map((x) => ({ ...x, fases: x.fases.map((f) => ({ ...f, melhorDe: 3 as const })) })) }
    let c = ateMinha(criarCarreira(emTres, { id: 'c', manager: 'Zé', timeId: 't16', semente: 'desempenho' }))
    const eu = { ...c.vestiario.times.t16!, ultimaEscalacao: POSICOES.map((p) => `t16-${p}`) }
    c = { ...c, vestiario: { ...c.vestiario, titulares: { topo: 't16-topo', meio: 't16-meio' }, times: { ...c.vestiario.times, t16: eu } } }
    const d = jogarAte(criarMinhaSerie(c, MODOS), (x) => x.fase === 'resultado')
    const fim = jogarAte(agir(d, { tipo: 'trocarTitular', jogadorId: 'quase' }), (x) => x.fase === 'fim')
    const depois = registrarMinhaSerie(c, fim)
    const jogos = fim.resumos.length
    expect([de(salaDe(depois), 't16-meio').jogosNaSemana, de(salaDe(depois), 'quase').jogosNaSemana]).toEqual([1, jogos - 1])
    expect(depois.vestiario.times.t16!.entrosamento).toBe(eu.entrosamento - 6)
    expect(depois.vestiario.times.t16!.ultimaEscalacao).toContain('quase')
    // A troca vale só para esta série.
    expect(depois.vestiario.titulares).toEqual(c.vestiario.titulares)
  })

  it('vencer um time muito mais fraco quase não muda a forma; perder dele derruba', () => {
    const venceu = de(jogar(inicio, 't16', 't1', ['a']), 't16-topo')
    const perdeu = de(jogar(inicio, 't16', 't1', ['b']), 't16-topo')
    expect(venceu.forma).toBeGreaterThan(0)
    expect(venceu.forma).toBeLessThan(0.0005)
    expect(perdeu.forma).toBeLessThan(-0.0035)
    expect(venceu.moral).toBeLessThan(0.001)
    expect(perdeu.moral).toBeLessThan(-0.006)
    // O azarão ganha o que o favorito perde.
    expect(de(jogar(inicio, 't16', 't1', ['b']), 't1-topo').forma).toBeCloseTo(-perdeu.forma, 10)
  })

  it('quem joga melhor que o rival da posição ganha mais forma', () => {
    const [config, r] = serie('t8', 't9', ['a'])
    r.jogos[0]!.stats[2] = { jogadorId: 't8-meio', abates: 12, mortes: 0, assistencias: 8 }
    const s = aplicarSerie(inicio, config, r, 1)
    expect(de(s, 't8-meio').forma).toBeGreaterThan(de(s, 't8-topo').forma)
    expect(de(s, 't9-meio').forma).toBeLessThan(de(s, 't9-topo').forma)
  })

  it('só os últimos 5 jogos contam, e os valores não saem das faixas', () => {
    let s = inicio
    for (let i = 0; i < 12; i++) s = jogar(s, 't1', 't16', ['a', 'a', 'a'], { abates: 30, mortes: 0, assistencias: 0 })
    const [astro, vitima] = [de(s, 't1-meio'), de(s, 't16-meio')]
    expect(astro.ultimas).toHaveLength(5)
    expect(astro.forma).toBeLessThanOrEqual(0.03)
    expect(astro.moral).toBe(0.03)
    expect(vitima.moral).toBe(-0.03)
    expect(vitima.forma).toBeGreaterThanOrEqual(-0.03)
    expect(vitima.energia).toBe(-0.06)
    // Cinco jogos ruins apagam os bons.
    for (let i = 0; i < 5; i++) s = jogar(s, 't1', 't16', ['b'])
    expect(de(s, 't1-meio').forma).toBeLessThan(0)
  })

  it('quem ficou no banco não cansa nem ganha forma, e cada jogo cansa quem jogou', () => {
    const s = jogar(inicio, 't16', 't1', ['a', 'b', 'a'])
    expect(de(s, 'quase')).toEqual(de(inicio, 'quase'))
    expect(de(s, 't16-meio')).toMatchObject({ jogosNaSemana: 3, usos: { c3: 1 } })
    expect(de(s, 't16-meio').energia).toBeCloseTo(-0.018, 10)
    expect(s.mundo.jogadores.find((j) => j.id === 'quase')).toBe(inicio.mundo.jogadores.find((j) => j.id === 'quase'))
  })

  it('trocado no meio da série, cada um leva só os jogos que fez', () => {
    const [config, r] = serie('t16', 't1', ['a', 'a'])
    r.jogos[1]!.stats[2]!.jogadorId = 'quase'
    const s = aplicarSerie(inicio, config, r, 1)
    expect(de(s, 't16-meio').jogosNaSemana).toBe(1)
    expect(de(s, 'quase').jogosNaSemana).toBe(1)
  })

  it('cada jogo oficial dá 0,4 de maestria no campeão usado, sem passar de 100', () => {
    const maestria = (s: Sala, id: string, c: string) => s.mundo.jogadores.find((j) => j.id === id)!.maestrias[c]!
    let s = jogar(inicio, 't16', 't1', ['a', 'b', 'a'])
    expect(maestria(s, 't16-meio', 'c3')).toBeCloseTo(Math.min(100, maestria(inicio, 't16-meio', 'c3') + 1.2), 10)
    expect(maestria(s, 't16-meio', 'c4')).toBe(maestria(inicio, 't16-meio', 'c4'))
    for (let i = 0; i < 90; i++) s = jogar(s, 't16', 't1', ['a', 'b', 'a'])
    expect(maestria(s, 't16-meio', 'c3')).toBe(100)
  })

  it('pedidos negados no draft baixam a moral depois da série', () => {
    const [config, r] = serie('t16', 't1', ['a'])
    const sem = aplicarSerie(inicio, config, r, 1)
    const com = aplicarSerie(inicio, config, r, 1, { 't16-meio': -0.01 })
    expect(de(com, 't16-meio').moral).toBeCloseTo(de(sem, 't16-meio').moral - 0.01, 10)
    expect(de(com, 't16-topo')).toEqual(de(sem, 't16-topo'))
  })

  it('a ordem das séries do dia não muda o resultado', () => {
    const [x, y] = [serie('t16', 't1', ['a']), serie('t8', 't9', ['b', 'b'])]
    expect(aplicarSerie(aplicarSerie(inicio, ...x, 1), ...y, 1)).toEqual(aplicarSerie(aplicarSerie(inicio, ...y, 1), ...x, 1))
  })
})

describe('na carreira', () => {
  it('a minha série e a da IA mudam o vestiário do mesmo jeito', () => {
    const lados = new Set<boolean>()
    for (const time of ['t16', 't8', 't3', 't11']) {
      const c = ateMinha(nova(time))
      const d = jogarAte(criarMinhaSerie(c, MODOS), (x) => x.fase === 'fim')
      const minha = minhaSerieDeHoje(c)!
      const souA = minha.serie.a === time
      lados.add(souA)
      const { placar: p } = d.serie
      const meu: ResumoSerie = { placar: p, vencedor: p.a > p.b ? 'a' : 'b', jogos: d.resumos }
      const esperado = aplicarSerie(salaDe(c), configDaSerie(c.mundo, c.temporada, minha, salaDe(c)), souA ? meu : inverterSerie(meu), semanaAbsoluta(c))
      const depois = registrarMinhaSerie(c, d)
      expect(depois.vestiario).toEqual(esperado.vestiario)
      expect(depois.mundo).toEqual(esperado.mundo)
      expect(depois.vestiario).not.toEqual(c.vestiario)
    }
    expect(lados.size).toBe(2)
  })

  it('avançar o dia muda quem jogou, e as séries do dia começam todas do mesmo estado', () => {
    let c = semEquipe(nova('t1'))
    while (seriesDoDia(c.temporada, c.dia).length === 0) c = avancarDia(c, rapido).carreira
    const vistos: ConfigSerie[] = []
    const depois = avancarDia(c, (x) => { vistos.push(x); return simularSerie(x) }).carreira
    expect(vistos.length).toBeGreaterThan(1)
    for (const x of vistos) {
      for (const e of Object.values(x.escalacoes)) {
        expect(e.estados[e.jogadores.meio.id]).toMatchObject({ forma: 0, moral: 0, energia: 0 })
        expect(depois.vestiario.jogadores[e.jogadores.meio.id]!.energia).toBeLessThan(0)
      }
    }
  })

  it('a semana absoluta continua de um ano para o outro', () => {
    const c = nova()
    expect(semanaAbsoluta(c)).toBe(1)
    expect(semanaAbsoluta({ ...c, dia: 13 })).toBe(2)
    expect(semanaAbsoluta({ ...c, dia: 0, temporada: { ...c.temporada, numero: 3 } })).toBe(29)
  })
})

describe('no fim do domingo', () => {
  const domingo = (c: Carreira) => avancarDia({ ...c, dia: 6, temporada: { ...c.temporada, competicoes: {} }, mundo: { ...c.mundo, competicoes: [] } }, rapido).carreira
  const com = (c: Carreira, estados: Record<string, Partial<EstadoJogador>>): Carreira => ({
    ...c, vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, ...Object.fromEntries(Object.entries(estados).map(([id, e]) => [id, { ...c.vestiario.jogadores[id]!, ...e }])) } },
  })
  const estado = (c: Carreira, id: string) => c.vestiario.jogadores[id]!

  it('recupera a energia, menos o treino da semana, sem passar de zero', () => {
    const cansados = { 't16-topo': { energia: -0.05, foco: { tipo: 'descanso' } }, 't16-cacador': { energia: -0.05, foco: { tipo: 'atributo', atributo: 'macro' }, intensidade: 'forte' }, 't16-meio': { energia: -0.05, foco: { tipo: 'atributo', atributo: 'macro' } }, 't16-atirador': { energia: -0.05 }, 't16-suporte': { energia: -0.001 } } as const
    const c = domingo(com(semEquipe(nova()), cansados))
    expect(estado(c, 't16-topo').energia).toBeCloseTo(-0.01, 10)
    expect(estado(c, 't16-cacador').energia).toBeCloseTo(-0.021, 10)
    expect(estado(c, 't16-meio').energia).toBeCloseTo(-0.016, 10)
    // O técnico manda descansar quem está muito cansado.
    expect(estado(c, 't16-atirador').energia).toBeCloseTo(-0.01, 10)
    expect(estado(c, 't16-suporte').energia).toBe(0)
    // Nos outros times, o foco e a intensidade guardados não valem.
    expect(estado(domingo(com(nova(), { 't1-topo': { energia: -0.035, foco: { tipo: 'descanso' }, intensidade: 'forte' } })), 't1-topo').energia).toBeCloseTo(-0.001, 10)
  })

  it('a moral volta 10% em direção a zero, e a contagem de jogos recomeça', () => {
    const c = domingo(com(nova(), { 't1-topo': { moral: 0.02, jogosNaSemana: 3 }, 't2-topo': { moral: -0.02 } }))
    expect(estado(c, 't1-topo').moral).toBeCloseTo(0.018, 10)
    expect(estado(c, 't2-topo').moral).toBeCloseTo(-0.018, 10)
    expect(estado(c, 't1-topo').jogosNaSemana).toBe(0)
  })

  it('o reserva quase igual ao titular se incomoda depois de 3 semanas parado; o muito pior, não', () => {
    let c = nova()
    const morais: number[] = []
    for (let i = 0; i < 4; i++) {
      c = domingo(com(c, { 't16-meio': { jogosNaSemana: 2 }, 't16-topo': { jogosNaSemana: 2 } }))
      morais.push(estado(c, 'quase').moral)
    }
    expect(morais.slice(0, 2)).toEqual([0, 0])
    expect(morais[2]).toBeCloseTo(-0.002, 10)
    expect(morais[3]).toBeLessThan(morais[2]!)
    expect(estado(c, 'fraco').moral).toBe(0)
  })

  it('semana sem jogos do time não conta como banco', () => {
    let c = nova()
    for (let i = 0; i < 6; i++) c = domingo(c)
    expect(estado(c, 'quase')).toMatchObject({ moral: 0, semanasParado: 0 })
  })
})
