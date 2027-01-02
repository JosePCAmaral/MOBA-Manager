import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { gastoAnual, type Contrato } from '../../src/mundo/contratos'
import { acertarPreContrato, buscar, chegaAgora, custoDeDispensar, dispensarDoTime, impedimento, motivoDosTermos, motivoParaDispensar, naoRenovar, pedidoDoClube, pedidoDoJogador, podeRenovar, proporAoClube, proporAoJogador, renovar, transferir, valorPara, type Termos } from '../../src/mundo/negociar'
import { virarSemana } from '../../src/mundo/semana'
import { faixaPotencial } from '../../src/mundo/staff'
import { diasDoAno } from '../../src/mundo/temporada'
import { escalarNaCarreira, estadoNeutro } from '../../src/mundo/vestiario'
import { balancoDoAno, virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES, type Jogador } from '../../src/tipos'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const JANELA = 10 * 7
const nova = (dia = JANELA, timeId = 'gra'): Carreira => ({ ...criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente: 'negociar' }), dia })
const rico = (c: Carreira, caixa = 1e9): Carreira => ({ ...c, mundo: { ...c.mundo, times: c.mundo.times.map((t) => (t.id === c.timeId ? { ...t, orcamento: 1e9 } : t)) }, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, [c.timeId]: caixa } } })
const achar = (c: Carreira, id: string) => c.mundo.jogadores.find((j) => j.id === id)!
const elenco = (c: Carreira, timeId = c.timeId) => c.mundo.jogadores.filter((j) => j.timeId === timeId)
const comContrato = (c: Carreira, id: string, x: Partial<Contrato>): Carreira => ({ ...c, mercado: { ...c.mercado, contratos: { ...c.mercado.contratos, [id]: { ...c.mercado.contratos[id]!, ...x } } } })
const mudar = (c: Carreira, id: string, x: Partial<Jogador>): Carreira => ({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => (j.id === id ? { ...j, ...x } : j)) } })
const comMais = (c: Carreira, lista: Jogador[]): Carreira => ({
  ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, ...lista] },
  vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, ...Object.fromEntries(lista.map((j) => [j.id, estadoNeutro()])) } },
})
const noAno = (c: Carreira, dia = diasDoAno(c.mundo)): Carreira => ({
  ...c, dia, temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['gra'] }])) },
})
/** Um reserva de posição repetida ou, sem nenhum, um titular de outro time da mesma região, com over parecido. */
const alvoDe = (c: Carreira) => c.mundo.jogadores.find((j) => j.timeId === 'pan' && impedimento(c, j.id) === null)!.id
const termos = (salario: number, x: Partial<Termos> = {}): Termos => ({ salario, anos: 2, multa: 'normal', titularidade: false, ...x })
const pedido = (c: Carreira, id: string, x: Partial<Termos> = {}) => pedidoDoJogador(c, id, termos(0, x))

describe('negociar com o clube', () => {
  const c = rico(nova())
  const id = alvoDe(c)

  it('oferta de 90% do pedido é aceita, e abaixo de 60% encerra até a próxima janela', () => {
    const p = pedidoDoClube(c, id)
    const aceita = proporAoClube(c, id, Math.ceil(0.9 * p))
    expect(aceita.resposta).toBe('aceita')
    expect(aceita.carreira.mercado.conversas[id]!.acordo).toBe(Math.ceil(0.9 * p))
    const { carreira, resposta } = proporAoClube(c, id, Math.floor(0.59 * p))
    expect(resposta).toBe('encerrada')
    expect(impedimento(carreira, id)).toMatch(/conversa terminou/)
    // A janela de meio de ano abre na semana 23.
    expect(impedimento(virarSemana({ ...carreira, dia: 22 * 7 }), id)).toBeNull()
  })

  it('depois de três rodadas a conversa encerra, e a cada uma o pedido cai', () => {
    let x = c
    const pedidos = [pedidoDoClube(c, id)]
    const respostas = [1, 2, 3].map(() => {
      const r = proporAoClube(x, id, Math.round(0.7 * pedidoDoClube(x, id)))
      x = r.carreira
      if (r.resposta === 'contraproposta') pedidos.push(pedidoDoClube(x, id))
      return r.resposta
    })
    expect(respostas).toEqual(['contraproposta', 'contraproposta', 'encerrada'])
    expect(pedidos[1]!).toBeLessThan(pedidos[0]!)
    expect(pedidos[2]!).toBeLessThan(pedidos[1]!)
  })

  it('pagar a multa dispensa o acordo do clube', () => {
    const barata = comContrato(c, id, { multa: 1000 })
    const r = proporAoClube(barata, id, 1000)
    expect(r.resposta).toBe('aceita')
    expect(r.carreira.mercado.conversas[id]!.acordo).toBe(1000)
  })

  it('reabrir a carreira e repetir a oferta dá a mesma resposta', () => {
    const reaberta = JSON.parse(JSON.stringify(c)) as Carreira
    for (const parte of [0.5, 0.7, 0.9]) {
      const valor = Math.round(parte * pedidoDoClube(c, id))
      expect(proporAoClube(reaberta, id, valor)).toEqual(proporAoClube(c, id, valor))
    }
    expect(pedido(reaberta, id)).toBe(pedido(c, id))
  })
})

