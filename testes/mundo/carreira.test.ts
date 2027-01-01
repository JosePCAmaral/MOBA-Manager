import { describe, expect, it } from 'vitest'
import type { Dia } from '../../src/dia/dia'
import { criarRng, sortear } from '../../src/motor/rng'
import type { ConfigSerie } from '../../src/motor/serie'
import {
  avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, proximaSerie, registrarMinhaSerie, type Carreira, type Parada,
} from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { calcularRanking } from '../../src/mundo/ranking'
import { simularSerie } from '../../src/mundo/simularSerie'
import { configDaSerie, diasDoAno, seriesDoDia } from '../../src/mundo/temporada'
import { lerPack } from '../../src/pack/lerPack'
import { avancarDias, aplicarPasso, type Passo } from '../../src/ui/carreira/avancarDias'
import { jogarAte } from '../dia/apoio'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const MODOS = { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false } as const
/** Resultados sorteados, sem o motor. */
const rapido = (c: ConfigSerie) => (sortear(criarRng(c.semente)) < 0.5 ? placar((c.melhorDe + 1) / 2, 0) : placar(0, (c.melhorDe + 1) / 2))
const nova = (timeId = 't16', semente = 'carreira') => criarCarreira(mundo, { id: 'c1', manager: 'Zé', timeId, semente })
const jogarMinha = (c: Carreira): Dia => jogarAte(criarMinhaSerie(c, MODOS), (d) => d.fase === 'fim')

/** Avança até a condição, jogando as minhas séries. */
function seguir(c: Carreira, parar: (c: Carreira, p: Parada | null) => boolean, cada?: (c: Carreira) => Carreira): Carreira {
  for (let i = 0; i < 500; i++) {
    const { carreira, parada } = avancarDia(c, rapido)
    c = cada?.(carreira) ?? carreira
    if (parar(c, parada)) return c
    if (minhaSerieDeHoje(c)) c = registrarMinhaSerie(c, jogarMinha(c))
  }
  throw new Error('Não parou.')
}
const ateMinha = (c: Carreira) => seguir(c, (_, p) => p?.tipo === 'minhaSerie')
const ateFim = (c: Carreira) => seguir(c, (_, p) => p?.tipo === 'fimDoAno')

