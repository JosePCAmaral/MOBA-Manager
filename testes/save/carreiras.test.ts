import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Dia } from '../../src/dia/dia'
import { CARREIRA, DIA } from '../../src/motor/constantes'
import type { ConfigSerie } from '../../src/motor/serie'
import { avancarDia, criarCarreira, criarMinhaSerie, minhaSerieDeHoje, registrarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { minhaFase, tabelaDaFase } from '../../src/mundo/consultas'
import { criarMercado } from '../../src/mundo/contratos'
import { virarSemana } from '../../src/mundo/semana'
import { diasDoAno, semanaAbsoluta } from '../../src/mundo/temporada'
import { criarVestiario } from '../../src/mundo/vestiario'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco, type Banco } from '../../src/save/banco'
import { MIGRACOES } from '../../src/save/formato'
import { criarCarreiras, type Carreiras, type ResumoCarreira } from '../../src/save/carreiras'
import { jogarAte } from '../dia/apoio'
import { placar } from '../mundo/apoio'
import { packComTorneio } from '../pack/packTeste'

const mundo = lerPack(packComTorneio()).mundo!
const MODOS = { modoDraft: 'jogado', modoPartida: 'jogada', estilo: 'medio', relogio: false } as const
const rapido = (c: ConfigSerie) => placar((c.melhorDe + 1) / 2, 0)
const nova = (timeId = 't16') => criarCarreira(mundo, { id: `id-${timeId}`, manager: `Manager ${timeId}`, timeId, semente: `s-${timeId}` })
/** As versões 1 e 2 não tinham vestiário: todos abrem neutros, com os campeões conhecidos usados por último hoje e sem o over do começo do ano. O dinheiro e os contratos nascem ao abrir. */
const deAntesDoVestiario = (c: Carreira): Carreira => {
  const { overNoComeco: _, ...neutro } = criarVestiario(c.mundo)
  return { ...c, mercado: criarMercado(c.mundo, c.semente, c.temporada.numero), vestiario: { ...neutro, jogadores: Object.fromEntries(c.mundo.jogadores.map((j) =>
    [j.id, { ...neutro.jogadores[j.id]!, usos: Object.fromEntries(Object.keys(j.maestrias).map((id) => [id, semanaAbsoluta(c)])) }])) } }
}
/** Antes da versão 6 não havia jogadores livres criados pelo jogo. */
const semLivres = <T extends Pick<Carreira, 'mundo'>>(c: T): T => ({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((j) => j.timeId !== '') } })
const avancar = (c: Carreira) => avancarDia(c, rapido).carreira
const ateMinha = (c: Carreira): Carreira => {
  const { carreira, parada } = avancarDia(c, rapido)
  return parada?.tipo === 'minhaSerie' ? carreira : ateMinha(carreira)
}
const noMeio = (c: Carreira): Dia => jogarAte(criarMinhaSerie(c, MODOS), (d) => d.fase === 'partida')
const terminada = (c: Carreira): Dia => jogarAte(criarMinhaSerie(c, { ...MODOS, modoDraft: 'simulado', modoPartida: 'direta' }), (d) => d.fase === 'fim')

let fabrica: IDBFactory
let banco: Banco
let carreiras: Carreiras
/** Outra aba, ou o jogo reaberto: mesmo banco, sem memória do que esta já abriu. */
const outra = (extra = {}) => criarCarreiras({ banco: criarBanco(fabrica), ...extra })
const abrir = async (vaga: number, x = outra()) => {
  const r = await x.abrir(vaga)
  if (!r.ok) throw new Error(r.motivo)
  return r
}
const tudo = () => banco.transacao('readonly', async (l) => ({ chaves: await l.chaves(), valores: await l.todos() }))
const mudar = (chave: string, valor: unknown) => banco.transacao('readwrite', async (l) => { await l.por(chave, valor) })

/** O que a lista mostra agora em uma vaga. */
const vista = async (x: Carreiras, vaga: number) => (await x.listar()).find((r) => r.vaga === vaga)?.revisao ?? null

beforeEach(() => {
  fabrica = new IDBFactory()
  banco = criarBanco(fabrica)
  carreiras = outra()
})
afterEach(() => vi.restoreAllMocks())

