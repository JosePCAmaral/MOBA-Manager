import { beforeAll, describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { MERCADO } from '../../src/motor/constantes'
import { calcularOver } from '../../src/motor/jogador'
import { regrasDaLiga } from '../../src/motor/regras'
import { avancarDia, criarCarreira, type Carreira, type Parada } from '../../src/mundo/carreira'
import { gastoAnual } from '../../src/mundo/contratos'
import { quemSobra } from '../../src/mundo/base'
import { negociarDaIA, porAVenda, responderProposta } from '../../src/mundo/mercadoDaIA'
import { naoRenovar, renovar, salarioPedido } from '../../src/mundo/negociar'
import { virarSemana } from '../../src/mundo/semana'
import { diasDoAno, semanaAbsoluta } from '../../src/mundo/temporada'
import { escalarNaCarreira, estadoNeutro } from '../../src/mundo/vestiario'
import { balancoDoAno, virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import type { Jogador } from '../../src/tipos'
import { aplicarPasso, montarPasso } from '../../src/ui/carreira/avancarDias'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const jogar = (x: { melhorDe: number }) => placar((x.melhorDe + 1) / 2, 0)
const nova = (dia = 0, timeId = 'gra'): Carreira => ({ ...criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente: 'ia' }), dia })
const cuidando = (c: Carreira): Carreira => ({ ...c, mercado: { ...c.mercado, cuido: true } })
const elenco = (c: Carreira, timeId = c.timeId) => c.mundo.jogadores.filter((j) => j.timeId === timeId)
const DOMINGO_DE_JANELA = 41 * 7

/** Um ano inteiro em que o meu time também joga no automático. */
function jogarAno(c: Carreira): { fim: Carreira; diasDeParada: number[] } {
  const diasDeParada: number[] = []
  for (let n = 0; c.dia < diasDoAno(c.mundo); n++) {
    if (n > 1000) throw new Error('O ano não anda.')
    const r = avancarDia(c, jogar)
    if (r.parada) diasDeParada.push(r.carreira.dia)
    // A minha série: o outro time vence, sem draft nem mapa.
    c = r.parada?.tipo === 'minhaSerie' ? pularMinha(r.carreira, r.parada.endereco.serieId) : r.carreira
  }
  return { fim: c, diasDeParada }
}
function pularMinha(c: Carreira, serieId: string): Carreira {
  const competicoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, {
    ...x, fases: x.fases.map((f) => ({ ...f, series: f.series.map((s) => (s.id === serieId && s.dia === c.dia && (s.a === c.timeId || s.b === c.timeId) ? { ...s, resultado: placar(s.a === c.timeId ? 0 : 3, s.a === c.timeId ? 3 : 0) } : s)) })),
  }]))
  return { ...c, temporada: { ...c.temporada, competicoes } }
}

