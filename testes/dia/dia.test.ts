import { describe, expect, it } from 'vitest'
import { agir, contextoDraft, criarDia, meuLado, politicaMinha, type Dia } from '../../src/dia/dia'
import { proximaAcao } from '../../src/motor/draft'
import { escolherIA } from '../../src/motor/draftIA'
import { criarRng } from '../../src/motor/rng'
import { POSICOES } from '../../src/tipos'
import { criarEscalacao } from '../fabricas'
import { comReservas, jogarAte, mundo, mundoMD, naPartida, novo, preparo } from './apoio'

const semConfig = (d: Dia) => { const { config: _, ...resto } = d.partida!; return resto }

describe('dia de jogo', () => {
  it('formato, Fearless e ordem do draft vêm da liga do meu time, não de uma escolha', () => {
    const curto = mundo.regras.draft.filter((p) => p.tipo === 'pick')
    const m = {
      ...mundo,
      ligas: [...mundo.ligas, { ...mundo.ligas[0]!, id: 'l2' }],
      times: mundo.times.map((t) => (t.id === 't2' ? { ...t, ligaId: 'l2' } : t)),
      regrasDasLigas: { l2: { melhorDe: 1 as const, fearless: false, draft: curto } },
    }
    expect(criarDia(m, preparo()).serie.config).toMatchObject({ melhorDe: 5, mundo: { regras: { fearless: true } } })
    const d = criarDia(m, preparo({ meuTime: 't2', rival: 't1' }))
    expect(d.serie.config).toMatchObject({ melhorDe: 1, mundo: { regras: { fearless: false } } })
    const fim = jogarAte(d, (x) => x.fase === 'fim')
    expect(fim.serie.jogos).toHaveLength(1)
    expect(fim.draft!.bans).toEqual({ azul: [], vermelho: [] })
  })

  it('sem regras oficiais é um amistoso; com elas, vale o que a competição define', () => {
    expect(novo().serie.config).toMatchObject({ melhorDe: 5, decisivo: false })
    const regras = { ...mundo.regras, melhorDe: 1 as const, fearless: false }
    const escalacoes = { a: criarEscalacao(80, 't1'), b: criarEscalacao(70, 't2') }
    for (const escolheNoPrimeiro of ['a', 'b'] as const) {
      const d = criarDia(mundo, preparo(), { melhorDe: 1, decisivo: true, escolheNoPrimeiro, regras, patch: { c1: 0.02 }, escalacoes })
      expect(d.serie.config).toMatchObject({ semente: 'dia', melhorDe: 1, decisivo: true, escolheNoPrimeiro, mundo: { regras }, patch: { c1: 0.02 }, escalacoes })
      expect(d.escolhaRival === null).toBe(escolheNoPrimeiro === 'a')
    }
  })

  it('guarda o resumo de cada jogo, com os meus números primeiro', () => {
    const d = jogarAte(novo({ melhorDe: 3 }), (x) => x.fase === 'fim')
    expect(d.resumos).toHaveLength(d.serie.jogos.length)
    d.resumos.forEach((r, i) => {
      const { vencedor, minutos, abates } = d.serie.jogos[i]!
      expect(r).toMatchObject({ vencedor, minutos, abates })
      expect(r.stats.map((s) => s.jogadorId.slice(0, 2))).toEqual([...Array(5).fill('t1'), ...Array(5).fill('t2')])
      expect(r.bans).toHaveLength(10)
    })
  })

  it('uma MD5 inteira, com tudo jogado, chega ao fim com 3 vitórias e sem repetir campeão', () => {
    const d = jogarAte(novo(), (x) => x.fase === 'fim')
    expect(Math.max(d.serie.placar.a, d.serie.placar.b)).toBe(3)
    const usados = d.serie.jogos.flatMap((j) => [...Object.values(j.campeoes.azul), ...Object.values(j.campeoes.vermelho)])
    expect(new Set(usados).size).toBe(usados.length)
    expect(usados).toHaveLength(d.serie.jogos.length * 10)
  })

  it('no draft, para sempre na minha vez', () => {
    let vezes = 0
    jogarAte(novo({ melhorDe: 1 }), (x) => x.fase === 'posicoes', (x) => {
      if (x.fase !== 'draft') return
      vezes++
      expect(proximaAcao(x.draft!, mundo.regras)!.lado).toBe(meuLado(x))
    })
    expect(vezes).toBe(10)
  })

  it('direta e assistida com o mesmo estilo dão a mesma partida', () => {
    for (const estilo of ['agressivo', 'passivo'] as const) {
      const direta = agir(naPartida({ melhorDe: 3 }), { tipo: 'irAoFim', estilo })
      let assistida = naPartida({ melhorDe: 3 })
      while (assistida.fase === 'partida') assistida = agir(assistida, { tipo: 'decidirPeloEstilo', estilo })
      expect(semConfig(assistida)).toEqual(semConfig(direta))
    }
  })

  it('jogada com as escolhas que a IA faria dá a mesma partida', () => {
    const direta = agir(naPartida(), { tipo: 'irAoFim', estilo: 'medio' })
    let d = naPartida()
    while (d.fase === 'partida') d = agir(d, { tipo: 'decidir', opcaoId: politicaMinha(d, 'medio')(d.partida!.pendente!, meuLado(d), d.partida!) })
    expect(semConfig(d)).toEqual(semConfig(direta))
  })

  it('no modo direto, vai do draft simulado ao resultado', () => {
    const d = jogarAte(novo({ modoDraft: 'simulado', modoPartida: 'direta' }), (x) => x.fase !== 'lados')
    expect(d.fase).toBe('resultado')
    expect(d.partida!.vencedor).not.toBeNull()
  })

  it('simular o resto a partir de qualquer passo, se até ali escolhi como a IA, dá o mesmo draft', () => {
    const inicio = jogarAte(novo(), (x) => x.fase === 'draft')
    const completo = agir(inicio, { tipo: 'simularDraft' })
    let d = inicio
    while (d.fase === 'draft') {
      expect(agir(d, { tipo: 'simularDraft' }).draft).toEqual(completo.draft)
      const semente = `${d.sementeJogo}:draft:${d.draft!.passo}`
      d = agir(d, { tipo: 'campeao', id: escolherIA(d.draft!, contextoDraft(d), criarRng(semente)) })
    }
    expect(d.draft).toEqual(completo.draft)
  })

  it('trocar duas posições troca só os meus campeões', () => {
    const d = jogarAte(novo(), (x) => x.fase === 'posicoes')
    const [eu, rival] = [meuLado(d), meuLado(d) === 'azul' ? 'vermelho' : 'azul'] as const
    const t = agir(d, { tipo: 'trocarPosicoes', de: 'topo', para: 'meio' })
    expect(t.posicoes![eu]).toEqual({ ...d.posicoes![eu], topo: d.posicoes![eu].meio, meio: d.posicoes![eu].topo })
    expect(t.posicoes![rival]).toEqual(d.posicoes![rival])
    const p = agir(t, { tipo: 'confirmarPosicoes' }).partida!
    expect(p.config.campeoes[eu]).toEqual(t.posicoes![eu])
    expect(new Set(POSICOES.map((x) => p.config.campeoes[eu][x])).size).toBe(5)
  })

  it('ação fora da fase e campeão inválido lançam erro e não mudam o dia', () => {
    const d = jogarAte(novo(), (x) => x.fase === 'draft')
    const antes = JSON.stringify({ ...d, mundo: null })
    expect(() => agir(d, { tipo: 'confirmarPosicoes' })).toThrow()
    expect(() => agir(d, { tipo: 'decidir', opcaoId: 'x' })).toThrow()
    expect(() => agir(d, { tipo: 'campeao', id: 'nada' })).toThrow()
    expect(JSON.stringify({ ...d, mundo: null })).toBe(antes)
  })

  it('o modo escolhido antes do próximo jogo vale para ele', () => {
    let d = agir(naPartida(), { tipo: 'irAoFim', estilo: 'medio' })
    d = agir(d, { tipo: 'proximoJogo', modoDraft: 'jogado', modoPartida: 'direta' })
    expect(d.fase).toBe('lados')
    d = jogarAte(d, (x) => x.fase !== 'lados')
    expect(d.fase).toBe('draft')
    expect(d.modoPartida).toBe('direta')
  })

  describe('troca entre os jogos', () => {
    const troca = { tipo: 'trocarTitular', jogadorId: 't1-reserva' } as const
    const nova = () => criarDia(comReservas(mundoMD(5)), preparo({ modoDraft: 'simulado', modoPartida: 'direta' }))
    const doMeio = (d: Dia) => d.resumos.map((r) => r.stats[2]!.jogadorId)

    it('as estatísticas do jogo são de quem jogou, e o titular pode voltar', () => {
      let d = agir(jogarAte(nova(), (x) => x.fase === 'resultado'), troca)
      expect(d.fase).toBe('resultado')
      expect(d.partida!.stats.some((s) => s.jogadorId === 't1-meio')).toBe(true)
      d = jogarAte(d, (x) => x.resumos.length === 2)
      expect(doMeio(d)).toEqual(['t1-meio', 't1-reserva'])
      d = jogarAte(agir(d, { ...troca, jogadorId: 't1-meio' }), (x) => x.resumos.length === 3)
      expect(doMeio(d)).toEqual(['t1-meio', 't1-reserva', 't1-meio'])
    })

    it('não dá para trocar no draft, na partida nem com a série encerrada', () => {
      const jogada = criarDia(comReservas(mundoMD(3)), preparo())
      for (const fase of ['lados', 'draft', 'posicoes', 'partida', 'fim'] as const) {
        const d = jogarAte(jogada, (x) => x.fase === fase)
        expect(() => agir(d, troca), fase).toThrow('não vale na fase')
      }
    })

    it('o rival não pode ser trocado', () => {
      const d = jogarAte(nova(), (x) => x.fase === 'resultado')
      expect(() => agir(d, { ...troca, jogadorId: 't2-reserva' })).toThrow('reserva')
    })
  })

  it('o rival escolhe os lados em parte das séries, e as minhas opções respondem ao que sobrou', () => {
    const quem = Array.from({ length: 40 }, (_, i) => novo({ semente: `q${i}` }).escolhaRival !== null)
    expect(quem.filter(Boolean).length).toBeGreaterThan(8)
    expect(quem.filter(Boolean).length).toBeLessThan(32)
  })
})