describe('carreiras salvas', () => {
  it('sem nada salvo, a lista é vazia e abrir explica', async () => {
    expect(await carreiras.listar()).toEqual([])
    expect(await carreiras.abrir(1)).toMatchObject({ ok: false })
  })

  it('três carreiras não se misturam, e apagar uma não toca nas outras', async () => {
    const lista = ['t1', 't8', 't16'].map((t) => nova(t))
    lista[1] = avancar(lista[1]!)
    for (const [i, c] of lista.entries()) expect(await carreiras.guardar(i + 1, c)).toBe('ok')
    for (const [i, c] of lista.entries()) expect(await abrir(i + 1)).toMatchObject({ carreira: c, serie: null, aviso: null })
    expect(await outra().listar()).toMatchObject(lista.map((c, i) => ({
      vaga: i + 1, manager: c.manager, time: mundo.times.find((t) => t.id === c.timeId), temporada: 1, dia: c.dia, revisao: i + 1,
    })))
    expect(await carreiras.apagar(2, await vista(carreiras, 2))).toBe('ok')
    expect((await carreiras.listar()).map((r) => r.vaga)).toEqual([1, 3])
    expect((await abrir(3)).carreira).toEqual(lista[2])
    expect((await tudo()).chaves.some((k) => k.startsWith('2:'))).toBe(false)
    expect(await carreiras.guardar(2, nova('t3'))).toBe('ok')
  })

  it('a lista traz a disputa do time: o lugar e a campanha só depois do primeiro jogo, e nada em resumos antigos', async () => {
    let c = nova()
    await carreiras.guardar(1, c)
    const { competicaoId, faseId } = minhaFase(c)!
    const competicao = mundo.competicoes.find((x) => x.id === competicaoId)!
    const nomes = { competicao: competicao.nome, fase: competicao.fases.find((f) => f.id === faseId)!.nome }
    expect((await carreiras.listar())[0]!.disputa).toEqual({ ...nomes, campanha: null })

    const minha = () => tabelaDaFase(c.mundo, c.temporada, { competicaoId, faseId })!.find((g) => g.some((l) => l.timeId === c.timeId))!
    const linha = () => minha().find((l) => l.timeId === c.timeId)!
    while (linha().vitorias + linha().derrotas === 0) {
      c = ateMinha(c)
      c = registrarMinhaSerie(c, terminada(c))
    }
    await carreiras.guardar(1, c)
    expect((await carreiras.listar())[0]!.disputa).toEqual({ ...nomes, campanha: { lugar: minha().findIndex((l) => l.timeId === c.timeId) + 1, vitorias: linha().vitorias, derrotas: linha().derrotas } })

    const { disputa: _, ...antigo } = (await banco.transacao('readonly', (l) => l.ler('1:resumo'))) as ResumoCarreira
    await mudar('1:resumo', antigo)
    expect((await outra().listar())[0]!.disputa ?? null).toBeNull()
  })

  it('renomear troca o nome na lista, na carreira e no estado anterior, e a série de hoje continua', async () => {
    const c = ateMinha(nova())
    const meio = noMeio(c)
    for (const x of [nova(), c]) await carreiras.guardar(1, x)
    await carreiras.guardarSerie(1, meio)
    expect(await carreiras.renomear(1, await vista(carreiras, 1), 'Ana')).toBe('ok')
    expect((await outra().listar())[0]!.manager).toBe('Ana')
    expect(await abrir(1)).toMatchObject({ carreira: { ...c, manager: 'Ana' }, serie: meio, aviso: null })
    const atual = ((await banco.transacao('readonly', (l) => l.ler('1:resumo'))) as { atual: number }).atual
    await mudar(`1:${atual}`, null)
    expect((await abrir(1)).carreira.manager).toBe('Ana')
  })

  it('renomear não toca em uma vaga que mudou, e a aba que a tinha aberta não grava por cima', async () => {
    await carreiras.guardar(1, nova())
    const antiga = await vista(carreiras, 1)
    const b = outra()
    expect(await b.renomear(1, antiga, 'Ana')).toBe('ok')
    expect(await b.renomear(1, antiga, 'Bia')).toBe('outraAba')
    expect(await b.renomear(2, null, 'Bia')).toBe('outraAba')
    expect(await carreiras.guardar(1, avancar(nova()))).toBe('outraAba')
    expect((await outra().listar()).map((r) => r.manager)).toEqual(['Ana'])
  })

  it('com o ano terminado, a lista mostra o último dia dele, e não uma semana que não existe', async () => {
    await carreiras.guardar(1, { ...nova(), dia: diasDoAno(mundo) })
    expect((await carreiras.listar())[0]!.dia).toBe(diasDoAno(mundo) - 1)
  })

  it('estado atual estragado: abre o anterior, avisa, e guardar de novo conserta', async () => {
    const [c1, c2, c3] = [nova(), avancar(nova()), avancar(avancar(nova()))]
    for (const c of [c1, c2]) await carreiras.guardar(1, c)
    for (const estrago of [null, {}, 'x', { ...c2, temporada: {} }, { ...c2, timeId: 'sumiu' }, { ...c2, mundo: { ...mundo, jogadores: [] } }]) {
      const { chaves, valores } = await tudo()
      const atual = chaves.find((_, i) => (valores[i] as Carreira)?.dia === c2.dia && (valores[i] as Carreira).mundo)!
      await mudar(atual, estrago)
      const x = outra()
      const r = await abrir(1, x)
      expect(r.carreira).toEqual(c1)
      expect(r.aviso).toMatch(/anterior/)
      expect(await x.guardar(1, c3)).toBe('ok')
      expect(await abrir(1)).toMatchObject({ carreira: c3, aviso: null })
      // Deixa tudo como no começo da volta.
      await x.guardar(1, c1)
      await x.guardar(1, c2)
    }
  })

  it('os dois estados estragados: não abre, não apaga e ainda exporta', async () => {
    await carreiras.guardar(1, nova())
    await carreiras.guardar(1, avancar(nova()))
    for (const k of ['1:0', '1:1']) await mudar(k, { versao: 1, resto: 'x' })
    const antes = await tudo()
    const r = await outra().abrir(1)
    expect(r).toMatchObject({ ok: false, motivo: expect.stringMatching(/continua guardada/) })
    expect(await tudo()).toEqual(antes)
    expect((await outra().exportar(1)).size).toBeGreaterThan(10)
  })

  it('versão antiga passa pelas migrações, uma a uma', async () => {
    const c = deAntesDoVestiario(nova())
    await carreiras.guardar(1, c)
    const { manager, ...resto } = semLivres(c)
    await mudar('1:0', { ...resto, versao: -1, nome: manager })
    const r = await abrir(1, outra({ migracoes: {
      [-1]: (x: { nome: string }) => { const { nome, ...y } = x; return { ...y, versao: 0, tecnico: nome } },
      0: (x: { tecnico: string }) => { const { tecnico, ...y } = x; return { ...y, versao: 1, manager: tecnico } },
      ...MIGRACOES,
    } }))
    expect(r).toMatchObject({ carreira: c, aviso: null })
  })

  it('versão mais nova que o jogo: não abre, não apaga e explica, mesmo havendo uma anterior', async () => {
    await carreiras.guardar(1, nova())
    await carreiras.guardar(1, avancar(nova()))
    await mudar('1:1', { ...avancar(nova()), versao: CARREIRA.versaoSave + 1 })
    const antes = await tudo()
    expect(await outra().abrir(1)).toMatchObject({ ok: false, motivo: expect.stringMatching(/versão mais nova/) })
    expect(await tudo()).toEqual(antes)
  })

  it('pede armazenamento permanente só ao criar', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persist } })
    await carreiras.guardar(1, nova())
    await carreiras.guardar(1, avancar(nova()))
    expect(persist).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})

