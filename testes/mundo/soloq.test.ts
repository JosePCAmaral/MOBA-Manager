import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { assinar, jovensDe, motivoParaNao, type Jovem } from '../../src/mundo/base'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { virarSemana } from '../../src/mundo/semana'
import { estimativa, jogarSoloQ, observar, rankingDaSoloQ, renovarSoloQ } from '../../src/mundo/soloq'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = (semente = 'soloq') => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente })
const talentos = (c: Carreira, regiaoId = 'brasil') => c.base!.jovens.filter((j) => j.categoria === 'soloq' && j.regiaoId === regiaoId)
const achar = (c: Carreira, id: string) => c.base!.jovens.find((j) => j.id === id)
const mudar = (c: Carreira, id: string, extra: Partial<Jovem>): Carreira => ({ ...c, base: { ...c.base!, jovens: c.base!.jovens.map((j) => (j.id === id ? { ...j, ...extra } : j)) } })
const comOlheiro = (c: Carreira, qualidade: number): Carreira => ({ ...c, mundo: { ...c.mundo, staff: c.mundo.staff.map((s) => (s.timeId === 'gra' && s.funcao === 'olheiro' ? { ...s, qualidade } : s)) } })
const semanas = (c: Carreira, n: number) => {
  for (let i = 0; i < n; i++) c = jogarSoloQ({ ...c, dia: c.dia + 7 })
  return c
}

