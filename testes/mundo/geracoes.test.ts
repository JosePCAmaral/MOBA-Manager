import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { GERACOES } from '../../src/motor/constantes'
import { calcularOver } from '../../src/motor/jogador'
import { criarRng } from '../../src/motor/rng'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { aposentar, completarLivres, criarJovem, criarNick, nivelDaRegiao, quemSeAposenta, renovarStaff } from '../../src/mundo/geracoes'
import { taparBuracos } from '../../src/mundo/base'
import { lerPack } from '../../src/pack/lerPack'
import { FUNCOES_STAFF, POSICOES, type Mundo } from '../../src/tipos'
import { criarJogador } from '../fabricas'
import { packComTorneio } from '../pack/packTeste'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
/** Só com quem está nas planilhas: sem base e sem os jogadores livres que o jogo cria. */
const nova = (m: Mundo = mundo, semente = 'geracoes'): Carreira => ({ ...criarCarreira(m, { id: 'c', manager: 'Zé', timeId: m.times[0]!.id, semente }), mundo: m, base: null, proximoId: 1 })
const comIdades = (idade: (i: number) => number) => ({ ...mundo, jogadores: mundo.jogadores.map((j, i) => ({ ...j, idade: idade(i) })) })
const semJogador = (c: Carreira, id: string): Carreira => ({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((j) => j.id !== id) } })

describe('aposentadoria', () => {
  it('ninguém se aposenta antes dos 28 com time, e ninguém joga depois dos 36', () => {
    expect(quemSeAposenta(nova(comIdades(() => 26)))).toEqual([])
    const c = nova(comIdades(() => 35))
    expect(quemSeAposenta(c)).toHaveLength(80)
    // A idade é a do aniversário na virada.
    expect(quemSeAposenta(c)[0]!.idade).toBe(36)
    const aos31 = quemSeAposenta(nova(comIdades(() => 30))).length / 80
    expect(aos31).toBeGreaterThan(0.15)
    expect(aos31).toBeLessThan(0.42)
  })

  it('sem time há um ano inteiro, o novo deixa o jogo, e não conta como aposentado', () => {
    const livres = Array.from({ length: 200 }, (_, i) => criarJogador({ id: `l${i}`, timeId: '', idade: 25 }))
    const c = nova({ ...mundo, jogadores: [...mundo.jogadores, ...livres] })
    const daqueles = (x: Carreira) => 200 - aposentar(x).mundo.jogadores.filter((a) => a.id.startsWith('l')).length
    expect(daqueles(c)).toBe(0)
    const parados = { ...c, mercado: { ...c.mercado, semTime: livres.map((j) => j.id) } }
    expect(daqueles(parados) / 200).toBeGreaterThan(0.2)
    expect(daqueles(parados) / 200).toBeLessThan(0.5)
    expect(aposentar(parados).aposentados.some((a) => a.jogadorId.startsWith('l'))).toBe(false)
  })

  it('quem se aposentou some dos titulares escolhidos, do vestiário e dos contratos', () => {
    let c = nova(comIdades((i) => (i === 0 ? 36 : 21)))
    const id = c.mundo.jogadores[0]!.id
    c = { ...c, vestiario: { ...c.vestiario, titulares: { topo: id } }, mercado: { ...c.mercado, aVenda: [id], naoRenovar: [id] } }
    const d = aposentar(c)
    expect(d.mundo.jogadores.some((j) => j.id === id)).toBe(false)
    expect(d.vestiario.jogadores).not.toHaveProperty(id)
    expect(d.vestiario.titulares).toEqual({})
    expect(d.mercado.contratos).not.toHaveProperty(id)
    expect([d.mercado.aVenda, d.mercado.naoRenovar]).toEqual([[], []])
    expect(d.aposentados).toMatchObject([{ jogadorId: id, timeId: 't1', temporada: 1 }])
  })

  it('a carreira lembra dos 20 melhores do ano e de todos os do meu time', () => {
    const d = aposentar(nova(comIdades(() => 36)))
    expect(d.aposentados).toHaveLength(25)
    expect(d.aposentados.filter((a) => a.timeId === 't1')).toHaveLength(5)
    expect(Math.min(...d.aposentados.filter((a) => a.timeId !== 't1').map((a) => a.over))).toBeGreaterThanOrEqual(80)
  })
})

describe('gente nova', () => {
  const jovens = (n: number, categoria: 'academy' | 'soloq', idade = 17) => {
    let c = nova(real)
    return Array.from({ length: n }, () => {
      const r = criarJovem(c, { regiaoId: 'brasil', posicao: 'meio', idade, categoria, timeId: '' })
      c = { ...r.carreira, base: { jovens: [...(c.base?.jovens ?? []), r.jovem], times: {}, temporadas: {} as never, observando: [], relatorio: [], completos: [], mexi: false } }
      return r.jovem
    })
  }
  const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

  it('o potencial acompanha o nível da região, e o over começa bem abaixo dele', () => {
    const nivel = nivelDaRegiao(real, 'brasil')
    const { base, soloq } = GERACOES.talento
    const lista = jovens(300, 'academy')
    expect(media(lista.map((j) => j.potencial))).toBeGreaterThan(nivel - base.abaixo - 1.5)
    expect(media(lista.map((j) => j.potencial))).toBeLessThan(nivel - base.abaixo + 1.5)
    const falta = lista.map((j) => j.potencial - calcularOver(j))
    expect(media(falta)).toBeGreaterThan(17)
    expect(media(falta)).toBeLessThan(19)
    expect(Math.max(...falta)).toBeLessThanOrEqual(21)
    expect(media(jovens(300, 'soloq').map((j) => j.potencial))).toBeLessThan(nivel - soloq.abaixo + 1.5)
    expect(lista[0]).toMatchObject({ regiaoId: 'brasil', posicao: 'meio', idade: 17, categoria: 'academy' })
  })

  it('os ids e os nicks não se repetem, mesmo com os nicks esgotados', () => {
    const lista = jovens(700, 'academy')
    expect(new Set(lista.map((j) => j.id)).size).toBe(700)
    const nicks = [...lista, ...real.jogadores].map((j) => j.nick)
    expect(new Set(nicks).size).toBe(nicks.length)
    for (const j of lista) expect(j.nick, j.nick).toMatch(/^[A-ZÀ-Ý][^\d]*$/)
    expect(lista.filter((j) => real.nicks.includes(j.nick))).toHaveLength(600)
  })

  it('sem nicks no pack, os nomes são inventados', () => {
    expect(criarNick(nova(), criarRng('x'))).toMatch(/^[A-Z][a-z]{2,}$/)
  })
})

