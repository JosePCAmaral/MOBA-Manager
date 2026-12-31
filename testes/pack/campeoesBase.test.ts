import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { lerPack } from '../../src/pack/lerPack'
import { FUNCOES, POSICOES, TRACOS } from '../../src/tipos'
import { packValido } from './packTeste'

// Usa ligas, times e jogadores de teste, para conferir só os campeões e as sinergias do pack base.
const base = carregarPack('packs/base')
const { mundo, problemas } = lerPack({
  ...packValido(),
  'maestrias.csv': 'jogador,campeao,valor\n',
  'campeoes.csv': base['campeoes.csv'] ?? '',
  'sinergias.csv': base['sinergias.csv'] ?? '',
  'pack.json': base['pack.json'] ?? '',
})
const campeoes = mundo?.campeoes ?? []
const soma = (v: number[]) => v.reduce((s, x) => s + x, 0)

describe('campeões do pack base', () => {
  it('não tem erros nem avisos', () => expect(problemas).toEqual([]))

  it.each(POSICOES)('16 campeões com dano físico e mágico: %s', (p) => {
    const daPosicao = campeoes.filter((c) => c.posicao === p)
    expect(daPosicao).toHaveLength(16)
    expect(daPosicao.some((c) => c.dano === 'fisico')).toBe(true)
    expect(daPosicao.some((c) => c.dano === 'magico')).toBe(true)
  })

  it('de 22 a 28 com segunda posição, diferente da principal', () => {
    const flex = campeoes.filter((c) => c.posicao2)
    expect(flex.length).toBeGreaterThanOrEqual(22)
    expect(flex.length).toBeLessThanOrEqual(28)
    expect(flex.filter((c) => c.posicao === c.posicao2)).toEqual([])
  })

  it.each(TRACOS)('traço aparece de 5 a 12 vezes: %s', (t) => {
    const n = campeoes.filter((c) => c.traco === t).length
    expect(n).toBeGreaterThanOrEqual(5)
    expect(n).toBeLessThanOrEqual(12)
  })

  it('soma da força nas três fases fica entre 15 e 20', () => {
    expect(campeoes.filter((c) => { const s = soma(Object.values(c.forca)); return s < 15 || s > 20 }).map((c) => c.nome)).toEqual([])
    expect(campeoes).toHaveLength(80)
  })

  it('soma das funções fica entre 26 e 36', () => {
    expect(
      campeoes.filter((c) => { const s = soma(FUNCOES.map((f) => c.funcoes[f])); return s < 26 || s > 36 })
        .map((c) => `${c.nome} ${soma(FUNCOES.map((f) => c.funcoes[f]))}`),
    ).toEqual([])
  })

  it('nomes únicos e ids de c001 a c080', () => {
    expect(new Set(campeoes.map((c) => c.nome)).size).toBe(80)
    expect(campeoes.map((c) => c.id)).toEqual(Array.from({ length: 80 }, (_, i) => `c${String(i + 1).padStart(3, '0')}`))
  })

  it('de 20 a 30 sinergias, sem duplas repetidas', () => {
    const duplas = mundo?.sinergias.map((s) => [s.campeaoA, s.campeaoB].sort().join('+')) ?? []
    expect(duplas.length).toBeGreaterThanOrEqual(20)
    expect(duplas.length).toBeLessThanOrEqual(30)
    expect(new Set(duplas).size).toBe(duplas.length)
    for (const d of duplas) expect(d.split('+')[0]).not.toBe(d.split('+')[1])
  })
})