describe('os números da soloQ', () => {
  it('cada região com liga principal tem 30 talentos de 16 a 20 anos, já com histórico', () => {
    const c = nova()
    for (const r of mundo.regioes) {
      const lista = talentos(c, r.id)
      expect(lista, r.nome).toHaveLength(30)
      for (const j of lista) {
        expect(j).toMatchObject({ timeId: '', observado: 0 })
        expect(j.idade).toBeGreaterThanOrEqual(16)
        expect(j.idade).toBeLessThanOrEqual(20)
        expect(j.soloq.jogos).toBeGreaterThanOrEqual(60)
        expect(j.soloq.jogos).toBeLessThanOrEqual(160)
      }
      for (const p of POSICOES) expect(lista.filter((j) => j.posicao === p).length, `${r.nome} ${p}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('jogos, vitórias e campeões de cada talento batem entre si depois de 10 semanas', () => {
    for (const { soloq: n } of talentos(semanas(nova(), 10))) {
      const campeoes = Object.values(n.campeoes)
      expect(campeoes.length).toBeLessThanOrEqual(5)
      expect(campeoes.reduce((s, x) => s + x.jogos, 0)).toBe(n.jogos)
      expect(campeoes.reduce((s, x) => s + x.vitorias, 0)).toBe(n.vitorias)
      expect(n.pontos).toBe(1000 + 18 * (2 * n.vitorias - n.jogos))
      expect(n.vitorias / n.jogos).toBeGreaterThan(0.35)
      expect(n.vitorias / n.jogos).toBeLessThan(0.7)
    }
  })

  it('maior mecânica dá mais pontos, e maior macro não muda nada', () => {
    const c = nova()
    const ids = talentos(c).map((j) => j.id)
    const pontos = (atributo: 'mecanica' | 'macro', mais: number) => ids.slice(0, 10).reduce((soma, id) => {
      const j = achar(c, id)!
      return soma + achar(semanas(mudar(c, id, { atributos: { ...j.atributos, [atributo]: Math.min(99, j.atributos[atributo] + mais) } }), 10), id)!.soloq.pontos
    }, 0)
    expect(pontos('mecanica', 20)).toBeGreaterThan(pontos('mecanica', 0) + 500)
    expect(pontos('macro', 20)).toBe(pontos('macro', 0))
  })

  it('o ranking vai do maior ao menor, junta os talentos, a minha base e os profissionais da região, e os filtros mantêm o lugar', () => {
    const c = nova()
    const lista = rankingDaSoloQ(c, { regiaoId: 'brasil' })
    const daLiga = new Set(c.mundo.times.filter((t) => t.ligaId === 'brasil').map((t) => t.id))
    const profissionais = c.mundo.jogadores.filter((j) => daLiga.has(j.timeId)).map((j) => j.id)
    expect(lista).toHaveLength(40 + profissionais.length)
    expect(lista.map((x) => x.lugar)).toEqual(lista.map((_, i) => i + 1))
    for (let i = 1; i < lista.length; i++) expect(lista[i - 1]!.soloq.pontos).toBeGreaterThanOrEqual(lista[i]!.soloq.pontos)
    const jovens = rankingDaSoloQ(c, { regiaoId: 'brasil', quem: 'jovens' })
    expect(jovens).toEqual(lista.filter((x) => x.jovem))
    expect(new Set(jovens.map((x) => x.jogador.timeId))).toEqual(new Set(['', 'gra']))
    expect(new Set(rankingDaSoloQ(c, { regiaoId: 'brasil', quem: 'profissionais' }).map((x) => x.jogador.id))).toEqual(new Set(profissionais))
    const meio = rankingDaSoloQ(c, { regiaoId: 'brasil', posicao: 'meio' })
    expect(meio).toEqual(lista.filter((x) => x.jogador.posicao === 'meio'))
    expect(rankingDaSoloQ(c, { regiaoId: 'coreia' })).toHaveLength(30)
  })

  it('os profissionais somam jogos toda semana, ficam quase sempre no alto, e quem troca de liga sai', () => {
    const c = semanas(nova(), 8)
    const lista = rankingDaSoloQ(c, { regiaoId: 'brasil' })
    const topo = lista.slice(0, 30).filter((x) => !x.jovem).length
    expect(topo).toBeGreaterThanOrEqual(18)
    expect(topo).toBeLessThan(30)
    const { id } = lista.find((x) => !x.jovem)!.jogador
    const antes = c.base!.profissionais![id]!
    expect(Object.values(antes.campeoes).reduce((n, x) => n + x.jogos, 0)).toBe(antes.jogos)
    expect(semanas(c, 1).base!.profissionais![id]!.jogos).toBeGreaterThan(antes.jogos)
    const foi = { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === id ? { ...j, timeId: '' } : j)) } }
    expect(rankingDaSoloQ(foi, { regiaoId: 'brasil' }).some((x) => x.jogador.id === id)).toBe(false)
    expect(semanas(foi, 1).base!.profissionais![id]).toBeUndefined()
  })
})

describe('observar', () => {
  const acompanhar = (c: Carreira, id: string, n: number) => {
    c = observar(c, id, true)
    const passos = [c]
    for (let i = 0; i < n; i++) passos.push((c = jogarSoloQ({ ...c, dia: c.dia + 7 })))
    return passos
  }

  it('a faixa contém o valor verdadeiro e nunca alarga ao observar', () => {
    for (const j of talentos(nova()).slice(0, 12)) {
      const faixas = acompanhar(comOlheiro(nova(), 40), j.id, 7).map((c) => estimativa(c, achar(c, j.id)!))
      expect(faixas[0]!.over.ate - faixas[0]!.over.de).toBe(12)
      faixas.forEach((f, i) => {
        expect(f.over.de).toBeLessThanOrEqual(calcularOver(j))
        expect(f.over.ate).toBeGreaterThanOrEqual(calcularOver(j))
        expect(f.potencial.de).toBeLessThanOrEqual(j.potencial)
        expect(f.potencial.ate).toBeGreaterThanOrEqual(j.potencial)
        const antes = faixas[i - 1]
        for (const k of ['over', 'potencial'] as const) {
          if (!antes) continue
          expect(f[k].de).toBeGreaterThanOrEqual(antes[k].de)
          expect(f[k].ate).toBeLessThanOrEqual(antes[k].ate)
        }
      })
      expect(faixas.at(-1)!.over).toEqual({ de: calcularOver(j), ate: calcularOver(j) })
    }
  })

  it('olheiro 99 completa em 3 semanas, e olheiro 1, em 6; quem termina libera o lugar', () => {
    for (const [olheiro, n] of [[99, 3], [1, 6]] as const) {
      const c = comOlheiro(nova(), olheiro)
      const id = talentos(c)[0]!.id
      const passos = acompanhar(c, id, n)
      expect(passos.map((x) => achar(x, id)!.observado === 1)).toEqual([...Array(n).fill(false), true])
      expect(passos.at(-2)!.base!.observando).toEqual([id])
      expect(passos.at(-1)!.base).toMatchObject({ observando: [], completos: [id] })
      expect(jogarSoloQ({ ...passos.at(-1)!, dia: 70 }).base!.completos).toEqual([])
    }
  })

  it('o quarto talento não entra na observação, e parar guarda o que já se sabe', () => {
    let c = nova()
    const ids = talentos(c).map((j) => j.id)
    for (const id of ids.slice(0, 3)) c = observar(c, id, true)
    expect(() => observar(c, ids[3]!, true)).toThrow()
    c = semanas(c, 1)
    const { observado } = achar(c, ids[0]!)!
    c = observar(c, ids[0]!, false)
    expect(c.base!.observando).toEqual([ids[1], ids[2]])
    expect(observado).toBeGreaterThan(0)
    expect(achar(c, ids[0]!)!.observado).toBe(observado)
    expect(() => observar(nova(), jovensDe(c, 'gra', 'academy')[0]!.id, true)).toThrow()
  })
})

describe('assinar e renovar', () => {
  it('assinar põe o talento na categoria e tira da soloQ', () => {
    let c = nova()
    const j = talentos(c)[0]!
    c = assinar(observar(c, j.id, true), j.id, 'academy')
    expect(jovensDe(c, 'gra', 'academy').map((x) => x.id)).toContain(j.id)
    expect(achar(c, j.id)).toMatchObject({ timeId: 'gra', observado: 1 })
    expect(talentos(c)).toHaveLength(29)
    expect(c.base).toMatchObject({ observando: [], mexi: true })
  })

  it('assinar com 19 anos para o trainee, ou sem vaga, diz por que não dá', () => {
    const c = nova()
    const j = talentos(c)[0]!
    const motivo = (x: Carreira, id: string, para: 'academy' | 'trainee') => motivoParaNao(x, { tipo: 'assinar', id, para })
    const aberta = { ...c, base: { ...c.base!, jovens: c.base!.jovens.filter((x) => x.id !== jovensDe(c, 'gra', 'trainee')[0]!.id) } }
    expect(motivo(mudar(aberta, j.id, { idade: 19 }), j.id, 'trainee')).toMatch(/18 anos/)
    expect(motivo(mudar(aberta, j.id, { idade: 18 }), j.id, 'trainee')).toBeNull()
    expect(motivo(mudar(c, j.id, { idade: 18 }), j.id, 'trainee')).toMatch(/5 jovens/)
    expect(motivo(c, talentos(c, 'coreia')[0]!.id, 'academy')).toMatch(/região/)
    expect(motivo(c, jovensDe(c, 'pan', 'academy')[0]!.id, 'academy')).toMatch(/soloQ/)
  })

  it('cada região volta a 30 talentos depois da renovação, sem os 10 piores nem quem tem 21', () => {
    let c = semanas(nova(), 3)
    const velho = talentos(c)[5]!
    c = mudar(c, velho.id, { idade: 21 })
    const ordem = talentos(c).sort((a, b) => a.soloq.pontos - b.soloq.pontos)
    const d = renovarSoloQ(c, 'brasil')
    expect(talentos(d)).toHaveLength(30)
    expect(achar(d, velho.id)).toBeUndefined()
    // O pior de todos não foi contratado por ninguém nem ficou.
    expect(talentos(d).some((j) => j.id === ordem[0]!.id)).toBe(false)
    expect(talentos(d, 'coreia')).toEqual(talentos(c, 'coreia'))
    // Cada time da IA da região levou um, e o meu, ninguém.
    const levados = talentos(c).filter((j) => (achar(d, j.id)?.timeId ?? '') !== '')
    expect(new Set(levados.map((j) => achar(d, j.id)!.timeId)).size).toBe(7)
    expect(levados.some((j) => achar(d, j.id)!.timeId === 'gra')).toBe(false)
  })

  it('a renovação vem no domingo em que a etapa da liga acaba', () => {
    const c = nova()
    const ids = (x: Carreira, r: string) => talentos(x, r).map((j) => j.id)
    expect(ids(virarSemana({ ...c, dia: 7 * 7 }), 'brasil')).toEqual(ids(c, 'brasil'))
    for (const r of mundo.regioes) expect(ids(virarSemana({ ...c, dia: 8 * 7 }), r.id)).not.toEqual(ids(c, r.id))
  })

  it('o passo do dia leva a renovação inteira, e a seguinte não repete ids', () => {
    const c = { ...nova(), dia: 8 * 7 }
    const depois = virarSemana(c)
    const naTela = aplicarPasso(c, JSON.parse(JSON.stringify(montarPasso(c, depois, null))))
    expect(naTela).toEqual(depois)
    const ids = renovarSoloQ(naTela, 'brasil').base!.jovens.map((j) => j.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('quem está em observação e sai da soloQ libera o lugar', () => {
    let c = nova()
    const j = talentos(c)[0]!
    c = renovarSoloQ(mudar(observar(c, j.id, true), j.id, { idade: 21 }), 'brasil')
    expect(c.base!.observando).toEqual([])
  })

  it('na virada os pontos recomeçam, quem faz 21 sai, e cada região tem 30', () => {
    const c = semanas(nova(), 20)
    const classificacoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['gra'] }]))
    const d = virarAno({ ...c, dia: 336, temporada: { ...c.temporada, competicoes: classificacoes } })
    for (const r of mundo.regioes) {
      expect(talentos(d, r.id), r.nome).toHaveLength(30)
      for (const j of talentos(d, r.id)) { expect(j.idade).toBeLessThanOrEqual(20); expect(j.soloq.jogos).toBeLessThanOrEqual(160) }
    }
  })
})
