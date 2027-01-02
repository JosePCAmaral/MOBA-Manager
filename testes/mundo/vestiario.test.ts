import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { escalarTitulares } from '../../src/motor/escalar'
import { rendimento } from '../../src/motor/rendimento'
import { avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, type Carreira } from '../../src/mundo/carreira'
import { simularSerie } from '../../src/mundo/simularSerie'
import { configDaSerie, criarTemporada, diasDoAno, jogarDia, seriesDoDia } from '../../src/mundo/temporada'
import { criarVestiario, definirTitular, escalar, type Vestiario } from '../../src/mundo/vestiario'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'
import { definirTreinos } from '../../src/mundo/treinos'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { criarCampeao, criarJogador } from '../fabricas'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const pack = packComTorneio()
/** O t16 tem over 85 e três reservas: um quase igual no meio, um fraco no topo e outro no meio. */
const mundo = lerPack({
  ...pack,
  'jogadores.csv': `${pack['jogadores.csv']!.trimEnd()}\nquase,Quase,t16,meio,20,84,90\nfraco,Fraco,t16,topo,18,60,90\noutro,Outro,t16,meio,18,50,90\n`,
}).mundo!
const nova = (): Carreira => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 't16', semente: 'vestiario' })
const com = (v: Vestiario, id: string, parte: Partial<Vestiario['jogadores'][string]>): Vestiario =>
  ({ ...v, jogadores: { ...v.jogadores, [id]: { ...v.jogadores[id]!, ...parte } } })
const ateMinha = (c: Carreira): Carreira => (minhaSerieDeHoje(c) ? c : ateMinha(avancarDia(c, (x) => placar((x.melhorDe + 1) / 2, 0)).carreira))

describe('escalação', () => {
  it('com o vestiário neutro, a temporada é idêntica à da 3A', () => {
    const vestiario = criarVestiario(mundo)
    const jogar = (sala?: Parameters<typeof jogarDia>[4]) => {
      let t = criarTemporada(mundo, 1, 'x', [])
      for (let d = 0; d < diasDoAno(mundo); d++) t = jogarDia(mundo, t, d, simularSerie, sala)
      return t
    }
    expect(jogar({ vestiario, meuTime: 't16' })).toEqual(jogar())
  })

  it('no pack base, todo time começa com os mesmos titulares de antes', () => {
    const base = lerPack(carregarPack('packs/base')).mundo!
    const v = criarVestiario(base)
    for (const t of base.times) expect(escalar(base, v, t.id, 'pan').jogadores).toEqual(escalarTitulares(base, t.id).jogadores)
  })

  it('titular cansado perde a vaga para o reserva quase igual', () => {
    const v = criarVestiario(mundo)
    expect(escalar(mundo, v, 't16', 't1').jogadores.meio.id).toBe('t16-meio')
    const cansado = com(v, 't16-meio', { energia: -0.04 })
    const e = escalar(mundo, cansado, 't16', 't1')
    expect(e.jogadores.meio.id).toBe('quase')
    expect(e.reservas.map((j) => j.id).sort()).toEqual(['fraco', 'outro', 't16-meio'])
    expect(e.estados['t16-meio']).toMatchObject({ energia: -0.04 })
    // Cansaço não basta para dar lugar a quem é muito pior.
    expect(escalar(mundo, com(v, 't16-topo', { energia: -0.06 }), 't16', 't1').jogadores.topo.id).toBe('t16-topo')
  })

  it('a minha escolha vale mesmo com um reserva melhor, e só para o meu time', () => {
    const c = definirTitular(nova(), 'meio', 'outro')
    expect(escalar(mundo, c.vestiario, 't16', 't16').jogadores.meio.id).toBe('outro')
    expect(escalar(mundo, c.vestiario, 't16', 't1').jogadores.meio.id).toBe('t16-meio')
    expect(escalar(mundo, definirTitular(c, 'meio', null).vestiario, 't16', 't16').jogadores.meio.id).toBe('t16-meio')
  })

  it('titular escolhido que não está mais no time é ignorado', () => {
    const { vestiario } = definirTitular(nova(), 'meio', 'outro')
    const saiu = { ...mundo, jogadores: mundo.jogadores.map((j) => (j.id === 'outro' ? { ...j, timeId: 't1' } : j)) }
    expect(escalar(saiu, vestiario, 't16', 't16').jogadores.meio.id).toBe('t16-meio')
  })

  it('não dá para escalar jogador de outro time nem de outra posição', () => {
    expect(() => definirTitular(nova(), 'meio', 't1-meio')).toThrow()
    expect(() => definirTitular(nova(), 'meio', 'fraco')).toThrow()
    expect(() => definirTitular(nova(), 'meio', 'sumiu')).toThrow()
  })

  it('a minha série começa com os titulares escolhidos e o estado de cada um, sendo eu o time a ou o b', () => {
    let c = definirTitular(nova(), 'meio', 'outro')
    c = definirTreinos(c, { dias: Array.from({ length: 7 }, () => ['individual', 'folga']), rivalId: null }) // Um treino antes da série gastaria energia.
    c = ateMinha({ ...c, vestiario: com(com(c.vestiario, 'outro', { forma: 0.02 }), 't16-topo', { energia: -0.01 }) })
    const minha = minhaSerieDeHoje(c)!.serie
    const rival = minha.a === 't16' ? minha.b : minha.a
    const { escalacoes } = criarMinhaSerie(c, { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false }).serie.config
    expect(escalacoes.a).toMatchObject({ timeId: 't16', estados: { outro: { forma: 0.02 }, 't16-topo': { energia: -0.01 } } })
    expect(escalacoes.a.jogadores.meio.id).toBe('outro')
    expect(escalacoes.b.timeId).toBe(rival)
  })

  it('as séries dos outros também usam o vestiário', () => {
    const c = nova()
    const dia = Array.from({ length: 30 }, (_, i) => i).find((d) => seriesDoDia(c.temporada, d).length > 0)!
    const x = seriesDoDia(c.temporada, dia)[0]!
    const v = com(c.vestiario, `${x.serie.a}-topo`, { forma: -0.02 })
    const config = configDaSerie(mundo, c.temporada, x, { vestiario: v, meuTime: 't16' })
    expect(config.escalacoes.a.estados[`${x.serie.a}-topo`]!.forma).toBe(-0.02)
  })
})