describe('carreira', () => {
  it('recusa um time que não existe', () => {
    expect(() => nova('nada')).toThrow('nada')
  })

  it('avançar para no dia da minha série e não passa dela sem resultado', () => {
    const inicio = nova()
    const proxima = proximaSerie(inicio)!
    expect([proxima.serie.a, proxima.serie.b]).toContain('t16')
    const c = ateMinha(inicio)
    expect(c.dia).toBe(proxima.serie.dia)
    expect(minhaSerieDeHoje(c)).toEqual(proxima)
    const { serie: _, ...endereco } = proxima
    expect(avancarDia(c, rapido)).toEqual({ carreira: c, parada: { tipo: 'minhaSerie', endereco } })
  })

  it('os outros jogos do mesmo dia acontecem quando o dia termina', () => {
    let c = ateMinha(nova())
    const dia = c.dia
    expect(seriesDoDia(c.temporada, dia).length).toBeGreaterThan(1)
    c = registrarMinhaSerie(c, jogarMinha(c))
    expect(c.dia).toBe(dia)
    c = avancarDia(c, rapido).carreira
    expect(c.dia).toBe(dia + 1)
    expect(seriesDoDia(c.temporada, dia).every((x) => x.serie.resultado)).toBe(true)
  })

  it('meu resultado entra na tabela, sendo eu o time a ou o b', () => {
    const vistos = new Set<string>()
    seguir(nova(), (_, p) => p?.tipo === 'faseEncerrada', (c) => {
      const minha = minhaSerieDeHoje(c)
      if (!minha) return c
      const eu = minha.serie.a === 't16' ? 'a' : 'b'
      const ele = eu === 'a' ? 'b' : 'a'
      vistos.add(eu)
      const d = jogarMinha(c)
      const depois = registrarMinhaSerie(c, d)
      const r = seriesDoDia(depois.temporada, c.dia).find((x) => x.serieId === minha.serieId)!.serie.resultado!
      expect(r.placar).toEqual({ [eu]: d.serie.placar.a, [ele]: d.serie.placar.b })
      expect(r.vencedor).toBe(d.serie.placar.a > d.serie.placar.b ? eu : ele)
      r.jogos.forEach((j, i) => {
        const meu = d.serie.jogos[i]!
        expect(j.abates).toEqual({ [eu]: meu.abates.a, [ele]: meu.abates.b })
        expect(j.vencedor === eu).toBe(meu.vencedor === 'a')
        expect(j.campeoes[eu]).toEqual(meu.campeoes[meu.lados.azul === 'a' ? 'azul' : 'vermelho'])
      })
      const soma = (x: Carreira, time: string, k: 'vitorias' | 'abates') =>
        x.temporada.competicoes[minha.competicaoId]!.estatisticas.jogadores[`${time}-topo`]?.[k] ?? 0
      expect(soma(depois, 't16', 'vitorias') - soma(c, 't16', 'vitorias')).toBe(d.serie.placar.a)
      expect(soma(depois, minha.serie[ele], 'vitorias') - soma(c, minha.serie[ele], 'vitorias')).toBe(d.serie.placar.b)
      return depois
    })
    expect(vistos).toEqual(new Set(['a', 'b']))
  })

  it('a minha série usa MD, Fearless, draft, semente e escolha inicial da fase', () => {
    let melhores = new Set<number>()
    for (const time of ['t8', 't16']) {
      verMinhasSeries(nova(time), (c) => {
        const minha = minhaSerieDeHoje(c)!
        const oficial = configDaSerie(c.mundo, c.temporada, minha)
        const eu = minha.serie.a === time ? 'a' : 'b'
        const { config } = criarMinhaSerie(c, MODOS).serie
        expect(config).toMatchObject({ semente: oficial.semente, melhorDe: oficial.melhorDe, decisivo: oficial.decisivo, escolheNoPrimeiro: eu })
        expect(config.mundo.regras).toEqual(oficial.mundo.regras)
        expect(config.escalacoes.a.timeId).toBe(time)
        melhores = melhores.add(config.melhorDe)
      })
    }
    expect(melhores).toEqual(new Set([1, 3, 5]))
  })
  /** Vê cada série minha até o fim do ano. As séries são decididas sem o motor. */
  function verMinhasSeries(c: Carreira, ver: (c: Carreira) => void) {
    for (let i = 0; i < 500; i++) {
      const { carreira, parada } = avancarDia(c, rapido)
      c = carreira
      if (parada?.tipo === 'fimDoAno') return
      if (parada?.tipo !== 'minhaSerie') continue
      ver(c)
      c = registrarMinhaSerie(c, jogarMinha(c))
    }
  }

  it('eliminado, avanço até o fim do ano sem travar', () => {
    // O pior time da liga: fora dos playoffs, ou eliminado neles, não há próxima série.
    const c = ateFim(nova('t1'))
    expect(c.dia).toBe(diasDoAno(mundo))
    expect(proximaSerie(c)).toBeNull()
    expect(Object.values(c.temporada.competicoes).every((x) => x.classificacao)).toBe(true)
    expect(avancarDia(c, rapido)).toEqual({ carreira: c, parada: { tipo: 'fimDoAno' } })
  })

  it('para quando acaba uma fase minha, uma etapa da minha liga ou um torneio, e só nessas', () => {
    const avisos: string[] = []
    let c = nova('t16')
    for (let fim = false; !fim;) {
      const { carreira, parada } = avancarDia(c, rapido)
      c = carreira
      if (parada?.tipo === 'faseEncerrada') avisos.push(...parada.fases.map((f) => `${f.competicaoId} ${f.faseId}`))
      if (parada?.tipo === 'minhaSerie') c = registrarMinhaSerie(c, jogarMinha(c))
      fim = parada?.tipo === 'fimDoAno'
    }
    expect(avisos.slice(0, 2)).toEqual(['l2-1 regular', 'l2-1 playoffs'])
    expect(avisos).toContain('copa mata')
    expect(avisos).toContain('final mata')
    expect(avisos.some((x) => x.startsWith('l1'))).toBe(false)
    expect(new Set(avisos).size).toBe(avisos.length)
  })

  it('virar o ano guarda os campeões e começa no dia 0 com tabelas zeradas', () => {
    expect(() => virarAno(nova())).toThrow()
    let c = nova()
    for (let ano = 1; ano <= 3; ano++) {
      const fim = ateFim(c)
      c = virarAno(fim)
      expect(c.historico).toHaveLength(ano)
      expect(c.historico.at(-1)).toEqual({
        temporada: ano,
        campeoes: Object.fromEntries(mundo.competicoes.map((x) => [x.id, fim.temporada.competicoes[x.id]!.classificacao![0]])),
      })
      expect(c).toMatchObject({ dia: 0, temporada: { numero: ano + 1 } })
      expect(c.temporada.semente).not.toBe(fim.temporada.semente)
      expect(Object.values(c.temporada.competicoes).flatMap((x) => x.fases.flatMap((f) => f.series)).some((s) => s.resultado)).toBe(false)
    }
    expect(c.anteriores.map((t) => t.numero)).toEqual([2, 3])
    expect(c.anteriores.every((t) => Object.values(t.competicoes).every((x) => Object.keys(x.estatisticas.jogadores).length === 0))).toBe(true)
    expect(calcularRanking(mundo, c.temporada).ligas[0]!.pontos).toBeGreaterThan(0)
  })

  it('avançar de uma vez ou em partes, com JSON no meio, dá a mesma carreira', () => {
    const inteira = ateFim(nova())
    const partes = seguir(nova(), (_, p) => p?.tipo === 'fimDoAno', (c) => JSON.parse(JSON.stringify(c)))
    expect(partes).toEqual(inteira)
  })

  it('registrar a mesma série duas vezes, sem terminar ou no dia errado lança erro', () => {
    const c = ateMinha(nova())
    const inicio = criarMinhaSerie(c, MODOS)
    expect(() => registrarMinhaSerie(c, inicio)).toThrow()
    const d = jogarMinha(c)
    const depois = registrarMinhaSerie(c, d)
    expect(() => registrarMinhaSerie(depois, d)).toThrow()
    expect(() => criarMinhaSerie(depois, MODOS)).toThrow()
    expect(() => registrarMinhaSerie(ateMinha(depois), d)).toThrow()
  })

  it('sem outro simulador, os outros times jogam com o motor de verdade', () => {
    let c = nova('t1')
    while (seriesDoDia(c.temporada, c.dia).length === 0) c = avancarDia(c).carreira
    const x = seriesDoDia(c.temporada, c.dia)[0]!
    const { placar: esperado } = simularSerie(configDaSerie(mundo, c.temporada, x))
    const depois = avancarDia(c).carreira
    expect(seriesDoDia(depois.temporada, c.dia)[0]!.serie.resultado!.placar).toEqual(esperado)
  })
})

