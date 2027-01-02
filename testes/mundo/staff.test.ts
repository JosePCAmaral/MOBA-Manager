import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { candidatos, contratar, faixaPotencial, podeContratar, proximaJanela, seguirJanela } from '../../src/mundo/staff'
import { lerPack } from '../../src/pack/lerPack'
import { FUNCOES_STAFF, type Jogador, type MembroStaff, type Mundo } from '../../src/tipos'
import { comLigaSemJogos, packComTorneio } from '../pack/packTeste'

const base = lerPack(carregarPack('packs/base')).mundo!
const livre = (id: string, qualidade: number, funcao: MembroStaff['funcao'] = 'tecnico', timeId = ''): MembroStaff => ({ id, nome: id, timeId, funcao, qualidade })
/** No pack de teste, t16 é o mais forte, t1 é o mais fraco, e a janela vai da semana 13 à 14. */
const teste = lerPack(packComTorneio()).mundo!
const noDia = (semana: number, staff: MembroStaff[], timeId = 't16', mundo: Mundo = teste): Carreira => {
  const c = criarCarreira({ ...mundo, staff }, { id: 'c', manager: 'Zé', timeId, semente: 'staff' })
  // Com folga nos salários, que têm os próprios testes.
  return { ...c, dia: (semana - 1) * 7, financas: { ...c.financas!, crescimento: 2 } }
}
const doTime = (c: Carreira, timeId: string) => c.mundo.staff.find((s) => s.timeId === timeId && s.funcao === 'tecnico')?.id

describe('faixa de potencial', () => {
  const largura = (j: Jogador, olheiro: number) => { const f = faixaPotencial(j, olheiro); return f.ate - f.de }

  it('olheiro 99: faixa de até 4 pontos; olheiro 1: de até 20', () => {
    for (const [olheiro, maximo] of [[99, 4], [1, 20]] as const) {
      const larguras = base.jogadores.map((j) => largura(j, olheiro))
      expect(Math.max(...larguras)).toBe(maximo)
    }
  })

  it('a faixa contém o potencial em todos os jogadores do pack, e não é centrada nele', () => {
    const lados = { abaixo: 0, acima: 0 }
    for (const olheiro of [1, 50, 99]) {
      for (const j of base.jogadores) {
        const { de, ate } = faixaPotencial(j, olheiro)
        expect(de).toBeLessThanOrEqual(j.potencial)
        expect(ate).toBeGreaterThanOrEqual(j.potencial)
        expect(de).toBeGreaterThanOrEqual(calcularOver(j))
        expect(ate).toBeLessThanOrEqual(99)
        if (j.potencial - de > ate - j.potencial) lados.abaixo++
        if (j.potencial - de < ate - j.potencial) lados.acima++
      }
    }
    expect(Math.min(lados.abaixo, lados.acima)).toBeGreaterThan(50)
  })

  it('é sempre a mesma, e um olheiro melhor só a estreita', () => {
    for (const j of base.jogadores) {
      let antes = faixaPotencial(j, 1)
      expect(faixaPotencial(j, 1)).toEqual(antes)
      for (let o = 2; o <= 99; o++) {
        const f = faixaPotencial(j, o)
        expect(f.de >= antes.de && f.ate <= antes.ate).toBe(true)
        antes = f
      }
    }
  })

  it('quem já passou do potencial aparece com o over de hoje', () => {
    const j = { ...base.jogadores[0]!, potencial: 1 }
    expect(faixaPotencial(j, 99).de).toBe(calcularOver(j))
  })
})

describe('contratar', () => {
  const staff = [livre('bom', 80), livre('outro', 70), livre('numeros', 75, 'analista'), livre('atual', 60, 'tecnico', 't16')]

  it('na janela, contrata, e quem sai fica livre', () => {
    const antes = noDia(13, staff)
    const c = contratar(antes, 'bom')
    expect(doTime(c, 't16')).toBe('bom')
    expect(candidatos(c, 'tecnico').map((x) => x.membro.id)).toEqual(['outro', 'atual'])
    expect(doTime(antes, 't16')).toBe('atual')
  })

  it('fora da janela e na segunda troca da mesma função, não contrata', () => {
    const fora = noDia(12, staff)
    expect(podeContratar(fora, 'tecnico')).toBe('foraDaJanela')
    expect(() => contratar(fora, 'bom')).toThrow()
    const c = contratar(noDia(14, staff), 'bom')
    expect(podeContratar(c, 'tecnico')).toBe('jaTrocou')
    expect(() => contratar(c, 'outro')).toThrow()
    expect(podeContratar(c, 'analista')).toBe('sim')
    expect(contratar(c, 'numeros').vestiario.trocasStaff).toEqual(['tecnico', 'analista'])
  })

  it('o melhor livre recusa o time mais fraco', () => {
    const livres = [livre('craque', 90), livre('limite', 55), livre('quase', 56)]
    const aceita = (timeId: string) => candidatos(noDia(13, livres, timeId), 'tecnico').map((x) => [x.membro.id, x.aceita])
    expect(aceita('t1')).toEqual([['craque', false], ['quase', false], ['limite', true]])
    expect(aceita('t16')).toEqual([['craque', true], ['quase', true], ['limite', true]])
    expect(() => contratar(noDia(13, livres, 't1'), 'craque')).toThrow()
  })

  it('não contrata quem está em outro time nem quem não existe', () => {
    const c = noDia(13, [...staff, livre('preso', 50, 'tecnico', 't3')])
    expect(() => contratar(c, 'preso')).toThrow()
    expect(() => contratar(c, 'ninguem')).toThrow()
  })

  it('time sem staff pode contratar', () => {
    expect(doTime(contratar(noDia(13, [livre('bom', 55)], 't1'), 'bom'), 't1')).toBe('bom')
  })

  it('sem ninguém livre, a lista vem vazia', () => {
    expect(candidatos(noDia(13, []), 'olheiro')).toEqual([])
  })
})