describe('minha série salva', () => {
  it('continua do mesmo ponto em cada ação', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    let d = criarMinhaSerie(c, MODOS)
    for (const parar of ['draft', 'partida', 'resultado', 'fim']) {
      d = jogarAte(d, (x) => x.fase === parar || x.fase === 'fim')
      expect(await carreiras.guardarSerie(1, d)).toBe('ok')
      const r = await abrir(1)
      expect(r).toMatchObject({ carreira: c, aviso: null })
      expect(r.serie).toEqual(d)
      carreiras = outra()
      await abrir(1, carreiras)
    }
  })

  it('guardar o resultado apaga a série; guardar a carreira antes disso, não', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    const d = terminada(c)
    await carreiras.guardarSerie(1, d)
    await carreiras.guardar(1, c)
    expect((await abrir(1)).serie).toEqual(d)
    await abrir(1, carreiras)
    await carreiras.guardar(1, registrarMinhaSerie(c, d))
    expect((await abrir(1)).serie).toBeNull()
    expect((await tudo()).chaves).not.toContain('1:serie')
  })

  it('de outra versão do motor, ou que não dá para refazer: a carreira abre no dia da série, e ela recomeça', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, noMeio(c))
    const { chaves, valores } = await tudo()
    const boa = valores[chaves.indexOf('1:serie')] as { versao: number; acoes: unknown[]; preparo: object }
    for (const ruim of [
      { ...boa, versao: DIA.versaoSave - 1 }, { ...boa, acoes: [...boa.acoes, { tipo: 'campeao', id: 'sumiu' }] },
      { ...boa, preparo: { ...boa.preparo, semente: 'de outro dia' } }, { versao: DIA.versaoSave }, null,
    ]) {
      await mudar('1:serie', ruim)
      expect(await abrir(1)).toMatchObject({ carreira: c, serie: null, aviso: expect.stringMatching(/recomeça/) })
    }
  })

  it('guardar nulo descarta a série', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, noMeio(c))
    await carreiras.guardarSerie(1, null)
    expect(await abrir(1)).toMatchObject({ serie: null, aviso: null })
  })
})

