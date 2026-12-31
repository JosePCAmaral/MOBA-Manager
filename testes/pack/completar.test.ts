import { describe, expect, it } from 'vitest'
import { calcularOver } from '../../src/motor/jogador'
import { lerPack } from '../../src/pack/lerPack'
import { colunasAtributos, packValido } from './packTeste'

const ler = () => lerPack(packValido()).mundo!

function comAtributos(valores: string) {
  const p = packValido()
  const linhas = p['jogadores.csv']!.trimEnd().split('\n')
  p['jogadores.csv'] = linhas
    .map((l, i) => (i === 0 ? `${l},${colunasAtributos.join(',')}` : `${l},${i === 1 ? valores : ',,,,,,,'}`))
    .join('\n')
  return lerPack(p)
}

describe('completar', () => {
  it('sem atributos, gera com o over exato e sempre igual', () => {
    const { jogadores } = ler()
    for (const j of jogadores) expect(calcularOver(j)).toBe(80)
    expect(ler().jogadores).toEqual(jogadores)
    expect(jogadores[0]!.atributos).not.toEqual(jogadores[1]!.atributos)
  })

  it('usa os 8 atributos quando informados', () => {
    const { mundo } = comAtributos('80,80,80,80,80,80,80,80')
    expect(Object.values(mundo!.jogadores[0]!.atributos)).toEqual(Array(8).fill(80))
  })

  it('erro: atributos preenchidos pela metade', () => {
    const { mundo, problemas } = comAtributos('80,80,,,,,,')
    expect(mundo).toBeUndefined()
    expect(problemas).toContainEqual(expect.objectContaining({ arquivo: 'jogadores.csv', linha: 2, nivel: 'erro' }))
  })

  it('mantém a maestria informada e gera o restante', () => {
    const { jogadores, campeoes } = ler()
    expect(jogadores[0]!.maestrias['c1']).toBe(97)
    for (const j of jogadores) {
      const pool = Object.values(j.maestrias).filter((m) => m >= 40)
      expect(pool.length).toBeGreaterThanOrEqual(5)
      expect(pool.length).toBeLessThanOrEqual(12)
      const daPosicao = campeoes.filter((c) => c.posicao === j.posicao)
      for (const c of daPosicao) expect(j.maestrias[c.id]).toBeDefined()
    }
  })

  it('potencial abaixo do over sobe até o over, com aviso', () => {
    const p = packValido()
    p['jogadores.csv'] = p['jogadores.csv']!.replace('t1,topo,21,80,88', 't1,topo,21,80,70')
    const { mundo, problemas } = lerPack(p)
    expect(mundo!.jogadores[0]!.potencial).toBe(80)
    expect(problemas).toEqual([expect.objectContaining({ nivel: 'aviso', linha: 2, coluna: 'potencial' })])
  })
})