describe('a janela', () => {
  /** O fim do domingo da semana, como em `avancarDia`. */
  const fimDaSemana = (semana: number, staff: MembroStaff[], timeId = 't1', mundo = teste) => noDia(semana + 1, staff, timeId, mundo)

  it('a lista de trocas zera quando a janela abre, e não na segunda semana dela', () => {
    const trocou = (semana: number) => {
      const c = fimDaSemana(semana, [])
      return seguirJanela({ ...c, vestiario: { ...c.vestiario, trocasStaff: ['tecnico'] } }).vestiario.trocasStaff
    }
    expect(trocou(11)).toEqual(['tecnico'])
    expect(trocou(12)).toEqual([])
    expect(trocou(13)).toEqual(['tecnico'])
  })

  it('no último domingo, os times da IA trocam, do mais forte ao mais fraco, e o meu não', () => {
    const staff = [livre('a', 90), livre('b', 80), livre('velho', 70, 'tecnico', 't16'), livre('t15-ok', 74, 'tecnico', 't15'), livre('meu', 40, 'tecnico', 't14')]
    const c = seguirJanela(fimDaSemana(14, staff, 't14'))
    expect(doTime(c, 't16')).toBe('a')
    // 80 é só 6 acima de 74.
    expect(doTime(c, 't15')).toBe('t15-ok')
    expect(doTime(c, 't14')).toBe('meu')
    expect(doTime(c, 't13')).toBe('b')
    // Quem sobrou do mais forte serve para outro.
    expect(doTime(c, 't12')).toBe('velho')
  })

  it('antes do último domingo e fora da janela, ninguém troca', () => {
    for (const semana of [5, 12, 13]) {
      const c = fimDaSemana(semana, [livre('a', 90)])
      expect(seguirJanela(c).mundo.staff).toBe(c.mundo.staff)
    }
  })

  it('times de tier 2 não contratam', () => {
    const c = fimDaSemana(14, Array.from({ length: 20 }, (_, i) => livre(`l${i}`, 58)), 't1', lerPack(comLigaSemJogos(packComTorneio())).mundo!)
    const { staff } = seguirJanela(c).mundo
    expect(staff.some((s) => s.timeId === 't16')).toBe(true)
    expect(staff.some((s) => s.timeId === 't91' || s.timeId === 't92')).toBe(false)
  })

  it('depois de dez janelas, todo time tem no máximo um por função', () => {
    const fim = base.calendario.find((p) => p.janela)!.fim
    let c: Carreira = { ...criarCarreira(base, { id: 'c', manager: 'Zé', timeId: base.times[0]!.id, semente: 's' }), dia: fim * 7 }
    for (let i = 0; i < 10; i++) c = seguirJanela(c)
    expect(c.mundo.staff).not.toEqual(base.staff)
    expect(c.mundo.staff).toHaveLength(base.staff.length)
    const lugares = c.mundo.staff.filter((s) => s.timeId).map((s) => `${s.timeId}:${s.funcao}`)
    expect(new Set(lugares).size).toBe(lugares.length)
    for (const f of FUNCOES_STAFF) expect(lugares.filter((x) => x.endsWith(f))).toHaveLength(base.staff.filter((s) => s.timeId && s.funcao === f).length)
    expect(JSON.parse(JSON.stringify(c.mundo.staff))).toEqual(c.mundo.staff)
  })
})

describe('proximaJanela', () => {
  const em = (semana: number, mundo = teste) => proximaJanela(noDia(semana, [], 't1', mundo))
  it('aberta, diz até quando; fechada, diz quando abre, também no ano seguinte', () => {
    expect(em(1)).toEqual({ aberta: false, semana: 13, anoQueVem: false })
    expect(em(13)).toEqual({ aberta: true, semana: 14, anoQueVem: false })
    const cedo = { ...teste, calendario: [{ inicio: 1, fim: 2, nome: 'Janela', janela: true }, { inicio: 3, fim: 14, nome: 'Jogos', janela: false }] }
    expect(em(5, cedo)).toEqual({ aberta: false, semana: 1, anoQueVem: true })
    expect(em(5, { ...teste, calendario: [{ inicio: 1, fim: 14, nome: 'Jogos', janela: false }] })).toBeNull()
    // Com o ano terminado, a próxima é sempre a do ano que vem.
    expect(em(15)).toEqual({ aberta: false, semana: 13, anoQueVem: true })
  })
})