describe('duas abas', () => {
  it('a mais antiga recebe outraAba e não grava, nem a carreira nem a série', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    const b = outra()
    await abrir(1, b)
    const d = noMeio(c)
    expect(await b.guardarSerie(1, d)).toBe('ok')
    expect(await carreiras.guardar(1, nova())).toBe('outraAba')
    expect(await carreiras.guardarSerie(1, null)).toBe('outraAba')
    expect(await abrir(1)).toMatchObject({ carreira: c, serie: d })
    // Abrir de novo devolve o controle.
    await abrir(1, carreiras)
    expect(await carreiras.guardar(1, c)).toBe('ok')
    expect(await b.guardar(1, c)).toBe('outraAba')
  })

  it('carreira apagada ou trocada em uma aba não volta pela outra', async () => {
    await carreiras.guardar(1, nova())
    const b = outra()
    await b.apagar(1, await vista(b, 1))
    expect(await carreiras.guardar(1, avancar(nova()))).toBe('outraAba')
    expect(await b.listar()).toEqual([])
    await b.guardar(1, nova('t2'))
    expect(await carreiras.guardar(1, avancar(nova()))).toBe('outraAba')
    expect((await abrir(1)).carreira.timeId).toBe('t2')
  })

  it('apagar e importar não tocam em uma vaga que mudou depois de listada', async () => {
    const b = outra()
    await b.guardar(2, nova('t2'))
    const arquivo = await b.exportar(2)
    const vazia = await vista(b, 1)
    await carreiras.guardar(1, nova())
    expect(await b.importar(1, arquivo, vazia)).toMatchObject({ ok: false, motivo: expect.stringMatching(/mudou em outra aba/) })
    const antiga = await vista(b, 1)
    await carreiras.guardar(1, avancar(nova()))
    expect(await b.apagar(1, antiga)).toBe('outraAba')
    expect(await b.importar(1, arquivo, antiga)).toMatchObject({ ok: false })
    expect((await abrir(1)).carreira).toEqual(avancar(nova()))
    expect(await b.apagar(1, await vista(b, 1))).toBe('ok')
  })

  it('não cria uma carreira por cima de outra que não foi aberta', async () => {
    await carreiras.guardar(1, nova())
    expect(await outra().guardar(1, nova('t2'))).toBe('outraAba')
  })

  it('uma carreira de antes da staff abre, com a staff vazia', async () => {
    const c = deAntesDoVestiario(nova())
    await carreiras.guardar(1, c)
    const { staff: _, ...antigo } = semLivres(c).mundo
    await mudar('1:0', { ...c, versao: 1, mundo: antigo })
    expect((await abrir(1)).carreira).toEqual(c)
  })

  it('uma carreira da versão 2, no meio do ano, abre, avança um mês e mantém os resultados', async () => {
    const mes = (c: Carreira) => {
      for (let i = 0; i < 28; i++) {
        if (minhaSerieDeHoje(c)) c = registrarMinhaSerie(c, terminada(c))
        c = avancar(c)
      }
      return c
    }
    const jogada = ateMinha(nova())
    const meio = deAntesDoVestiario(jogada)
    await carreiras.guardar(1, meio)
    await carreiras.guardarSerie(1, noMeio(meio))
    const { vestiario: _, ...resto } = meio
    const { patchSemanas: __, ...antigo } = semLivres(meio).mundo
    await mudar('1:0', { ...resto, versao: 2, mundo: antigo })
    const r = await abrir(1)
    expect(r.carreira).toEqual(meio)
    // A série que estava aberta continua de onde parou.
    expect(r).toMatchObject({ aviso: null, serie: { fase: 'partida' } })
    expect(mes(r.carreira)).toEqual(mes(meio))
  })

  it('uma carreira da versão 2 com mais de 8 semanas não perde maestria ao abrir', async () => {
    const c: Carreira = { ...nova(), dia: 70, temporada: { ...nova().temporada, numero: 3 } }
    const passar = MIGRACOES[2] as unknown as (x: Carreira) => Carreira
    const migrada = { ...passar({ ...c, versao: 2 }), vestiario: { ...passar({ ...c, versao: 2 }).vestiario, sessoesFeitas: {} } }
    const antes = new Map(migrada.mundo.jogadores.map((j) => [j.id, j.maestrias]))
    const depois = virarSemana({ ...migrada, dia: 77 })
    for (const j of depois.mundo.jogadores) for (const [id, m] of Object.entries(antes.get(j.id)!)) expect(j.maestrias[id]!).toBeGreaterThanOrEqual(m)
  })

  /** Como a versão 3 guardava: sem dinheiro, base, aposentados nem as colunas novas das planilhas. */
  const comoNaVersao3 = (c: Carreira) => {
    const { mercado: _, base: _b, aposentados: _a, proximoId: _p, vestiario: { sessoesFeitas: _s, ...vestiario }, mundo: { nicks: _n, competicoesDaBase: _c, regras: { estrangeiros: _e, ...regras }, jogadores, ...m }, ...resto } = c
    return { ...resto, versao: 3, vestiario: { ...vestiario, planoTreinos: { quantidade: 'tecnico', rivalId: null } }, mundo: { ...m, regras, jogadores: jogadores.filter((j) => j.timeId !== '').map(({ regiaoId: _r, ...j }) => j) } }
  }

  it('carreira da versão 5 no meio do ano abre com o plano de treinos parecido, os profissionais na soloQ e jogadores livres', async () => {
    const c = Array.from({ length: 9 }).reduce<Carreira>((x) => (minhaSerieDeHoje(x) ? avancar(registrarMinhaSerie(x, terminada(x))) : avancar(x)), nova())
    const antiga = (quantidade: 'tecnico' | 0 | 2) => {
      const { sessoesFeitas: _, ...vestiario } = c.vestiario
      const { profissionais: __, ...base } = c.base!
      return { ...semLivres(c), versao: 5, base, vestiario: { ...vestiario, planoTreinos: { quantidade, rivalId: 't1' }, treinos: [{ dia: 8, rivalId: 't1', placar: [2, 0], campeoes: [] }] } }
    }
    await carreiras.guardar(1, c)
    const ler = async (quantidade: 'tecnico' | 0 | 2) => {
      await mudar('1:0', antiga(quantidade))
      return (await abrir(1)).carreira
    }
    const lida = await ler(2)
    expect(lida.vestiario).toMatchObject({ planoTreinos: { dias: null, rivalId: 't1' }, sessoesFeitas: {}, treinos: [{ dia: 8, periodo: 1, rivalId: 't1' }] })
    expect(Object.keys(lida.base!.profissionais!).length).toBeGreaterThan(20)
    for (const regiao of new Set(lida.mundo.ligas.map((l) => l.regiaoId))) expect(lida.mundo.jogadores.filter((j) => j.timeId === '' && j.regiaoId === regiao)).toHaveLength(10)
    expect(new Set(lida.mundo.jogadores.map((j) => j.id)).size).toBe(lida.mundo.jogadores.length)
    expect(avancar(lida).dia).toBe(c.dia + 1)
    // Quem não queria treinar contra ninguém continua sem treinar.
    expect((await ler(0)).vestiario.planoTreinos.dias).toEqual(Array.from({ length: 7 }, () => ['individual', 'individual']))
  })

  it('carreira da versão 3 no meio de uma série abre e a série continua igual', async () => {
    const c = ateMinha(nova())
    const d = noMeio(c)
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, d)
    await mudar('1:0', comoNaVersao3(c))
    const r = await abrir(1)
    expect(r.aviso).toBeNull()
    expect(r.serie!.serie).toEqual(d.serie)
    expect(r.carreira).toEqual({ ...c, mercado: criarMercado(c.mundo, c.semente, 1), vestiario: { ...c.vestiario, sessoesFeitas: {} } })
    // O resultado da série e os dias seguintes não mudam.
    const fim = jogarAte(r.serie!, (x) => x.fase === 'fim')
    expect(avancar(registrarMinhaSerie(r.carreira, fim)).temporada).toEqual(avancar(registrarMinhaSerie(c, jogarAte(d, (x) => x.fase === 'fim'))).temporada)
  })

  it('abrir a mesma carreira antiga duas vezes cria os mesmos contratos', async () => {
    const c = avancar(nova())
    await carreiras.guardar(1, c)
    await mudar('1:0', comoNaVersao3(c))
    const [x, y] = [await abrir(1), await abrir(1)]
    expect(Object.keys(x.carreira.mercado.contratos)).toHaveLength(mundo.jogadores.length)
    expect(x.carreira.mercado).toEqual(y.carreira.mercado)
  })

  it('a passagem guarda os nomes e as competições da base de quem já os tinha', () => {
    const c = nova()
    const passar = MIGRACOES[3] as unknown as (x: unknown) => Carreira
    const comNicks = { ...c, versao: 3, mundo: { ...c.mundo, nicks: ['Pipoca'], regras: { ...c.mundo.regras, estrangeiros: 4 } } }
    expect(passar(comNicks).mundo).toEqual(comNicks.mundo)
  })

  it('uma carreira sem o contrato de um jogador não abre', async () => {
    const c = nova()
    await carreiras.guardar(1, c)
    const { 't1-topo': _, ...contratos } = c.mercado.contratos
    await mudar('1:0', { ...c, mercado: { ...c.mercado, contratos } })
    expect(await outra().abrir(1)).toMatchObject({ ok: false })
  })

  it('uma carreira sem o estado de um jogador não abre', async () => {
    const c = nova()
    await carreiras.guardar(1, c)
    const { 't1-topo': _, ...jogadores } = c.vestiario.jogadores
    await mudar('1:0', { ...c, vestiario: { ...c.vestiario, jogadores } })
    expect(await outra().abrir(1)).toMatchObject({ ok: false })
  })

  it('gravações seguidas sem esperar valem na ordem', async () => {
    const c = nova()
    const lista = [c, avancar(c), avancar(avancar(c))]
    expect(await Promise.all(lista.map((x) => carreiras.guardar(1, x)))).toEqual(['ok', 'ok', 'ok'])
    expect((await abrir(1)).carreira).toEqual(lista[2])
  })
})

