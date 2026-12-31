import { describe, expect, it } from 'vitest'
import { fimDoTrecho, horarios, localDoEvento, montarCena } from '../../src/dia/cena'
import { TAMANHO_MAPA } from '../../src/dia/mapa'
import { politicaIA } from '../../src/motor/decisoesIA'
import { ROTAS } from '../../src/motor/estado'
import { avancar, criarPartida, decidir, simularPartida, type EstadoPartida } from '../../src/motor/partida'
import { POSICOES, type Lado } from '../../src/tipos'
import { criarConfig, criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const ia = politicaIA('medio', 50)
const config = (i: number) => criarConfig(`cena${i}`, 75, 70 + (i % 4) * 4, mundo)
const jogos = Array.from({ length: 50 }, (_, i) => simularPartida(config(i), { azul: ia, vermelho: ia }))
const LADOS: Lado[] = ['azul', 'vermelho']
const SEGUNDO = 1 / 60
/** Os instantes de uma partida, a cada tantos segundos. */
const instantes = (e: EstadoPartida, passo: number) =>
  Array.from({ length: Math.floor(fimDoTrecho(e) / (passo * SEGUNDO)) + 1 }, (_, i) => i * passo * SEGUNDO)

/** A mesma partida, parada em cada decisão. */
function paradas(i: number): EstadoPartida[] {
  let e = avancar(criarPartida(config(i)))
  const lista = [e]
  while (e.pendente) {
    const d = e.pendente
    e = avancar(decidir(e, { azul: ia(d, 'azul', e), vermelho: ia(d, 'vermelho', e) }))
    lista.push(e)
  }
  return lista
}

describe('cena do mapa', () => {
  it('no fim, abates, torres, dragões e ouro são os do estado', () => {
    for (const e of jogos) {
      const c = montarCena(e, fimDoTrecho(e))
      const abates = (de: number) => e.stats.slice(de, de + 5).reduce((n, s) => n + s.abates, 0)
      expect(c.abates).toEqual({ azul: abates(0), vermelho: abates(5) })
      expect(c.torres).toEqual(e.torres)
      expect(c.dragoes).toEqual(e.dragoes)
      expect(c.ouro).toEqual({ azul: Math.round(e.ouro.azul), vermelho: Math.round(e.ouro.vermelho) })
      expect(c.narracao!.tipo).toBe('fim')
    }
  })

  it('nada volta atrás: abates, dragões e ouro só sobem, torres só caem', () => {
    for (const e of jogos.slice(0, 15)) {
      let antes = montarCena(e, 0)
      expect(antes).toMatchObject({ relogio: '00:00', abates: { azul: 0, vermelho: 0 }, narracao: null, objetivos: [] })
      for (const t of instantes(e, 5)) {
        const c = montarCena(e, t)
        for (const l of LADOS) {
          expect(c.abates[l]).toBeGreaterThanOrEqual(antes.abates[l])
          expect(c.dragoes[l]).toBeGreaterThanOrEqual(antes.dragoes[l])
          expect(c.ouro[l]).toBeGreaterThanOrEqual(antes.ouro[l])
          for (const r of ROTAS) expect(c.torres[l][r]).toBeLessThanOrEqual(antes.torres[l][r])
        }
        antes = c
      }
    }
  })

  it('o relógio mostra minutos e segundos, e cada evento acontece no próprio minuto, em ordem', () => {
    expect(montarCena(jogos[0]!, 14.5).relogio).toBe('14:30')
    expect(montarCena(jogos[0]!, 7 + 5 * SEGUNDO).relogio).toBe('07:05')
    for (const e of jogos) {
      const h = horarios(e)
      expect(h).toHaveLength(e.eventos.length)
      h.forEach((t, i) => {
        expect(Math.floor(t)).toBe(e.eventos[i]!.minuto)
        if (i > 0) expect(t).toBeGreaterThan(h[i - 1]!)
      })
    }
  })

  it('uma cena nunca revela evento posterior ao instante', () => {
    for (const e of jogos.slice(0, 15)) {
      const h = horarios(e)
      h.forEach((t, i) => {
        expect(montarCena(e, t - 1e-6).narracao).toBe(e.eventos[i - 1] ?? null)
        expect(montarCena(e, t).narracao).toBe(e.eventos[i])
      })
    }
  })

  it('o que já foi mostrado não muda depois da decisão', () => {
    for (let i = 0; i < 12; i++) {
      const lista = paradas(i)
      lista.slice(0, -1).forEach((antes, n) => {
        const fim = fimDoTrecho(antes)
        expect(fim).toBe(antes.minuto + 0.5)
        for (let t = Math.max(0, fim - 3); t <= fim; t += SEGUNDO * 3) {
          const [a, b] = [montarCena(antes, t), montarCena(lista[n + 1]!, t)]
          expect(b.marcadores).toEqual(a.marcadores)
          expect({ ...b, ouro: null }).toEqual({ ...a, ouro: null })
        }
      })
    }
  })

  it('os objetivos nascem na hora certa e somem quando alguém os faz', () => {
    for (const e of jogos.slice(0, 20)) {
      expect(montarCena(e, 4.9).objetivos).toEqual([])
      const h = horarios(e)
      e.eventos.forEach((x, i) => {
        if (x.tipo !== 'dragao' && x.tipo !== 'batedor' && x.tipo !== 'colosso') return
        expect(montarCena(e, h[i]! - 1e-6).objetivos).toContain(x.tipo)
        expect(montarCena(e, h[i]!).objetivos).not.toContain(x.tipo)
      })
      for (const t of instantes(e, 30)) expect(montarCena(e, t).objetivos.filter((o) => o !== 'dragao').length).toBeLessThanOrEqual(1)
    }
  })

  it('os marcadores ficam dentro do mapa e andam sem saltos quando vivos', () => {
    let maior = 0
    for (const e of jogos) {
      let antes = montarCena(e, 0).marcadores
      expect(antes).toHaveLength(10)
      for (const t of instantes(e, 1).slice(1)) {
        const agora = montarCena(e, t).marcadores
        agora.forEach((m, i) => {
          for (const v of [m.x, m.y]) if (v < 12 || v > TAMANHO_MAPA - 12) throw new Error(`fora do mapa: ${m.x}, ${m.y}`)
          if (!m.morto && !antes[i]!.morto) maior = Math.max(maior, Math.hypot(m.x - antes[i]!.x, m.y - antes[i]!.y))
        })
        antes = agora
      }
    }
    expect(maior).toBeLessThan(40)
  })

  it('autor, vítima e ajudantes de um abate estão vivos e a até 30 unidades do local', () => {
    for (const e of jogos) {
      const h = horarios(e)
      const quem = LADOS.flatMap((l) => POSICOES.map((p) => e.config.escalacoes[l].jogadores[p].id))
      e.eventos.forEach((x, i) => {
        if (x.tipo !== 'abate') return
        const [lx, ly] = localDoEvento(e, i)!
        const antes = montarCena(e, h[i]! - 1e-4).marcadores
        for (const id of [x.jogadorId!, x.vitimaId!, ...x.ajudantesIds!]) {
          const m = antes[quem.indexOf(id)]!
          expect(Math.hypot(m.x - lx, m.y - ly)).toBeLessThanOrEqual(30)
          expect(m.morto).toBe(false)
        }
      })
    }
  })

  it('quem é abatido some do mapa pouco depois e volta pela base', () => {
    let vistos = 0
    for (const e of jogos.slice(0, 10)) {
      const quem = LADOS.flatMap((l) => POSICOES.map((p) => e.config.escalacoes[l].jogadores[p].id))
      const h = horarios(e)
      e.eventos.forEach((x, i) => {
        if (x.tipo !== 'abate' || h[i]! > fimDoTrecho(e) - 0.3) return
        const depois = [0, 0.02, 0.05, 0.1, 0.15].some((d) => montarCena(e, h[i]! + d).marcadores[quem.indexOf(x.vitimaId!)]!.morto)
        if (depois) vistos++
        else vistos -= 20
      })
    }
    expect(vistos).toBeGreaterThan(100)
  })

  it('quando o Núcleo cai, os vencedores vivos estão na base do rival', () => {
    for (const e of jogos) {
      const i = e.eventos.length - 1
      const [x, y] = localDoEvento(e, i)!
      const vivos = montarCena(e, horarios(e)[i]!).marcadores.filter((m) => m.lado === e.vencedor && !m.morto)
      const la = vivos.filter((m) => Math.hypot(m.x - x, m.y - y) <= 30)
      expect(la.length).toBeGreaterThanOrEqual(1)
      // Só falta quem caiu há pouco: a morte dura até 50 s, e ele não teria tempo de atravessar o mapa.
      for (const m of vivos.filter((v) => !la.includes(v))) {
        const { id } = e.config.escalacoes[m.lado].jogadores[m.posicao]
        const queda = e.eventos.findLastIndex((v) => v.vitimaId === id)
        expect(horarios(e)[i]! - horarios(e)[queda]!).toBeLessThan(50 / 60 + 0.2)
      }
    }
  })

  it('mesma partida e mesmo tempo, mesma cena; montar leva até 1 ms em média', () => {
    const [a, b] = [0, 0].map(() => simularPartida(config(3), { azul: ia, vermelho: ia }))
    const t0 = performance.now()
    const tempos = instantes(a!, 1)
    for (const t of tempos) montarCena(a!, t)
    expect((performance.now() - t0) / tempos.length).toBeLessThan(1)
    for (const t of instantes(a!, 20)) expect(montarCena(b!, t)).toEqual(montarCena(a!, t))
  })
})