describe('negociar com o jogador', () => {
  const inicio = rico(nova())
  const id = alvoDe(inicio)
  const c = proporAoClube(inicio, id, pedidoDoClube(inicio, id)).carreira
  const valor = c.mercado.conversas[id]!.acordo!

  it('sem acordo com o clube não há contrato', () => {
    expect(() => proporAoJogador(inicio, id, termos(1e7))).toThrow()
  })

  it('pelo pedido ele assina: muda de time, o clube recebe e o contrato vale', () => {
    const salario = pedido(c, id)
    const { carreira: d, resposta } = proporAoJogador(c, id, termos(salario))
    expect(resposta).toBe('aceita')
    expect(achar(d, id).timeId).toBe('gra')
    expect(d.mercado.contratos[id]).toMatchObject({ salario, fim: 2, titularidade: false })
    expect(d.mercado.caixa.gra).toBe(c.mercado.caixa.gra! - valor)
    expect(d.mercado.movimentos.at(-1)).toMatchObject({ jogadorId: id, de: 'pan', para: 'gra', valor })
    expect(d.mercado.conversas[id]).toBeUndefined()
  })

  it('muito abaixo, quer mais; na terceira vez, encerra', () => {
    let x = c
    const respostas = [1, 2, 3].map(() => { const r = proporAoJogador(x, id, termos(1000)); x = r.carreira; return r.resposta })
    expect(respostas).toEqual(['querMais', 'querMais', 'encerrada'])
    expect(achar(x, id).timeId).toBe('pan')
  })

  it('a promessa de titularidade baixa o pedido, e a multa maior sobe', () => {
    expect(pedido(c, id, { titularidade: true }) / pedido(c, id)).toBeCloseTo(0.9, 2)
    expect(pedido(c, id, { multa: 'baixa' })).toBeLessThan(pedido(c, id))
    expect(pedido(c, id, { multa: 'alta' })).toBeGreaterThan(pedido(c, id))
    const multa = (m: Termos['multa']) => proporAoJogador(c, id, termos(1e7, { multa: m })).carreira.mercado.contratos[id]!.multa
    expect(multa('alta') / multa('baixa')).toBeCloseTo(2, 3)
  })

  it('assinado na parte final do ano, o contrato conta a partir da temporada seguinte', () => {
    const d = { ...c, dia: 40 * 7 }
    expect(proporAoJogador(d, id, termos(1e7, { anos: 1 })).carreira.mercado.contratos[id]!.fim).toBe(2)
  })
})