describe('sem espaço e falhas', () => {
  it('sem espaço: devolve cheio e o que estava guardado continua inteiro', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, noMeio(c))
    const antes = await tudo()
    const original = IDBObjectStore.prototype.put
    for (const falhaNa of [1, 2, 3]) {
      let n = 0
      const espiao = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...a) {
        if (++n === falhaNa) throw new DOMException('cheio', 'QuotaExceededError')
        return original.apply(this, a as never)
      })
      expect(await carreiras.guardar(1, registrarMinhaSerie(c, terminada(c)))).toBe('cheio')
      espiao.mockRestore()
      expect(await tudo()).toEqual(antes)
    }
    // Com espaço de novo, a mesma aba consegue gravar.
    expect(await carreiras.guardar(1, c)).toBe('ok')
  })

  it('conexão perdida: abre outra e termina o pedido', async () => {
    await carreiras.guardar(1, nova())
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => { throw new DOMException('perdida', 'UnknownError') })
    expect(await carreiras.guardar(1, avancar(nova()))).toBe('ok')
  })

  it('uma falha não prende as gravações seguintes', async () => {
    const espiao = vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(() => { throw new DOMException('perdida', 'UnknownError') })
    await expect(carreiras.guardar(1, nova())).rejects.toThrow()
    espiao.mockRestore()
    expect(await carreiras.guardar(1, nova())).toBe('ok')
  })
})

