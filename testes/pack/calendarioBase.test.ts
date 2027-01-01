import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { regrasDaFase } from '../../src/motor/regras'
import { lerPack } from '../../src/pack/lerPack'

const arquivos = carregarPack('packs/base')
const { mundo } = lerPack(arquivos)
const comp = (id: string, m = mundo!) => m.competicoes.find((c) => c.id === id)!
const fase = (c: string, f: string, m = mundo!) => comp(c, m).fases.find((x) => x.id === f)!

describe('calendário do pack base', () => {
  it('o ano tem 48 semanas, seis ligas de três etapas e três torneios', () => {
    expect(mundo!.calendario.at(-1)!.fim).toBe(48)
    for (const l of mundo!.ligas.filter((x) => x.tier === 1)) expect(mundo!.competicoes.filter((c) => c.ligaId === l.id).map((c) => c.etapa)).toEqual([1, 2, 3])
    expect(mundo!.competicoes.filter((c) => c.ligaId === undefined).map((c) => c.id)).toEqual(['copa_abertura', 'copa_meio', 'mundial'])
  })

  it('os torneios têm 8, 11 e 19 times', () => {
    expect(comp('copa_abertura').fases.map((f) => f.times)).toEqual([8, 4])
    // 7 vão direto à chave e 4 disputam a última vaga.
    expect(comp('copa_meio').fases.map((f) => f.times)).toEqual([4, 8])
    // 15 vão direto à suíça e 4 disputam a última vaga.
    expect(comp('mundial').fases.map((f) => f.times)).toEqual([4, 16, 8])
    expect(fase('mundial', 'suica').vagas).toHaveLength(19)
  })

  it('no Mundial, 3 vagas por liga e 2 para o Brasil, fora as ganhas na Copa do Meio do Ano', () => {
    const vagas = fase('mundial', 'suica').vagas
    const daLiga = (id: string) => vagas.filter((v) => v.ligaId === id).length
    expect(mundo!.ligas.filter((l) => daLiga(l.id) > 0).map((l) => [l.id, daLiga(l.id)])).toEqual([
      ['coreia', 3], ['china', 3], ['europa', 3], ['america_norte', 3], ['brasil', 2], ['pacifico', 3],
    ])
    expect(vagas.filter((v) => v.ligaDe)).toHaveLength(2)
  })

  it('fase suíça em MD1 e MD3, e mata-mata em MD5', () => {
    const md = (f: string, decisiva: boolean) => regrasDaFase(mundo!, comp('mundial'), fase('mundial', f), decisiva).melhorDe
    expect([md('entrada', false), md('suica', false), md('suica', true), md('mata', false)]).toEqual([5, 1, 3, 5])
  })

  it('trocar melhor_de em regras.csv muda só a fase regular daquela liga', () => {
    const m = lerPack({ ...arquivos, 'regras.csv': `${arquivos['regras.csv']!.trimEnd()}\nbrasil,melhor_de,1\n` }).mundo!
    const md = (c: string, f: string) => regrasDaFase(m, comp(c, m), fase(c, f, m), false).melhorDe
    expect([md('brasil-2', 'regular'), md('brasil-2', 'playoffs'), md('europa-2', 'regular')]).toEqual([1, 5, 3])
  })

  it('cada região do pack base tem academy e trainee nas 3 etapas', () => {
    const daBase = mundo!.competicoesDaBase
    expect(daBase).toHaveLength(36)
    for (const l of mundo!.ligas.filter((x) => x.tier === 1)) {
      const times = mundo!.times.filter((t) => t.ligaId === l.id).length
      for (const categoria of ['academy', 'trainee'] as const) {
        const dela = daBase.filter((c) => c.ligaId === l.id && c.categoria === categoria)
        expect(dela.map((c) => c.etapa), l.id).toEqual([1, 2, 3])
        for (const c of dela) {
          const principal = comp(`${l.id}-${c.etapa}`)
          expect(c.fases.map((f) => [f.tipo, f.times, f.melhorDe, f.dias])).toEqual([['todosContraTodos', times, 1, [0, 1]], ['eliminacao', 4, 1, [0, 1]]])
          expect(c.fases[0]!.grupos).toBe(categoria === 'academy' ? 1 : 2)
          const fim = (x: typeof principal) => Math.max(...x.fases.map((f) => f.semana + f.semanas - 1))
          expect(c.fases[0]!.semana).toBe(principal.fases[0]!.semana)
          expect(fim(c)).toBeLessThanOrEqual(fim(principal))
        }
      }
    }
  })
})