describe('três anos de mercado', () => {
  const inicio = nova()
  const anos: Carreira[] = []
  const aberturas: boolean[] = []
  const saidas: boolean[] = []
  let previstas = 0
  let movimentos = 0
  beforeAll(() => {
    let c = inicio
    for (let n = 0; n < 3; n++) {
      const r = jogarAno(c)
      movimentos += r.fim.mercado.movimentos.length
      aberturas.push(r.diasDeParada.includes(39 * 7))
      const previsto = balancoDoAno(r.fim)
      c = virarAno(r.fim)
      const ficaram = new Set(elenco(c).map((j) => j.id))
      saidas.push(previsto.sairam.filter((m) => m.naVirada).every((m) => !ficaram.has(m.jogadorId)) && previsto.renovam.every((m) => ficaram.has(m.jogadorId) && c.mercado.contratos[m.jogadorId]!.fim === m.fim))
      previstas += previsto.sairam.filter((m) => m.naVirada).length + previsto.renovam.length
      anos.push(r.fim, c)
    }
  }, 120_000)

  it('nenhum time tem caixa negativo, folha acima do limite, mais de 10 jogadores ou posição vazia', () => {
    for (const c of anos) {
      for (const t of mundo.times) {
        expect(c.mercado.caixa[t.id]!, `caixa de ${t.nome}`).toBeGreaterThanOrEqual(0)
        expect(gastoAnual(c, t.id) / t.orcamento, `folha de ${t.nome}`).toBeLessThanOrEqual(MERCADO.folhaMaxima + 1e-6)
        expect(elenco(c, t.id).length, t.nome).toBeLessThanOrEqual(10)
        expect(() => escalarNaCarreira(c, t.id)).not.toThrow()
      }
    }
  })

  it('nenhum time passa do limite de estrangeiros da sua liga', () => {
    for (const t of mundo.times) {
      const liga = mundo.ligas.find((l) => l.id === t.ligaId)!
      for (const c of anos) expect(elenco(c, t.id).filter((j) => j.regiaoId !== liga.regiaoId).length, t.nome).toBeLessThanOrEqual(Math.max(regrasDaLiga(mundo, liga.id).estrangeiros, elenco(inicio, t.id).filter((j) => j.regiaoId !== liga.regiaoId).length))
    }
  })

  it('ninguém aparece em dois times nem com dois contratos', () => {
    for (const c of anos) {
      const ids = [...c.mundo.jogadores, ...c.base!.jovens].map((j) => j.id)
      expect(new Set(ids).size).toBe(ids.length)
      const comTime = new Set(c.mundo.jogadores.filter((j) => j.timeId !== '').map((j) => j.id))
      for (const id of comTime) expect(c.mercado.contratos[id], id).toBeDefined()
      for (const j of c.mundo.jogadores) if (j.timeId === '') expect(c.mercado.contratos[j.id], j.nick).toBeUndefined()
    }
  })

  it('o resumo do fim do ano acerta quem sai e quem renova no meu time', () => {
    expect(saidas).toEqual([true, true, true])
    expect(previstas).toBeGreaterThan(3)
  })

  it('há transferências, e a pré-temporada avisa quando abre', () => {
    expect(movimentos).toBeGreaterThan(20)
    // No fim de uma fase, o aviso da fase vem na frente: o dia para do mesmo jeito, e o Início mostra a janela.
    expect(aberturas).toEqual([true, true, true])
  })
})

it('a janela mais longa para o avanço no dia em que abre', () => {
  const c = criarCarreira(lerPack(packComTorneio()).mundo!, { id: 'c', manager: 'Zé', timeId: 't16', semente: 'ia' })
  const semFases = { ...c, dia: 12 * 7 - 1, mundo: { ...c.mundo, competicoes: [] } }
  expect(avancarDia(semFases, jogar).parada).toEqual({ tipo: 'janelaAbriu' })
})

describe('os outros times', () => {
  it('fora da janela, nenhum jogador muda de time', () => {
    const c = nova(5 * 7)
    const times = (x: Carreira) => Object.fromEntries(x.mundo.jogadores.map((j) => [j.id, j.timeId]))
    expect(times(negociarDaIA(c))).toEqual(times(c))
  })

  it('cada time faz até um negócio por domingo e dois por janela, e o passo do dia leva tudo', () => {
    let c = nova(DOMINGO_DE_JANELA)
    for (let n = 0; n < 5; n++) {
      const antes = c
      c = virarSemana(c)
      for (const [timeId, x] of Object.entries(c.mercado.negocios ?? {})) {
        expect(x - (antes.mercado.negocios?.[timeId] ?? 0)).toBeLessThanOrEqual(1)
        expect(x).toBeLessThanOrEqual(2)
      }
      expect(aplicarPasso(antes, JSON.parse(JSON.stringify(montarPasso(antes, c, null))))).toEqual(JSON.parse(JSON.stringify(c)))
      c = { ...c, dia: c.dia + 7 }
    }
  })
})