describe('exportar e importar', () => {
  it('devolve a mesma carreira, com a série em andamento, em outro aparelho e em outra vaga', async () => {
    const c = ateMinha(nova())
    const d = noMeio(c)
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, d)
    const arquivo = await carreiras.exportar(1)
    fabrica = new IDBFactory()
    const longe = outra()
    expect(await longe.importar(3, arquivo, null)).toEqual({ ok: true })
    const r = await abrir(3)
    expect(r).toMatchObject({ carreira: JSON.parse(JSON.stringify(c)), aviso: null })
    expect(r.serie!.partida!.minuto).toBe(d.partida!.minuto)
    // Quem importou já pode gravar.
    expect(await longe.guardar(3, c)).toBe('ok')
  })

  it('importar por cima troca tudo, e outra aba com a carreira antiga não grava mais', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    await carreiras.guardarSerie(1, noMeio(c))
    const b = outra()
    await b.guardar(2, nova('t2'))
    expect(await b.importar(1, await b.exportar(2), await vista(b, 1))).toEqual({ ok: true })
    expect((await abrir(1)).carreira.timeId).toBe('t2')
    expect((await tudo()).chaves.filter((k) => k.startsWith('1:'))).toEqual(['1:0', '1:resumo'])
    expect(await carreiras.guardar(1, c)).toBe('outraAba')
  })

  it('arquivo que não é uma carreira, ou de versão mais nova: explica e não muda nada', async () => {
    await carreiras.guardar(1, nova())
    const antes = await tudo()
    const bom = JSON.parse(await (await carreiras.exportar(1)).text())
    const ruins = [
      '', 'olá', 'null', '[]', '{}', JSON.stringify({ ...bom, tipo: 'outra coisa' }), JSON.stringify({ ...bom, carreira: null }),
      JSON.stringify({ ...bom, carreira: { ...bom.carreira, temporada: null } }),
      JSON.stringify({ ...bom, carreira: { ...bom.carreira, dia: 'x' } }),
      JSON.stringify({ ...bom, carreira: { ...bom.carreira, versao: 99 } }),
    ]
    for (const texto of ruins) {
      const r = await carreiras.importar(1, new Blob([texto]), await vista(carreiras, 1))
      expect(r, texto.slice(0, 40)).toMatchObject({ ok: false, motivo: expect.any(String) })
    }
    expect(await carreiras.importar(1, new Blob([ruins.at(-1)!]), await vista(carreiras, 1))).toMatchObject({ motivo: expect.stringMatching(/versão mais nova/) })
    expect(await tudo()).toEqual(antes)
  })

  it('com o último estado estragado, exporta o anterior, mesmo sem abrir antes', async () => {
    const c = nova()
    await carreiras.guardar(1, c)
    await carreiras.guardar(1, avancar(c))
    await mudar('1:1', { versao: 1 })
    const longe = outra()
    expect(await longe.importar(2, await outra().exportar(1), null)).toEqual({ ok: true })
    expect((await abrir(2)).carreira).toEqual(JSON.parse(JSON.stringify(c)))
  })

  it('exportar uma vaga vazia lança erro', async () => {
    await expect(carreiras.exportar(2)).rejects.toThrow()
  })
})