describe('transferir', () => {
  const c = nova()

  it('deixa o jogador em um time só e conserva a soma dos dois caixas', () => {
    const j = elenco(c, 'pan')[0]!
    const aVenda: Carreira = { ...c, mercado: { ...c.mercado, aVenda: [j.id] }, vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, [j.id]: { ...c.vestiario.jogadores[j.id]!, forma: 0.02, semanasParado: 3, foco: { tipo: 'descanso' } } } } }
    const d = transferir(aVenda, { jogadorId: j.id, para: 'gra', valor: 500, contrato: c.mercado.contratos[j.id]! })
    expect(d.mundo.jogadores.filter((x) => x.id === j.id).map((x) => x.timeId)).toEqual(['gra'])
    expect(d.mercado.caixa.gra! + d.mercado.caixa.pan!).toBe(c.mercado.caixa.gra! + c.mercado.caixa.pan!)
    expect(d.mercado.aVenda).toEqual([])
    expect(d.vestiario.jogadores[j.id]).toMatchObject({ forma: 0.02, semanasParado: 0, foco: { tipo: 'tecnico' } })
    expect(achar(d, j.id).maestrias).toEqual(j.maestrias)
  })

  it('o time que vendeu o único da posição continua com as cinco posições', () => {
    const unico = elenco(c, 'pan').find((j) => elenco(c, 'pan').filter((x) => x.posicao === j.posicao).length === 1)!
    const d = transferir(c, { jogadorId: unico.id, para: 'gra', valor: 0, contrato: c.mercado.contratos[unico.id]! })
    expect(new Set(elenco(d, 'pan').map((j) => j.posicao)).size).toBe(POSICOES.length)
    expect(() => escalarNaCarreira(d, 'pan')).not.toThrow()
  })

  it('o titular que escolhi e vendi deixa de ser titular', () => {
    const j = elenco(c)[0]!
    const d = transferir({ ...c, vestiario: { ...c.vestiario, titulares: { [j.posicao]: j.id } } }, { jogadorId: j.id, para: 'pan', valor: 0, contrato: c.mercado.contratos[j.id]! })
    expect(d.vestiario.titulares).toEqual({})
  })
})

describe('impedimentos', () => {
  it('fora da janela, sem vaga, com 2 estrangeiros ou sem dinheiro, cada impedimento tem seu texto', () => {
    const c = rico(nova())
    const id = alvoDe(c)
    const fora = comContrato({ ...c, dia: 0 }, id, { fim: 3 })
    expect(impedimento(fora, id)).toBe('A janela abre na semana 11.')
    const extras = (n: number, regiaoId: string): Jogador[] => Array.from({ length: n }, (_, i) => ({ ...elenco(c)[0]!, id: `x${i}`, regiaoId }))
    const com = (lista: Jogador[]) => comMais(c, lista)
    expect(impedimento(com(extras(10 - elenco(c).length, 'brasil')), id)).toMatch(/já tem 10 jogadores/)
    const coreano = elenco(c, mundo.times.find((t) => t.ligaId === 'coreia')!.id)[0]!
    const fraco = mudar(com(extras(2, 'china')), coreano.id, { atributos: achar(c, id).atributos })
    expect(impedimento(fraco, coreano.id)).toMatch(/2 estrangeiros/)
    expect(impedimento(rico(nova(), 10), id)).toMatch(/caixa/)
    const semFolha = { ...c, mundo: { ...c.mundo, times: c.mundo.times.map((t) => (t.id === 'gra' ? { ...t, orcamento: 1000 } : t)) } }
    expect(impedimento(semFolha, id)).toMatch(/90% do orçamento/)
    expect(impedimento(c, elenco(c)[0]!.id)).toMatch(/já está no seu time/)
  })

  it('quem está 8 pontos acima do meu time não vem nem renova; livre aceita até 12', () => {
    const c = rico(nova())
    const meu = POSICOES.reduce((s, p) => s + calcularOver(escalarNaCarreira(c, 'gra').jogadores[p]), 0) / 5
    const comOver = (x: Carreira, id: string, over: number) => mudar(x, id, { atributos: Object.fromEntries(Object.keys(achar(x, id).atributos).map((a) => [a, over])) as Jogador['atributos'] })
    const id = alvoDe(c)
    const alto = Math.ceil(meu) + 10
    expect(impedimento(comOver(c, id, alto), id)).toMatch(/time mais forte/)
    expect(impedimento(mudar(comOver(c, id, alto), id, { timeId: '' }), id)).toBeNull()
    expect(impedimento(mudar(comOver(c, id, Math.ceil(meu) + 13), id, { timeId: '' }), id)).toMatch(/time mais forte/)
    const reserva = { ...elenco(c)[0]!, id: 'craque' }
    const comCraque = comContrato(comOver(comMais(c, [reserva]), 'craque', 99), 'craque', { fim: 1, salario: 1 })
    expect(podeRenovar(comCraque, 'craque')).toMatch(/time mais forte/)
  })
})