describe('a direção do meu time', () => {
  /** O meu titular do meio fica fraco, e o time tem dinheiro. */
  const precisando = (cuido: boolean): Carreira => {
    const c = nova(DOMINGO_DE_JANELA)
    const meio = escalarNaCarreira(c, 'gra').jogadores.meio.id
    return {
      ...c, mercado: { ...c.mercado, cuido, caixa: { ...c.mercado.caixa, gra: 5e7 } },
      mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === meio || (j.timeId === 'gra' && j.posicao === 'meio') ? { ...j, atributos: Object.fromEntries(Object.keys(j.atributos).map((a) => [a, 50])) as typeof j.atributos } : j)) },
    }
  }
  const over = (c: Carreira) => calcularOver(escalarNaCarreira(c, 'gra').jogadores.meio)

  it('contrata enquanto eu não cuido das contratações, e para quando eu cuido', () => {
    const sozinha = negociarDaIA(precisando(false))
    expect(over(sozinha)).toBeGreaterThanOrEqual(53)
    expect(elenco(sozinha).length).toBe(elenco(precisando(false)).length + 1)
    const c = precisando(true)
    expect(elenco(negociarDaIA(c)).map((j) => j.id)).toEqual(elenco(c).map((j) => j.id))
  })


  /** Mais jogadores no mundo, com contrato se tiverem time. */
  const comMais = (c: Carreira, lista: Jogador[]): Carreira => ({
    ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, ...lista] },
    vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, ...Object.fromEntries(lista.map((j) => [j.id, estadoNeutro()])) } },
    mercado: { ...c.mercado, contratos: { ...c.mercado.contratos, ...Object.fromEntries(lista.filter((j) => j.timeId !== '').map((j) => [j.id, { salario: 1, fim: 3, multa: 1e9, titularidade: false }])) } },
  })
  const comAtributos = (j: Jogador, x: number): Jogador => ({ ...j, atributos: Object.fromEntries(Object.keys(j.atributos).map((a) => [a, x])) as Jogador['atributos'] })

  it('não libera ninguém do meu time para abrir vaga, e não traz de volta quem eu dispensei', () => {
    const c = precisando(false)
    const outro = elenco(c).find((j) => j.posicao !== 'meio')!
    const cheio = comMais(c, Array.from({ length: 9 - elenco(c).length }, (_, n) => ({ ...comAtributos(outro, 40), id: `extra${n}` })))
    const antes = elenco(cheio).map((j) => j.id)
    const depois = elenco(negociarDaIA(cheio)).map((j) => j.id)
    expect(depois).toEqual(expect.arrayContaining(antes))
    const veio = depois.filter((id) => !antes.includes(id))
    expect(veio).toHaveLength(1)
    // Se fosse alguém que eu dispensei neste ano, viria outro.
    const dispensei = { ...cheio, base: { ...cheio.base!, jovens: cheio.base!.jovens.filter((j) => j.id !== veio[0]) }, mercado: { ...cheio.mercado, movimentos: [{ semana: 2, jogadorId: veio[0]!, nick: 'X', de: 'gra', para: '', valor: 0 }] } }
    expect(elenco(negociarDaIA(dispensei)).map((j) => j.id)).not.toContain(veio[0])
  })

  it('quem já acertou com outro time não é liberado antes da virada', () => {
    const c = nova(DOMINGO_DE_JANELA)
    const um = comAtributos(elenco(c, 'pan')[0]!, 30)
    const d = comMais(c, Array.from({ length: 4 }, (_, n) => ({ ...um, id: `p${n}` })))
    expect(quemSobra(d, 'pan')!.id).toBe('p0')
    expect(quemSobra({ ...d, mercado: { ...d.mercado, preContratos: { p0: { timeId: 'gra', contrato: d.mercado.contratos.p0! } } } }, 'pan')!.id).toBe('p1')
  })

  it('quem chegou nesta janela não sai para outro time até a próxima', () => {
    const c = nova(DOMINGO_DE_JANELA)
    const todos = elenco(c)
    const comVenda = (n: number, movimentos: Carreira['mercado']['movimentos']) => cuidando({ ...c, semente: `j${n}`, mercado: { ...c.mercado, movimentos, aVenda: todos.map((j) => j.id) } })
    const movimentos = todos.map((j) => ({ semana: semanaAbsoluta(c), jogadorId: j.id, nick: j.nick, de: 'pan', para: 'gra', valor: 1 }))
    const mexeu = (x: Carreira) => x.mercado.propostas.some((p) => p.tipo === 'compra') || elenco(x).length < todos.length
    const sementes = Array.from({ length: 12 }, (_, n) => n)
    expect(sementes.some((n) => mexeu(negociarDaIA(comVenda(n, []))))).toBe(true)
    expect(sementes.some((n) => mexeu(negociarDaIA(comVenda(n, movimentos))))).toBe(false)
  })
})

