import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'

const arquivos = carregarPack('packs/base')
const { mundo, problemas } = lerPack(arquivos)
const times = mundo?.times ?? []
const jogadores = mundo?.jogadores ?? []
const mediaLiga = (liga: string) => {
  const ids = times.filter((t) => t.ligaId === liga).map((t) => t.id)
  const overs = jogadores.filter((j) => ids.includes(j.timeId)).map(calcularOver)
  return overs.reduce((s, o) => s + o, 0) / overs.length
}

describe('mundo do pack base', () => {
  it('não tem erros nem avisos', () => expect(problemas).toEqual([]))

  it.each([['coreia', 10], ['china', 14], ['europa', 10], ['america_norte', 8], ['brasil', 8], ['pacifico', 8]])(
    'liga %s tem %i times',
    (liga, n) => expect(times.filter((t) => t.ligaId === liga)).toHaveLength(n),
  )

  it('290 titulares, um por posição em cada time', () => {
    expect(jogadores).toHaveLength(290)
    for (const t of times) {
      expect(jogadores.filter((j) => j.timeId === t.id).map((j) => j.posicao)).toEqual([...POSICOES])
    }
  })

  it('over de 60 a 95, potencial não menor que o over, idade de 17 a 34', () => {
    for (const j of jogadores) {
      const over = calcularOver(j)
      expect(over).toBeGreaterThanOrEqual(60)
      expect(over).toBeLessThanOrEqual(95)
      expect(j.potencial).toBeGreaterThanOrEqual(over)
      expect(j.idade).toBeGreaterThanOrEqual(17)
      expect(j.idade).toBeLessThanOrEqual(34)
    }
  })

  it('Coreia e China têm as maiores médias de over', () => {
    const outras = Math.max(...['europa', 'america_norte', 'brasil', 'pacifico'].map(mediaLiga))
    expect(mediaLiga('coreia')).toBeGreaterThan(outras)
    expect(mediaLiga('china')).toBeGreaterThan(outras)
  })

  it('todo titular tem de 2 a 4 maestrias na planilha, com ao menos uma de 90 ou mais', () => {
    const linhas = (arquivos['maestrias.csv'] ?? '').trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
    for (const j of jogadores) {
      const dele = linhas.filter((l) => l[0] === j.id).map((l) => Number(l[2]))
      expect(dele.length, j.nick).toBeGreaterThanOrEqual(2)
      expect(dele.length, j.nick).toBeLessThanOrEqual(4)
      expect(Math.max(...dele), j.nick).toBeGreaterThanOrEqual(90)
    }
  })

  it('nomes de times, siglas e nicks não se repetem', () => {
    const repetidos = (v: string[]) => v.filter((x, i) => v.indexOf(x) !== i)
    expect(repetidos(times.map((t) => t.nome))).toEqual([])
    expect(repetidos(times.map((t) => t.sigla))).toEqual([])
    expect(repetidos(jogadores.map((j) => j.nick))).toEqual([])
  })
})