describe('contratos que acabam', () => {
  it('pré-contrato só entra na virada, e o antigo time não recebe', () => {
    const inicio = rico(nova(30 * 7))
    const id = alvoDe(comTodosAcabando(inicio))
    const c = comContrato(inicio, id, { fim: 1 })
    const { carreira: d, resposta } = proporAoJogador(c, id, termos(pedido(c, id), { anos: 1 }))
    expect(resposta).toBe('aceita')
    expect(achar(d, id).timeId).toBe('pan')
    expect(d.mercado.preContratos[id]).toMatchObject({ timeId: 'gra', contrato: { fim: 2 } })
    expect(impedimento(d, id)).toMatch(/próxima temporada/)
    const e = virarAno(noAno({ ...d, mundo: { ...d.mundo, jogadores: d.mundo.jogadores.map((j) => ({ ...j, idade: Math.min(j.idade, 20) })) } }))
    expect(achar(e, id).timeId).toBe('gra')
    expect(e.mercado.contratos[id]!.fim).toBe(2)
    expect(e.mercado.movimentos.find((m) => m.jogadorId === id)).toMatchObject({ de: 'pan', para: 'gra' })
    expect(e.mercado.preContratos).toEqual({})
    expect(e.mercado.caixa.pan).toBeLessThanOrEqual(d.mercado.caixa.pan!)
  })

  it('antes da parte final do ano não há pré-contrato', () => {
    const c = rico(nova(13 * 7))
    const id = elenco(c, 'pan')[0]!.id
    expect(impedimento(comContrato(c, id, { fim: 1 }), id)).toMatch(/janela abre/)
  })

  it('uma tentativa de pré-contrato recusada não zera o que o clube pede', () => {
    const inicio = rico(nova(41 * 7))
    const id = alvoDe(comTodosAcabando(inicio))
    const c = comContrato(inicio, id, { fim: 1 })
    const pedia = pedidoDoClube(c, id)
    const r = proporAoJogador(c, id, termos(1))
    expect(r.resposta).toBe('querMais')
    expect(pedidoDoClube(r.carreira, id)).toBe(pedia)
    expect(proporAoClube(r.carreira, id, 0).resposta).not.toBe('aceita')
  })

  it('com a janela fechada, o acordo antigo com o clube não cobra nada nem aparece nos termos', () => {
    const inicio = rico(nova(41 * 7))
    const id = alvoDe(comTodosAcabando(inicio))
    const aberta = comContrato(inicio, id, { fim: 1 })
    const acertada = proporAoClube(aberta, id, pedidoDoClube(aberta, id)).carreira
    expect(chegaAgora(acertada, id)).toBe(true)
    const fechada = { ...acertada, dia: diasDoAno(mundo), mercado: { ...acertada.mercado, caixa: { ...acertada.mercado.caixa, gra: 0 } } }
    expect(chegaAgora(fechada, id)).toBe(false)
    expect(motivoDosTermos(fechada, id, pedido(fechada, id))).toBeNull()
    expect(proporAoJogador(fechada, id, termos(pedido(fechada, id))).carreira.mercado.preContratos[id]?.timeId).toBe('gra')
  })

  it('renovar com alguém não tira a vaga na folha de quem já assinou para o ano que vem', () => {
    const inicio = nova(30 * 7)
    const x = elenco(inicio, 'pan')[0]!
    const a = elenco(inicio).find((j) => elenco(inicio).some((y) => y !== j && y.posicao === j.posicao))!
    let c = comContrato(comContrato(inicio, x.id, { fim: 1 }), a.id, { fim: 1, salario: 2e6 })
    for (const j of elenco(c)) if (j.id !== a.id) c = comContrato(c, j.id, { fim: 3 })
    c = { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: 20 })), times: c.mundo.times.map((t) => (t.id === 'gra' ? { ...t, orcamento: Math.ceil((gastoAnual(c, 'gra') * 1.01) / 0.9) } : t)) } }
    const d = acertarPreContrato(naoRenovar(c, a.id, true), x.id, 'gra', { salario: 2e6, fim: 3, multa: 1, titularidade: false })
    expect(motivoDosTermos(d, a.id, 2e6)).toMatch(new RegExp(x.nick))
    // Desmarcar também não: a direção deixa de renovar com ele, e o outro chega.
    const e = virarAno(noAno(naoRenovar(d, a.id, false)))
    expect(achar(e, x.id).timeId).toBe('gra')
  })

  it('quem dispensei aparece nas saídas do ano, e quem cobre um buraco, nas chegadas', () => {
    const c = nova()
    const par = elenco(c).find((j) => motivoParaDispensar(c, j.id) === null)!
    const d = dispensarDoTime(c, par.id)
    expect(balancoDoAno(d).sairam).toContainEqual({ jogadorId: par.id, nick: par.nick, timeId: '', naVirada: false })
    const unico = elenco(c).find((j) => elenco(c).filter((y) => y.posicao === j.posicao).length === 1)!
    const semBase = { ...c, base: { ...c.base!, jovens: [] }, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((j) => j.timeId !== '') } }
    const livre = { ...unico, id: 'livre', nick: 'Livre', timeId: '' }
    const e = transferir(comMais(rico(semBase), [livre]), { jogadorId: unico.id, para: 'pan', valor: 1, contrato: c.mercado.contratos[unico.id]! })
    expect(achar(e, 'livre').timeId).toBe('gra')
    expect(balancoDoAno(e).chegaram).toContainEqual({ jogadorId: 'livre', nick: 'Livre', timeId: '', naVirada: false })
  })

  const jovem = (c: Carreira): Carreira => ({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: Math.min(j.idade, 20) })) } })

  it('sem eu mexer, os titulares que aceitam ficar são renovados na virada', () => {
    let c = jovem(nova())
    for (const j of elenco(c)) c = comContrato(c, j.id, { fim: 1 })
    const d = virarAno(noAno(c))
    for (const j of Object.values(escalarNaCarreira(c, 'gra').jogadores)) {
      expect(achar(d, j.id).timeId, j.nick).toBe('gra')
      // Até 22 anos, três temporadas.
      expect(d.mercado.contratos[j.id]!.fim).toBe(4)
    }
    expect(gastoAnual(d, 'gra')).toBeLessThanOrEqual(0.9 * mundo.times.find((t) => t.id === 'gra')!.orcamento)
  })

  it('dispensar paga o salário até o fim do ano, abre folha e exige outro na posição', () => {
    const base = nova()
    const sozinho = elenco(base).find((j) => elenco(base).filter((x) => x.posicao === j.posicao).length === 1)!
    expect(motivoParaDispensar(base, sozinho.id)).toMatch(/outro jogador na posição/)
    expect(() => dispensarDoTime(base, sozinho.id)).toThrow()
    const par = elenco(base).find((j) => elenco(base).filter((x) => x.posicao === j.posicao).length > 1)!
    const { salario } = base.mercado.contratos[par.id]!
    expect(custoDeDispensar(base, par.id)).toBe(Math.round(salario * (48 - 10) / 48))
    const d = dispensarDoTime(base, par.id)
    expect(achar(d, par.id).timeId).toBe('')
    expect(d.mercado.contratos[par.id]).toBeUndefined()
    expect(d.mercado.caixa.gra).toBe(base.mercado.caixa.gra! - custoDeDispensar(base, par.id))
    const pobre = { ...base, mercado: { ...base.mercado, caixa: { ...base.mercado.caixa, gra: 0 } } }
    expect(motivoParaDispensar(pobre, par.id)).toMatch(/caixa/)
  })

  it('quem marquei para não renovar fica livre, e alguém cobre a posição', () => {
    const c = jovem(nova())
    const j = elenco(c)[0]!
    const d = virarAno(noAno(naoRenovar(comContrato(c, j.id, { fim: 1 }), j.id, true)))
    // Ele pode ter achado outro time na própria virada.
    expect(achar(d, j.id).timeId).not.toBe('gra')
    expect(d.mercado.naoRenovar).toEqual([])
    expect(new Set(elenco(d).map((x) => x.posicao)).size).toBe(5)
    expect(naoRenovar(naoRenovar(c, j.id, true), j.id, false).mercado.naoRenovar).toEqual([])
  })

  it('renovar soma os anos e troca o salário; longe do fim ou já acertado com outro, diz por quê', () => {
    const c = nova()
    const j = elenco(c)[0]!
    const ultimo = comContrato(c, j.id, { fim: 1 })
    const salario = pedido(ultimo, j.id)
    const d = renovar(ultimo, j.id, termos(salario)).carreira
    expect(d.mercado.contratos[j.id]).toMatchObject({ salario, fim: 3 })
    expect(podeRenovar(comContrato(c, j.id, { fim: 2 }), j.id)).toBeNull()
    expect(podeRenovar(comContrato(c, j.id, { fim: 3 }), j.id)).toMatch(/temporada 3/)
    const acertado = { ...ultimo, mercado: { ...ultimo.mercado, preContratos: { [j.id]: { timeId: 'pan', contrato: c.mercado.contratos[j.id]! } } } }
    expect(podeRenovar(acertado, j.id)).toMatch(/já acertou/i)
  })
})