/** Uma proposta real: procura a semente e o domingo em que alguém quer um jogador meu. */
function comProposta(): Carreira {
  for (let n = 0; n < 40; n++) {
    let c: Carreira = cuidando({ ...nova(DOMINGO_DE_JANELA), semente: `p${n}` })
    for (const j of elenco(c)) c = porAVenda(c, j.id, true)
    for (let s = 0; s < 6; s++) {
      c = negociarDaIA({ ...c, dia: DOMINGO_DE_JANELA + 7 * s })
      if (c.mercado.propostas.some((p) => p.tipo === 'compra')) return c
    }
  }
  throw new Error('Ninguém fez proposta.')
}

describe('propostas pelos meus jogadores', () => {
  const c = comProposta()
  const p = c.mercado.propostas.find((x) => x.tipo === 'compra')!

  it('chegam com prazo de uma semana, no máximo duas por domingo, e ninguém sai sem eu responder', () => {
    expect(c.mercado.propostas.length).toBeLessThanOrEqual(2)
    expect(p.ate).toBe(semanaAbsoluta(c))
    expect(elenco(c).map((j) => j.id)).toContain(p.jogadorId)
  })

  it('sem resposta ela vence no domingo seguinte', () => {
    const d = negociarDaIA({ ...c, dia: c.dia + 7 })
    expect(d.mercado.propostas.map((x) => x.id)).not.toContain(p.id)
    expect(elenco(d).map((j) => j.id)).toContain(p.jogadorId)
  })

  it('uma proposta nova para o avanço dos dias', () => {
    let parou: Parada | null = null
    for (let n = 0; n < 40 && !parou; n++) {
      let x: Carreira = { ...nova(DOMINGO_DE_JANELA - 1), semente: `p${n}` }
      for (const j of elenco(x)) x = porAVenda(x, j.id, true)
      const r = avancarDia(x, jogar)
      if (r.parada?.tipo === 'proposta') {
        parou = r.parada
        expect(r.parada.ids).toEqual(r.carreira.mercado.propostas.map((y) => y.id))
      }
    }
    expect(parou).not.toBeNull()
  })

  it('recusar tira a proposta e não muda o elenco', () => {
    const d = responderProposta(c, p.id, 'recusar').carreira
    expect(d.mercado.propostas.map((x) => x.id)).not.toContain(p.id)
    expect(elenco(d)).toEqual(elenco(c))
  })

  it('aceitar vende, põe alguém no lugar e paga o combinado', () => {
    const { carreira: d, resposta } = responderProposta(c, p.id, 'aceitar')
    expect(resposta).toBe('feito')
    expect(elenco(d).map((j) => j.id)).not.toContain(p.jogadorId)
    expect(d.mercado.caixa.gra).toBe(c.mercado.caixa.gra! + p.valor)
    expect(() => escalarNaCarreira(d, 'gra')).not.toThrow()
  })

  it('pedir até 15% a mais fecha; acima disso, o time desiste', () => {
    const cheio = { ...c, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, [p.timeId]: 1e12 } } }
    const mais = Math.floor(p.valor * 1.15)
    const feito = responderProposta(cheio, p.id, { pedir: mais })
    expect(feito.resposta).toBe('feito')
    expect(feito.carreira.mercado.caixa.gra).toBe(c.mercado.caixa.gra! + mais)
    const caro = responderProposta(cheio, p.id, { pedir: Math.ceil(p.valor * 1.2) })
    expect(caro.resposta).toBe('desistiu')
    expect(elenco(caro.carreira).map((j) => j.id)).toContain(p.jogadorId)
    expect(caro.carreira.mercado.propostas.map((x) => x.id)).not.toContain(p.id)
  })

  it('um jogador meu no fim do contrato recebe um pré-contrato, e eu tenho uma semana para renovar', () => {
    let achou: Carreira | null = null
    for (let n = 0; n < 60 && !achou; n++) {
      let x: Carreira = { ...nova(30 * 7), semente: `pre${n}` }
      x = { ...x, mercado: { ...x.mercado, contratos: Object.fromEntries(Object.entries(x.mercado.contratos).map(([id, y]) => [id, { ...y, fim: 1 }])) } }
      x = negociarDaIA(x)
      if (x.mercado.propostas.some((y) => y.tipo === 'preContrato')) achou = x
    }
    const pre = achou!.mercado.propostas.find((y) => y.tipo === 'preContrato')!
    const sai = negociarDaIA(cuidando({ ...achou!, dia: achou!.dia + 7 }))
    expect(sai.mercado.preContratos[pre.jogadorId]?.timeId).toBe(pre.timeId)
    expect(elenco(sai).map((j) => j.id)).toContain(pre.jogadorId)
    const j = achou!.mundo.jogadores.find((x) => x.id === pre.jogadorId)!
    const t = { anos: 2, multa: 'normal', titularidade: false } as const
    const rico = { ...achou!, mundo: { ...achou!.mundo, times: achou!.mundo.times.map((x) => (x.id === 'gra' ? { ...x, orcamento: 1e12 } : x)) } }
    // No automático, a direção responde por mim, menos sobre quem eu marquei para sair.
    const naDirecao = negociarDaIA({ ...rico, dia: rico.dia + 7 })
    expect(naDirecao.mercado.preContratos[j.id]).toBeUndefined()
    expect(naDirecao.mercado.contratos[j.id]!.fim).toBeGreaterThan(1)
    expect(negociarDaIA({ ...naoRenovar(rico, j.id, true), dia: rico.dia + 7 }).mercado.preContratos[j.id]?.timeId).toBe(pre.timeId)
    const fica = renovar(rico, j.id, { ...t, salario: salarioPedido(rico, j, 'gra', t) }).carreira
    expect(fica.mercado.propostas).toEqual([])
    expect(negociarDaIA({ ...fica, dia: fica.dia + 7 }).mercado.preContratos[j.id]).toBeUndefined()
  })

  it('multa baixa demais: o jogador sai na hora, e o avanço diz para onde', () => {
    let saida: { carreira: Carreira; parada: Parada | null } | null = null
    for (let n = 0; n < 40 && !saida; n++) {
      let x: Carreira = { ...nova(DOMINGO_DE_JANELA - 1), semente: `m${n}` }
      x = { ...x, mercado: { ...x.mercado, contratos: Object.fromEntries(Object.entries(x.mercado.contratos).map(([id, y]) => [id, elenco(x).some((j) => j.id === id) ? { ...y, multa: 1 } : y])) } }
      const r = avancarDia(x, jogar)
      if (r.parada?.tipo === 'multaPaga') saida = r
    }
    const parada = saida!.parada as Extract<Parada, { tipo: 'multaPaga' }>
    const [id] = parada.jogadores
    expect(elenco(saida!.carreira).map((j) => j.id)).not.toContain(id)
    expect(saida!.carreira.mercado.movimentos.find((m) => m.jogadorId === id)).toMatchObject({ de: 'gra', valor: 1, pelaMulta: true })
    expect(new Set(elenco(saida!.carreira).map((j) => j.posicao)).size).toBe(5)
  })
})

it('o reforço de um time sempre melhora a posição no mínimo que vale o negócio', () => {
  let c = nova(DOMINGO_DE_JANELA)
  const antes = c
  c = negociarDaIA(c)
  const comprados = c.mercado.movimentos.filter((m) => m.de !== '')
  let conferidos = 0
  for (const m of comprados) {
    const j = antes.mundo.jogadores.find((x) => x.id === m.jogadorId)!
    const titular = escalarNaCarreira(antes, m.para).jogadores[j.posicao]
    // Quem perdeu o titular neste mesmo domingo procura um substituto, não um salto.
    if (c.mundo.jogadores.find((x) => x.id === titular.id)?.timeId !== m.para && c.mercado.movimentos.some((x) => x.de === m.para && x.jogadorId === titular.id)) continue
    conferidos++
    expect(calcularOver(j) - calcularOver(titular), m.nick).toBeGreaterThanOrEqual(MERCADO.ia.ganhoMinimo)
  }
  expect(conferidos).toBeGreaterThan(0)
})