describe('staff e vagas', () => {
  it('a cada ano, 5% da staff dos outros times e livre dá lugar a gente nova', () => {
    const c = nova(real)
    const meus = (x: Carreira) => x.mundo.staff.filter((s) => s.timeId === x.timeId)
    const d = renovarStaff(c)
    expect(d.mundo.staff).toHaveLength(c.mundo.staff.length)
    expect(meus(d)).toEqual(meus(c))
    const novos = d.mundo.staff.filter((s) => !c.mundo.staff.some((x) => x.id === s.id))
    expect(novos).toHaveLength(Math.round(0.05 * (c.mundo.staff.length - meus(c).length)))
    for (const s of novos) {
      expect(s.timeId).toBe('')
      expect(s.qualidade).toBeGreaterThanOrEqual(45)
      expect(s.qualidade).toBeLessThanOrEqual(92)
    }
    // Saem e entram nas mesmas funções.
    for (const f of FUNCOES_STAFF) expect(d.mundo.staff.filter((s) => s.funcao === f)).toHaveLength(c.mundo.staff.filter((s) => s.funcao === f).length)
    expect(renovarStaff(nova()).mundo.staff).toEqual([])
  })

  it('a posição vazia fica com o melhor livre que o time alcança e, sem nenhum, com alguém novo', () => {
    const c = semJogador(nova(), 't3-meio')
    const livre = (id: string, over: number) => ({ ...criarJogador({ id, timeId: '', nick: id }), atributos: Object.fromEntries(Object.keys(mundo.jogadores[0]!.atributos).map((a) => [a, over])) as never })
    const com = (...livres: ReturnType<typeof livre>[]): Carreira => ({
      ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, ...livres] },
      vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, ...Object.fromEntries(livres.map((j) => [j.id, c.vestiario.jogadores['t1-topo']!])) } },
      mercado: { ...c.mercado, caixa: c.mercado.caixa, riqueza: { l1: 0.01, l2: 0.01 } },
    })
    const meio = (x: Carreira) => x.mundo.jogadores.filter((j) => j.timeId === 't3' && j.posicao === 'meio')
    // t3 tem over 72: 99 não vem, e 70 é melhor que 60.
    const d = taparBuracos(com(livre('craque', 99), livre('bom', 70), livre('fraco', 60)), 't3')
    expect(meio(d).map((j) => j.id)).toEqual(['bom'])
    expect(d.mercado.contratos['bom']!.fim).toBeGreaterThanOrEqual(2)
    const e = taparBuracos(com(), 't3')
    expect(meio(e)).toHaveLength(1)
    expect(meio(e)[0]!.id).toBe('g1')
    expect(e.vestiario.jogadores).toHaveProperty('g1')
    expect(e.mercado.contratos).toHaveProperty('g1')
    expect(calcularOver(meio(e)[0]!)).toBeLessThan(72)
    expect(taparBuracos(e, 't3')).toBe(e)
    for (const p of POSICOES) expect(e.mundo.jogadores.some((j) => j.timeId === 't3' && j.posicao === p)).toBe(true)
  })
})

describe('jogadores sem time', () => {
  it('cada região começa com dez, dois por posição, abaixo do nível da liga principal dela e sem contrato', () => {
    const c = criarCarreira(real, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'livres' })
    for (const { id, nome } of real.regioes) {
      const livres = c.mundo.jogadores.filter((j) => j.timeId === '' && j.regiaoId === id)
      expect(livres, nome).toHaveLength(10)
      for (const p of POSICOES) expect(livres.filter((j) => j.posicao === p)).toHaveLength(2)
      for (const j of livres) {
        expect(calcularOver(j)).toBeLessThan(nivelDaRegiao(c.mundo, id))
        expect(j.potencial).toBeGreaterThanOrEqual(calcularOver(j))
        expect(j.idade).toBeGreaterThanOrEqual(19)
        expect(j.idade).toBeLessThanOrEqual(29)
        expect(c.mercado.contratos).not.toHaveProperty(j.id)
        expect(c.vestiario.jogadores).toHaveProperty(j.id)
      }
    }
    expect(completarLivres(c)).toBe(c)
  })

  it('completa só o que falta', () => {
    const c = criarCarreira(real, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'livres' })
    const livres = c.mundo.jogadores.filter((j) => j.timeId === '' && j.regiaoId === 'brasil')
    const d = completarLivres(semJogador(c, livres[0]!.id))
    const agora = d.mundo.jogadores.filter((j) => j.timeId === '' && j.regiaoId === 'brasil')
    expect(agora).toHaveLength(10)
    expect(agora.filter((j) => j.posicao === livres[0]!.posicao)).toHaveLength(2)
    expect(d.proximoId).toBe(c.proximoId + 1)
  })
})