describe('buscar', () => {
  const c = nova()
  it('combina os filtros, não traz os meus e vai do maior over ao menor', () => {
    const lista = buscar(c, { texto: '', posicao: 'meio', ligaId: 'brasil', idadeMaxima: 24, overMinimo: 60 })
    expect(lista.length).toBeGreaterThan(0)
    for (const { jogador: j } of lista) {
      expect(j).toMatchObject({ posicao: 'meio' })
      expect(j.timeId).not.toBe('gra')
      expect(j.idade).toBeLessThanOrEqual(24)
      expect(calcularOver(j)).toBeGreaterThanOrEqual(60)
    }
    expect(lista.map((x) => calcularOver(x.jogador))).toEqual(lista.map((x) => calcularOver(x.jogador)).sort((a, b) => b - a))
    const { nick } = elenco(c, 'pan')[0]!
    expect(buscar(c, { texto: nick.toUpperCase() }).map((x) => x.jogador.nick)).toContain(nick)
    expect(buscar(c, { texto: '', situacao: 'ultimoAno' }).every((x) => x.fim === 1)).toBe(true)
    expect(buscar(c, { texto: '', precoMaximo: 1e6 }).every((x) => x.valor <= 1e6)).toBe(true)
  })

  it('o valor mostrado não muda quando só o potencial verdadeiro muda dentro da mesma faixa', () => {
    let pares = 0
    for (const j of c.mundo.jogadores) {
      for (let p = calcularOver(j); p < 99; p++) {
        const [a, b] = [{ ...j, potencial: p }, { ...j, potencial: p + 1 }]
        const faixa = (x: Jogador) => JSON.stringify(faixaPotencial(x, 1))
        if (faixa(a) !== faixa(b)) continue
        pares++
        const semOlheiro = { ...c, mundo: { ...c.mundo, staff: c.mundo.staff.map((s) => (s.funcao === 'olheiro' ? { ...s, qualidade: 1 } : s)) } }
        expect(valorPara(semOlheiro, a, 'gra')).toBe(valorPara(semOlheiro, b, 'gra'))
      }
    }
    expect(pares).toBeGreaterThan(0)
  })
})

