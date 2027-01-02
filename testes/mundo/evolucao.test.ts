import { describe, expect, it } from 'vitest'
import { ATRIBUTOS, type Jogador } from '../../src/tipos'
import { ESTADO, PESOS_OVER } from '../../src/motor/constantes'
import { calcularOver } from '../../src/motor/jogador'
import { avancarDia, criarCarreira, minhaSerieDeHoje, registrarMinhaSerie, criarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { definirFoco, focoDoTecnico, ritmoDeEvolucao, treinarSemana, type SemanaDeTreino } from '../../src/mundo/evolucao'
import { criarVestiario, type EstadoJogador } from '../../src/mundo/vestiario'
import { diasDoAno } from '../../src/mundo/temporada'
import { lerPack } from '../../src/pack/lerPack'
import { jogarAte } from '../dia/apoio'
import { atributosIguais, criarCampeoesTeste, criarJogador, criarMundoTeste } from '../fabricas'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const campeoes = new Map(criarCampeoesTeste().map((c, i) => [c.id, { ...c, dificuldade: ((i % 3) + 1) as 1 | 2 | 3 }]))
const neutro = Object.values(criarVestiario(criarMundoTeste()).jogadores)[0]!
const estado = (x: Partial<EstadoJogador> = {}): EstadoJogador => ({ ...neutro, ...x })
const ctx = (x: Partial<SemanaDeTreino> = {}): SemanaDeTreino => ({ tecnico: 50, timeJogou: true, semana: 1, semanasDoAno: 48, campeoes, semente: 'treino', ...x })
const jovem = (x: Partial<Jogador> = {}) => criarJogador({ idade: 18, atributos: atributosIguais(70), potencial: 82, ...x })

/** Um ano de treinos. `jogos` por semana, e a energia se mantém cheia para medir só a evolução. */
function ano(j: Jogador, e: EstadoJogador, x: Partial<SemanaDeTreino> = {}, jogos = 4, semanas = 48): { jogador: Jogador; estado: EstadoJogador } {
  for (let s = 1; s <= semanas; s++) {
    const r = treinarSemana(j, { ...e, energia: 0, jogosNaSemana: jogos }, ctx({ semana: s, semente: `s${s}`, ...x }))
    ;[j, e] = [r.jogador, r.estado]
  }
  return { jogador: j, estado: e }
}
const FOCO = { tipo: 'atributo', atributo: 'macro' } as const

describe('evolução', () => {
  it('18 anos, 12 abaixo do potencial, técnico 80, treino forte e titular: de 3 a 6 pontos no ano', () => {
    const { jogador } = ano(jovem(), estado({ foco: FOCO, intensidade: 'forte' }), { tecnico: 80 })
    expect(calcularOver(jogador) - 70).toBeGreaterThanOrEqual(3)
    expect(calcularOver(jogador) - 70).toBeLessThanOrEqual(6)
  })

  it('com 22 anos e 4 pontos até o potencial, um ano de treino aparece no over, mesmo no banco', () => {
    for (let i = 0; i < 10; i++) {
      const j = criarJogador({ idade: 22, atributos: atributosIguais(79), potencial: 83 })
      const ganho = (jogos: number, x: Partial<EstadoJogador> = {}) => calcularOver(ano(j, estado({ foco: FOCO, ...x }), { tecnico: 65, semente: `b${i}` }, jogos).jogador) - 79
      expect(ganho(2)).toBeGreaterThanOrEqual(2)
      expect(ganho(0)).toBeGreaterThanOrEqual(1)
    }
  })

  it('o treino forte rende pelo menos 30% a mais que o normal', () => {
    const soma = (intensidade: 'normal' | 'forte') => {
      const j = jovem({ idade: 22, potencial: 99 })
      const r = ano(j, estado({ foco: FOCO, intensidade }))
      return ATRIBUTOS.reduce((n, a) => n + r.jogador.atributos[a] - j.atributos[a] + (r.estado.progresso[a] ?? 0), 0)
    }
    expect(soma('forte') / soma('normal')).toBeGreaterThan(1.3)
  })

  it('técnico melhor, mais intensidade e mais jogos fazem crescer mais', () => {
    const soma = (e: Partial<EstadoJogador>, tecnico: number, jogos: number) => {
      const { jogador, estado: fim } = ano(jovem({ potencial: 99 }), estado({ foco: FOCO, ...e }), { tecnico }, jogos)
      return ATRIBUTOS.reduce((n, a) => n + jogador.atributos[a] + (fim.progresso[a] ?? 0), 0)
    }
    const base = soma({}, 50, 2)
    expect(soma({}, 90, 2)).toBeGreaterThan(base)
    expect(soma({ intensidade: 'forte' }, 50, 2)).toBeGreaterThan(base)
    expect(soma({ intensidade: 'leve' }, 50, 2)).toBeLessThan(base)
    expect(soma({ foco: { tipo: 'descanso' } }, 50, 2)).toBeLessThan(soma({ intensidade: 'leve' }, 50, 2))
    expect(soma({}, 50, 0)).toBeLessThan(base)
  })

  it('ninguém passa do potencial', () => {
    let j = jovem({ potencial: 74 })
    let e = estado({ foco: FOCO, intensidade: 'forte' })
    for (let i = 0; i < 6; i++) {
      ({ jogador: j, estado: e } = ano(j, e, { tecnico: 99, semente: `a${i}` }))
      expect(calcularOver(j)).toBeLessThanOrEqual(74)
    }
    expect(calcularOver(j)).toBeGreaterThanOrEqual(73)
  })

  it('aos 30 cai aos poucos, e nunca mais de 12 abaixo do potencial', () => {
    let j = criarJogador({ idade: 30, atributos: atributosIguais(85), potencial: 85 })
    let e = estado({ foco: { tipo: 'descanso' } })
    ;({ jogador: j, estado: e } = ano(j, e))
    expect(calcularOver(j)).toBeGreaterThanOrEqual(83)
    expect(calcularOver(j)).toBeLessThan(85)
    for (let i = 0; i < 8; i++) ({ jogador: j, estado: e } = ano({ ...j, idade: 35 }, e))
    expect(calcularOver(j)).toBe(73)
  })

  it('o atributo em foco sobe cerca do triplo, e na queda não cai', () => {
    const ganho = (j: Jogador, x: Partial<EstadoJogador>, a: 'macro' | 'rota') => {
      const r = ano(j, estado(x))
      return r.jogador.atributos[a] + (r.estado.progresso[a] ?? 0) - j.atributos[a]
    }
    const livre = { foco: { tipo: 'campeao', campeaoId: 'c3' } } as const
    const j = jovem({ potencial: 99 })
    expect(ganho(j, { foco: FOCO }, 'macro') / ganho(j, livre, 'macro')).toBeCloseTo(3, 0)
    expect(ganho(j, { foco: FOCO }, 'rota') / ganho(j, livre, 'rota')).toBeCloseTo(0.85, 1)
    const velho = criarJogador({ idade: 31, atributos: atributosIguais(85), potencial: 85 })
    expect(ganho(velho, { foco: FOCO }, 'macro')).toBe(0)
    expect(ganho(velho, { foco: FOCO }, 'rota')).toBeLessThan(-1)
  })

  it('atributos são sempre inteiros de 1 a 99, depois de 10 anos', () => {
    for (const base of [4, 50, 95]) {
      let j = jovem({ atributos: atributosIguais(base), potencial: 99 })
      let e = estado()
      for (let i = 0; i < 10; i++) {
        ({ jogador: j, estado: e } = ano({ ...j, idade: 18 + i * 2 }, e, { semente: `d${i}` }))
        for (const a of ATRIBUTOS) {
          expect(Number.isInteger(j.atributos[a])).toBe(true)
          expect(j.atributos[a]).toBeGreaterThanOrEqual(1)
          expect(j.atributos[a]).toBeLessThanOrEqual(99)
          expect(Math.abs(e.progresso[a] ?? 0)).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('o ritmo mostrado acompanha a idade e a distância até o potencial', () => {
    const r = (idade: number, over: number, potencial: number) => ritmoDeEvolucao(criarJogador({ idade, atributos: atributosIguais(over), potencial }), estado({ foco: FOCO }), 60)
    expect([r(18, 70, 85), r(22, 78, 86), r(25, 80, 86), r(31, 85, 85), r(31, 73, 85)]).toEqual(['rapido', 'normal', 'lento', 'queda', 'estavel'])
    // Quem chegou ao potencial aparece como quem está perto dele: o valor exato é segredo.
    expect([r(19, 85, 85), r(22, 85, 85), r(25, 85, 85)]).toEqual(['lento', 'lento', 'lento'])
    expect([r(19, 85, 86), r(22, 85, 86), r(25, 85, 86)]).toEqual(['lento', 'lento', 'lento'])
  })
})

describe('maestria', () => {
  const com = (campeaoId: string, maestria: number, x: Partial<EstadoJogador> = {}, semana = 1) => {
    const j = criarJogador({ maestrias: { [campeaoId]: maestria } })
    return treinarSemana(j, estado({ foco: { tipo: 'campeao', campeaoId }, ...x }), ctx({ semana })).jogador.maestrias[campeaoId]
  }

  it('foco em campeão sobe mais rápido nos fáceis, e metade acima de 90', () => {
    expect([com('c1', 50), com('c2', 50), com('c3', 50)]).toEqual([54, 53, 52])
    expect(com('c1', 50, { intensidade: 'forte' })).toBe(55.4)
    expect(com('c1', 92)).toBe(94)
    expect(com('c1', 99)).toBe(100)
  })

  it('maestria sem uso só cai depois de 8 semanas, e para em 40', () => {
    const descanso = { foco: { tipo: 'descanso' } } as const
    expect(com('c1', 80, { ...descanso, usos: { c1: 10 } }, 18)).toBe(80)
    expect(com('c1', 80, { ...descanso, usos: { c1: 10 } }, 19)).toBe(79)
    expect(com('c1', 40.2, descanso, 50)).toBe(40)
    expect(com('c1', 12, descanso, 50)).toBe(12)
    // Treinar também é usar.
    expect(com('c1', 80, { usos: {} }, 50)).toBe(84)
  })
})

describe('o técnico decide', () => {
  const decide = (j: Jogador, e: Partial<EstadoJogador>, tecnico = 99) => focoDoTecnico(j, estado(e), tecnico, 'x')

  it('cansado descansa; jovem treina o atributo que mais rende; veterano, o campeão mais perto de 90', () => {
    expect(decide(jovem(), { energia: -0.04 }).foco).toEqual({ tipo: 'descanso' })
    const j = jovem({ atributos: { ...atributosIguais(80), farm: 50 } })
    expect(decide(j, {}).foco).toEqual({ tipo: 'atributo', atributo: 'farm' })
    expect(decide(criarJogador({ idade: 27, maestrias: { c1: 95, c2: 80, c3: 60 } }), {}).foco).toEqual({ tipo: 'campeao', campeaoId: 'c2' })
    expect(decide(criarJogador({ idade: 27, maestrias: { c1: 95 } }), {}).foco.tipo).toBe('atributo')
  })

  it('treino forte só até os 20 anos e descansado', () => {
    expect(decide(jovem(), {}).intensidade).toBe('forte')
    expect(decide(jovem(), { energia: -0.03 }).intensidade).toBe('normal')
    expect(decide(jovem({ idade: 21 }), {}).intensidade).toBe('normal')
  })

  it('técnico fraco erra mais', () => {
    const j = jovem({ atributos: { ...atributosIguais(80), farm: 50 } })
    const erros = (q: number) => Array.from({ length: 400 }, (_, i) => focoDoTecnico(j, estado(), q, `e${i}`).foco).filter((f) => f.tipo !== 'atributo' || f.atributo !== 'farm').length
    expect(erros(99)).toBe(0)
    expect(erros(1) / 400).toBeGreaterThan(0.22)
    expect(erros(1) / 400).toBeLessThan(0.38)
  })
})

it('treino forte com duas séries por semana esgota em cerca de 8 semanas; o normal, não', () => {
  const semanas = (intensidade: 'normal' | 'forte') => {
    let e = estado({ foco: FOCO, intensidade })
    for (let s = 1; s <= 30; s++) {
      e = { ...e, energia: e.energia - ESTADO.energiaPorJogo * 5 }
      if (e.energia < -0.035) return s
      e = treinarSemana(jovem(), e, ctx({ semana: s })).estado
    }
    return null
  }
  expect(semanas('forte')).toBeGreaterThanOrEqual(7)
  expect(semanas('forte')).toBeLessThanOrEqual(10)
  expect(semanas('normal')).toBeNull()
})

describe('na carreira', () => {
  const mundo = lerPack(packComTorneio()).mundo!
  const nova = () => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 't1', semente: 'evolucao' })
  const MODOS = { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false } as const
  const passar = (c: Carreira, dias: number, cada: (c: Carreira) => Carreira = (x) => x) => {
    for (const fim = c.dia + dias; c.dia < fim;) {
      if (minhaSerieDeHoje(c)) c = registrarMinhaSerie(c, jogarAte(criarMinhaSerie(c, MODOS), (d) => d.fase === 'fim'))
      c = cada(avancarDia(c, (x) => placar((x.melhorDe + 1) / 2, 0)).carreira)
    }
    return c
  }

  it('o time evolui, e o relatório diz só o que mudou no meu time na última semana', () => {
    let c = nova()
    // Sem a direção trocando jogadores no meio.
    c = { ...c, mercado: { ...c.mercado, cuido: true } }
    let vistos = 0
    for (let s = 0; s < 14; s++) {
      const antes = c
      c = passar(c, 7)
      const esperado = c.mundo.jogadores.flatMap((j, i) => (j.timeId !== 't1' ? [] : ATRIBUTOS.flatMap((atributo) => {
        const [de, para] = [antes.mundo.jogadores[i]!.atributos[atributo], j.atributos[atributo]]
        return de === para ? [] : [{ jogadorId: j.id, atributo, de, para }]
      })))
      expect(c.vestiario.relatorio).toEqual(esperado)
      vistos += esperado.length
    }
    expect(vistos).toBeGreaterThan(5)
    const media = (x: Carreira) => x.mundo.jogadores.reduce((n, j) => n + calcularOver(j), 0) / x.mundo.jogadores.length
    expect(media(c)).toBeGreaterThan(media(nova()))
  })

  it('vale o foco que escolhi, e ele continua até eu trocar', () => {
    const c = definirFoco(nova(), 't1-meio', { tipo: 'campeao', campeaoId: 'c3' }, 'forte')
    const antes = c.mundo.jogadores.find((j) => j.id === 't1-meio')!.maestrias['c3']!
    const depois = passar(c, 14)
    expect(depois.mundo.jogadores.find((j) => j.id === 't1-meio')!.maestrias['c3']!).toBeGreaterThan(Math.min(99, antes + 5))
    expect(depois.vestiario.jogadores['t1-meio']).toMatchObject({ foco: { tipo: 'campeao', campeaoId: 'c3' }, intensidade: 'forte' })
  })

  it('não dá para treinar jogador de outro time nem um campeão que não existe', () => {
    expect(() => definirFoco(nova(), 't2-meio', { tipo: 'descanso' }, 'leve')).toThrow()
    expect(() => definirFoco(nova(), 't1-meio', { tipo: 'campeao', campeaoId: 'sumiu' }, 'leve')).toThrow()
  })

  it('guardar e reabrir no domingo dá a mesma carreira que seguir direto', () => {
    expect(passar(nova(), 28, (c) => JSON.parse(JSON.stringify(c)))).toEqual(passar(nova(), 28))
  })

  it('o over do começo da temporada fica guardado até a virada do ano', () => {
    const c = nova()
    const j = c.mundo.jogadores[0]!
    expect(c.vestiario.overNoComeco![j.id]).toBe(calcularOver(j))
    const melhor = { ...j, atributos: atributosIguais(77) }
    const fim = passar(c, diasDoAno(mundo))
    const virada = virarAno({ ...fim, mundo: { ...fim.mundo, jogadores: fim.mundo.jogadores.map((x) => (x.id === j.id ? melhor : x)) } })
    expect(fim.vestiario.overNoComeco![j.id]).toBe(calcularOver(j))
    expect(virada.vestiario.overNoComeco![j.id]).toBe(77)
  })

  it('todos fazem aniversário uma vez por ano', () => {
    const fim = passar(nova(), diasDoAno(mundo))
    // Durante o ano, os outros times podem ter subido gente da base.
    const antes = new Map(fim.mundo.jogadores.map((j) => [j.id, j.idade]))
    expect(mundo.jogadores.map((j) => antes.get(j.id))).toEqual(mundo.jogadores.map((j) => j.idade))
    const depois = new Map(virarAno(fim).mundo.jogadores.map((j) => [j.id, j.idade]))
    expect(mundo.jogadores.map((j) => depois.get(j.id))).toEqual(mundo.jogadores.map((j) => j.idade + 1))
  })

  it('os pesos do over somam 100, então um ponto em cada atributo é um ponto de over', () => {
    for (const p of Object.values(PESOS_OVER)) expect(Object.values(p).reduce((a, b) => a + b, 0)).toBe(100)
  })
})