describe('avançar os dias fora da tela', () => {
  const rodar = async (c: Carreira, parou: (n: number) => boolean = () => false) => {
    const passos: Passo[] = []
    await avancarDias(c, { passo: (p) => passos.push(JSON.parse(JSON.stringify(p))), parou: () => parou(passos.length), jogar: rapido })
    return passos
  }

  it('manda um passo por dia até a parada, e aplicá-los dá a mesma carreira', async () => {
    const inicio = nova()
    const passos = await rodar(inicio)
    const fim = ateMinha(inicio)
    expect(passos.map((p) => p.dia)).toEqual(Array.from({ length: fim.dia }, (_, i) => i + 1))
    expect(passos.map((p) => p.parada?.tipo ?? null)).toEqual([...Array(fim.dia - 1).fill(null), 'minhaSerie'])
    expect(passos.reduce(aplicarPasso, inicio)).toEqual(fim)
  })

  it('já no dia da minha série, só avisa', async () => {
    const c = ateMinha(nova())
    const passos = await rodar(c)
    expect(passos).toMatchObject([{ dia: c.dia, competicoes: {}, parada: { tipo: 'minhaSerie' } }])
  })

  it('o pedido para parar vale no fim do dia', async () => {
    const passos = await rodar(nova(), (n) => n === 2)
    expect(passos).toHaveLength(2)
    expect(passos[1]!.dia).toBe(2)
  })

  it('cada passo leva só as competições que mudaram', async () => {
    const c = ateMinha(nova())
    const passos = await rodar(registrarMinhaSerie(c, jogarMinha(c)))
    expect(passos.every((p) => Object.keys(p.competicoes).length < mundo.competicoes.length)).toBe(true)
  })
})