describe('entrosamento', () => {
  it('100 aumenta o rendimento em 1%, 60 não muda e 0 reduz em 1,5%', () => {
    const valor = (entrosamento: number) => {
      const v = criarVestiario(mundo)
      const estado = escalar(mundo, { ...v, times: { ...v.times, t16: { ...v.times['t16']!, entrosamento } } }, 't16', 't1').estados['t16-meio']!
      return rendimento(criarJogador(), criarCampeao(), 'meio', estado, { minuto: 5, patch: {}, decisivo: false, variacao: 0, diferencaOuro: 0 })
    }
    expect(valor(100) / valor(60)).toBeCloseTo(1.01, 6)
    expect(valor(0) / valor(60)).toBeCloseTo(0.985, 6)
    const neutro = rendimento(criarJogador(), criarCampeao(), 'meio', { forma: 0, moral: 0, energia: 0 }, { minuto: 5, patch: {}, decisivo: false, variacao: 0, diferencaOuro: 0 })
    expect(valor(60)).toBe(neutro)
  })
})

describe('passo entre o worker e a tela', () => {
  it('leva só os jogadores que mudaram, e aplicá-lo dá a mesma carreira', () => {
    const antes = nova()
    const { jogadores } = antes.mundo
    const mudado = { ...jogadores[3]!, idade: 30 }
    const depois: Carreira = {
      ...antes, dia: 1, vestiario: com(antes.vestiario, 't1-topo', { forma: 0.01 }),
      mundo: { ...mundo, jogadores: jogadores.map((j, i) => (i === 3 ? mudado : j)), staff: [{ id: 'x', nome: 'X', timeId: '', funcao: 'olheiro', qualidade: 50 }] },
    }
    const passo = montarPasso(antes, depois, null)
    expect(passo.jogadores).toEqual([mudado])
    expect(aplicarPasso(antes, JSON.parse(JSON.stringify(passo)))).toEqual(depois)
  })

  it('sem mudança, não leva nada a mais', () => {
    const c = nova()
    expect(Object.keys(montarPasso(c, { ...c, dia: 1 }, null)).sort()).toEqual(['competicoes', 'dia', 'parada'])
  })
})

it('o vestiário tem o estado de todos e sobrevive a JSON', () => {
  const v = criarVestiario(mundo)
  expect(Object.keys(v.jogadores)).toHaveLength(mundo.jogadores.length)
  expect(Object.keys(v.times)).toHaveLength(mundo.times.length)
  expect(JSON.parse(JSON.stringify(v))).toEqual(v)
  for (const t of mundo.times) expect(Object.keys(escalar(mundo, v, t.id, 't16').jogadores).sort()).toEqual([...POSICOES].sort())
})