describe('o humor de quem tem contrato', () => {
  it('promessa de titularidade descumprida por 8 semanas tira moral, e cumprida não', () => {
    const c = nova(7)
    const [a, b] = [elenco(c)[0]!, elenco(c)[1]!]
    const semanas = (x: Carreira, jogos: number) => {
      for (let s = 1; s <= 8; s++) {
        const jogadores = { ...x.vestiario.jogadores }
        for (const j of elenco(x)) jogadores[j.id] = { ...jogadores[j.id]!, moral: 0, jogosNaSemana: j.id === a.id ? jogos : 2 }
        x = virarSemana({ ...x, dia: s * 7, vestiario: { ...x.vestiario, jogadores } })
      }
      return x
    }
    const comPromessa = comContrato(comContrato(c, a.id, { titularidade: true, salario: 1e9 }), b.id, { salario: 1e9 })
    expect(semanas(comPromessa, 0).vestiario.jogadores[a.id]!.moral).toBeLessThan(-0.002)
    expect(semanas(comPromessa, 2).vestiario.jogadores[a.id]!.moral).toBe(0)
    expect(semanas(comContrato(comPromessa, a.id, { titularidade: false }), 2).vestiario.jogadores[a.id]!.moral).toBe(0)
  })

  it('salário abaixo de 70% da referência tira um pouco de moral', () => {
    const c = nova(7)
    const id = elenco(c)[0]!.id
    expect(virarSemana(comContrato(c, id, { salario: 1 })).vestiario.jogadores[id]!.moral).toBeCloseTo(-0.001, 5)
  })
})

function comTodosAcabando(c: Carreira): Carreira {
  return { ...c, mercado: { ...c.mercado, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: 1 }])) } }
}
