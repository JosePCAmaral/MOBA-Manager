import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { lerPack } from '../../src/pack/lerPack'
import { FUNCOES_STAFF, POSICOES } from '../../src/tipos'

const arquivos = carregarPack('packs/base')
const { mundo, problemas } = lerPack(arquivos)
const times = mundo?.times ?? []
const jogadores = mundo?.jogadores ?? []
const ligas = mundo?.ligas ?? []
const timesDoTier = (tier: number) => times.filter((t) => ligas.find((l) => l.id === t.ligaId)!.tier === tier)
/** O melhor de cada posição, na ordem das posições. */
const titulares = (timeId: string) => POSICOES.map((p) => jogadores.filter((j) => j.timeId === timeId && j.posicao === p).reduce((a, b) => (calcularOver(b) > calcularOver(a) ? b : a)))
const reservas = (timeId: string) => jogadores.filter((j) => j.timeId === timeId && !titulares(timeId).includes(j))
const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const mediaLiga = (liga: string) => media(times.filter((t) => t.ligaId === liga).flatMap((t) => titulares(t.id)).map(calcularOver))

describe('mundo do pack base', () => {
  it('não tem erros nem avisos', () => expect(problemas).toEqual([]))

  it.each([['coreia', 10], ['china', 14], ['europa', 10], ['america_norte', 8], ['brasil', 8], ['pacifico', 8]])(
    'liga %s tem %i times',
    (liga, n) => expect(times.filter((t) => t.ligaId === liga)).toHaveLength(n),
  )

  it('todo time tier 1 tem 7 jogadores, e nenhum reserva alcança o titular', () => {
    expect(timesDoTier(1)).toHaveLength(58)
    for (const t of timesDoTier(1)) {
      expect(reservas(t.id), t.nome).toHaveLength(2)
      for (const r of reservas(t.id)) {
        const falta = calcularOver(titulares(t.id).find((x) => x.posicao === r.posicao)!) - calcularOver(r)
        expect(falta, r.nick).toBeGreaterThanOrEqual(3)
        expect(falta, r.nick).toBeLessThanOrEqual(9)
      }
    }
  })

  it('cerca de dois terços dos reservas são promessas de até 20 anos', () => {
    const todos = timesDoTier(1).flatMap((t) => reservas(t.id))
    const jovens = todos.filter((r) => r.idade <= 20)
    expect(jovens.length / todos.length).toBeGreaterThan(0.6)
    expect(jovens.length / todos.length).toBeLessThan(0.72)
    for (const r of jovens) expect(r.potencial, r.nick).toBeGreaterThanOrEqual(calcularOver(titulares(r.timeId).find((x) => x.posicao === r.posicao)!) - 2)
  })

  it('cada região tem 4 times tier 2 completos, de 8 a 15 abaixo da liga principal', () => {
    expect(timesDoTier(2)).toHaveLength(24)
    for (const r of mundo!.regioes) {
      const liga = (tier: number) => ligas.find((l) => l.regiaoId === r.id && l.tier === tier)!.id
      const dela = times.filter((t) => t.ligaId === liga(2))
      expect(dela).toHaveLength(4)
      for (const t of dela) {
        expect(jogadores.filter((j) => j.timeId === t.id).map((j) => j.posicao)).toEqual([...POSICOES])
        for (const j of titulares(t.id)) {
          expect(mediaLiga(liga(1)) - calcularOver(j), j.nick).toBeGreaterThanOrEqual(8)
          expect(mediaLiga(liga(1)) - calcularOver(j), j.nick).toBeLessThanOrEqual(15)
        }
      }
    }
  })

  it('há 12 profissionais livres por função, de 45 a 92, e cada torneio tem sede', () => {
    for (const f of FUNCOES_STAFF) {
      const livres = mundo!.staff.filter((s) => s.timeId === '' && s.funcao === f).map((s) => s.qualidade)
      expect(livres).toHaveLength(12)
      expect([Math.min(...livres), Math.max(...livres)]).toEqual([45, 92])
    }
    const sedes = Object.fromEntries(mundo!.competicoes.filter((c) => !c.ligaId).map((c) => [c.id, c.sedes!]))
    expect(Object.values(sedes).map((s) => s[0])).toEqual(['brasil', 'coreia', 'america_norte'])
    // Em nenhum ano do rodízio dois torneios ficam na mesma região.
    for (let ano = 0; ano < 6; ano++) expect(new Set(Object.values(sedes).map((s) => s[ano % s.length])).size).toBe(3)
    expect(mundo!.patchSemanas).toBe(4)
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

  it('todo titular tier 1 tem de 2 a 4 maestrias na planilha, com ao menos uma de 90 ou mais', () => {
    const linhas = (arquivos['maestrias.csv'] ?? '').trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
    for (const j of timesDoTier(1).flatMap((t) => titulares(t.id))) {
      const dele = linhas.filter((l) => l[0] === j.id).map((l) => Number(l[2]))
      expect(dele.length, j.nick).toBeGreaterThanOrEqual(2)
      expect(dele.length, j.nick).toBeLessThanOrEqual(4)
      expect(Math.max(...dele), j.nick).toBeGreaterThanOrEqual(90)
    }
  })

  it('nomes de times, siglas, nicks e staff não se repetem', () => {
    const repetidos = (v: string[]) => v.filter((x, i) => v.indexOf(x) !== i)
    expect(repetidos(times.map((t) => t.nome))).toEqual([])
    expect(repetidos(times.map((t) => t.sigla))).toEqual([])
    expect(repetidos([...jogadores.map((j) => j.nick), ...mundo!.staff.map((x) => x.nome)])).toEqual([])
  })

  it('o pack base tem 600 nicks, sem repetir nenhum jogador', () => {
    const limpo = (x: string) => x.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()
    expect(mundo!.nicks).toHaveLength(600)
    const usados = [...mundo!.nicks, ...jogadores.map((j) => j.nick), ...mundo!.staff.map((x) => x.nome)].map(limpo).filter((x) => x !== '')
    expect(usados.filter((x, i) => usados.indexOf(x) !== i)).toEqual([])
    for (const n of mundo!.nicks) expect(n.length, n).toBeLessThanOrEqual(16)
  })
})
