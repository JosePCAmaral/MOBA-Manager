import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import type { Patch } from '../../src/motor/draft'
import type { ConfigSerie } from '../../src/motor/serie'
import { avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, type Carreira } from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { semEstatisticas } from '../../src/mundo/estatisticas'
import { seguirPatch, sortearPatch, usosRecentes } from '../../src/mundo/patches'
import { diasDoAno, semanaAbsoluta } from '../../src/mundo/temporada'
import { lerPack } from '../../src/pack/lerPack'
import type { Mundo } from '../../src/tipos'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const nova = (m: Mundo = mundo) => criarCarreira(m, { id: 'c', manager: 'Zé', timeId: 't16', semente: 'patches' })
const usosDe = (m: Mundo) => Object.fromEntries(m.campeoes.map((c, i) => [c.id, i]))
const somar = (a: Patch, b: Patch): Patch => {
  const r = { ...a }
  for (const [id, x] of Object.entries(b)) r[id] = (r[id] ?? 0) + x
  return r
}
/** Passa só as semanas, sem jogos. Devolve a carreira no começo de cada uma. */
function semanas(c: Carreira, quantas: number): Carreira[] {
  const ano = diasDoAno(c.mundo)
  return Array.from({ length: quantas }, () => {
    const dia = c.dia + 7
    c = seguirPatch({ ...c, dia })
    // O ano vira no fim da última semana.
    if (dia === ano) c = { ...c, dia: 0, temporada: { ...c.temporada, numero: c.temporada.numero + 1 } }
    return c
  })
}

describe('sortear um patch', () => {
  it('de 8 a 14 campeões, de 1% a 3%, sem passar de 5% no total, em 100 patches seguidos', () => {
    let atual: Patch = {}
    const quantidades = new Set<number>()
    const tamanhos = new Set<number>()
    for (let i = 0; i < 100; i++) {
      const mudancas = sortearPatch(mundo, atual, usosDe(mundo), `p${i}`)
      const valores = Object.values(mudancas)
      quantidades.add(valores.length)
      for (const v of valores) {
        expect([0.01, 0.02, 0.03]).toContain(Math.abs(v))
        tamanhos.add(v)
      }
      atual = somar(atual, mudancas)
      for (const v of Object.values(atual)) expect(Math.abs(v)).toBeLessThan(0.0501)
    }
    expect([Math.min(...quantidades), Math.max(...quantidades)]).toEqual([8, 14])
    expect(tamanhos.size).toBe(6)
  })

  it('os mais usados enfraquecem mais do que os menos usados', () => {
    const quedas = { mais: 0, meio: 0, menos: 0 }
    const vezes = { mais: 0, meio: 0, menos: 0 }
    for (let i = 0; i < 400; i++) {
      for (const [id, v] of Object.entries(sortearPatch(mundo, {}, usosDe(mundo), `u${i}`))) {
        const lugar = usosDe(mundo)[id]!
        const grupo = lugar >= 60 ? 'mais' : lugar < 20 ? 'menos' : 'meio'
        vezes[grupo]++
        if (v < 0) quedas[grupo]++
      }
    }
    expect(quedas.mais / vezes.mais).toBeCloseTo(0.75, 1)
    expect(quedas.meio / vezes.meio).toBeCloseTo(0.5, 1)
    expect(quedas.menos / vezes.menos).toBeCloseTo(0.25, 1)
  })

  it('antes de qualquer jogo, sobem e descem por igual', () => {
    const valores = Array.from({ length: 300 }, (_, i) => Object.values(sortearPatch(mundo, {}, {}, `z${i}`))).flat()
    expect(valores.filter((v) => v < 0).length / valores.length).toBeCloseTo(0.5, 1)
  })

  it('quem está no limite só muda para dentro', () => {
    const limite = (v: number) => Object.fromEntries(mundo.campeoes.map((c) => [c.id, v]))
    for (let i = 0; i < 20; i++) {
      for (const v of Object.values(sortearPatch(mundo, limite(0.05), {}, `l${i}`))) expect(v).toBeLessThan(0)
      for (const v of Object.values(sortearPatch(mundo, limite(-0.05), {}, `l${i}`))) expect(v).toBeGreaterThan(0)
      for (const v of Object.values(sortearPatch(mundo, limite(0.04), {}, `l${i}`))) expect(v).toBeLessThanOrEqual(0.01)
    }
  })

  it('pack com menos de 8 campeões não trava', () => {
    const poucos = { ...mundo, campeoes: mundo.campeoes.slice(0, 5) }
    expect(Object.keys(sortearPatch(poucos, {}, {}, 'x'))).toHaveLength(5)
    expect(sortearPatch({ ...mundo, campeoes: [] }, {}, {}, 'x')).toEqual({})
  })

  it('os usos somam escolhas e bans de todas as competições do ano', () => {
    const { temporada } = nova()
    const com = (escolhas: number, bans: number) => ({ ...semEstatisticas(), campeoes: { c1: { escolhas, vitorias: 0, bans } } })
    const t = { ...temporada, competicoes: {
      ...temporada.competicoes,
      'l1-1': { ...temporada.competicoes['l1-1']!, estatisticas: com(3, 2) }, copa: { ...temporada.competicoes.copa!, estatisticas: com(1, 4) },
    } }
    expect(usosRecentes(t)).toEqual({ c1: 10 })
  })
})

describe('os patches no calendário', () => {
  it('é anunciado exatamente uma semana antes de valer, e vale o que foi anunciado', () => {
    for (const patchSemanas of [1, 2, 4, 5]) {
      let antes = nova({ ...mundo, patchSemanas })
      let trocas = 0
      for (const c of semanas(antes, 60)) {
        const { patch } = c.vestiario
        const anterior = antes.vestiario.patch
        const semana = semanaAbsoluta(c)
        if (patch.numero !== anterior.numero) {
          trocas++
          expect(patch.numero).toBe(anterior.numero + 1)
          expect(anterior.proximo!.semana).toBe(semana)
          expect(patch.semana).toBe(semana)
          if (anterior.semana) expect(semana - anterior.semana).toBeGreaterThanOrEqual(patchSemanas)
          const esperado = somar(anterior.efeitos, anterior.proximo!.mudancas)
          for (const { id } of mundo.campeoes) expect(patch.efeitos[id] ?? 0).toBeCloseTo(esperado[id] ?? 0, 10)
        } else expect(patch.efeitos).toEqual(anterior.efeitos)
        if (patch.proximo) expect(patch.proximo.semana).toBe(semana + 1)
        expect(JSON.parse(JSON.stringify(patch))).toEqual(patch)
        antes = c
      }
      expect(trocas).toBeGreaterThan(5)
    }
  })

  it('o primeiro entra depois de um intervalo inteiro', () => {
    const c = semanas(nova({ ...mundo, patchSemanas: 4 }), 5)
    expect(c.map((x) => x.vestiario.patch.numero)).toEqual([0, 0, 0, 1, 1])
    expect(semanaAbsoluta(c[3]!)).toBe(5)
  })

  it('nunca muda entre o primeiro e o último dia de um torneio', () => {
    const base = lerPack(carregarPack('packs/base')).mundo!
    for (const [m, timeId] of [[mundo, 't16'], [base, base.times[0]!.id]] as const) {
      const ano = diasDoAno(m) / 7
      const torneios = m.competicoes.filter((x) => x.ligaId === undefined)
        .map((x) => [Math.min(...x.fases.map((f) => f.semana)), Math.max(...x.fases.map((f) => f.semana + f.semanas - 1))] as const)
      for (const patchSemanas of [1, 3, 4]) {
        const c = criarCarreira({ ...m, patchSemanas }, { id: 'c', manager: 'Zé', timeId, semente: 's' })
        const entradas = new Set(semanas(c, ano * 2).map((x) => x.vestiario.patch.semana).filter((s) => s > 0))
        for (const s of entradas) {
          const noAno = ((s - 1) % ano) + 1
          expect(torneios.some(([de, ate]) => noAno >= de && noAno <= ate), `semana ${noAno}`).toBe(false)
        }
        // Adiado pelo torneio, entra logo na semana seguinte a ele.
        if (patchSemanas === 1) for (const [, ate] of torneios) {
          const depois = (ate % ano) + 1
          if (!torneios.some(([de, fim]) => depois >= de && depois <= fim)) expect([...entradas].some((s) => ((s - 1) % ano) + 1 === depois)).toBe(true)
        }
      }
    }
  })

  it('com torneios o ano inteiro, não há patch nem trava', () => {
    const [copa] = mundo.competicoes.filter((x) => x.id === 'copa')
    const cheio = { ...mundo, competicoes: [...mundo.competicoes, { ...copa!, id: 'longa', fases: [{ ...copa!.fases[0]!, semana: 1, semanas: 14 }] }] }
    const c = { ...nova(), mundo: cheio }
    expect(semanas(c, 20).every((x) => x.vestiario.patch.numero === 0 && !x.vestiario.patch.proximo)).toBe(true)
  })

  it('patch_semanas 0 desliga', () => {
    const c = nova({ ...mundo, patchSemanas: 0 })
    for (const x of semanas(c, 20)) expect(x.vestiario.patch).toEqual(c.vestiario.patch)
  })

  it('a carreira antiga, com o ano no meio, recebe só um patch por vez', () => {
    const c = semanas({ ...nova(), dia: 14, temporada: { ...nova().temporada, numero: 4 } }, 3)
    expect(c.map((x) => x.vestiario.patch.numero)).toEqual([0, 1, 1])
  })
})

describe('os patches na carreira', () => {
  const rapido = (vistos: ConfigSerie[]) => (x: ConfigSerie) => {
    vistos.push(x)
    return placar((x.melhorDe + 1) / 2, 0)
  }

  it('a minha série e a da IA usam o mesmo patch', () => {
    const patch = { ...nova().vestiario.patch, efeitos: { c1: 0.03, c2: -0.02 } }
    let c: Carreira = { ...nova(), vestiario: { ...nova().vestiario, patch } }
    while (!minhaSerieDeHoje(c)) c = avancarDia(c, rapido([])).carreira
    const d = criarMinhaSerie(c, { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false })
    expect(d.serie.config.patch).toEqual(patch.efeitos)
    const vistos: ConfigSerie[] = []
    const outro = { ...c, timeId: 't1' }
    avancarDia(minhaSerieDeHoje(outro) ? { ...c, timeId: 't2' } : outro, rapido(vistos))
    expect(vistos.length).toBeGreaterThan(0)
    for (const x of vistos) expect(x.patch).toEqual(patch.efeitos)
  })

  it('sai sozinho ao passar os domingos e atravessa a virada do ano', () => {
    const semJogos = { ...mundo, competicoes: [] }
    let c = nova(semJogos)
    while (c.dia < 28) c = avancarDia(c, rapido([])).carreira
    expect(c.vestiario.patch).toMatchObject({ numero: 1, semana: 5 })
    while (c.dia < diasDoAno(semJogos)) c = avancarDia(c, rapido([])).carreira
    const virada = virarAno(c)
    expect(virada.vestiario.patch).toEqual(c.vestiario.patch)
    expect(Object.keys(virada.vestiario.patch.efeitos).length).toBeGreaterThan(8)
  })
})
