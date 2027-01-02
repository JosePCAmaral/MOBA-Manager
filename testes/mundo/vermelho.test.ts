import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { motivoParaNao } from '../../src/mundo/base'
import { avancarDia, criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { marcarEvento, motivoParaNaoMarcar } from '../../src/mundo/eventos'
import { lancar, limiteDaVirada, orcamentoDe, orcamentoDoAnoQueVem, previsaoDoAno } from '../../src/mundo/financas'
import { impedimento, motivoDosTermos, podeRenovar } from '../../src/mundo/negociar'
import { negociarDaIA, venderPelaDirecao } from '../../src/mundo/mercadoDaIA'
import { lancarProduto, motivoParaNaoLancar } from '../../src/mundo/produtos'
import { virarSemana } from '../../src/mundo/semana'
import { motivoDaStaff } from '../../src/mundo/staff'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { POSICOES } from '../../src/tipos'
import { packComTorneio } from '../pack/packTeste'
import { montarPasso } from '../../src/ui/carreira/avancarDias'
import { dinheiroConfere, passarDias, placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const real = lerPack(carregarPack('packs/base')).mundo!
const nova = (m = mundo, timeId = 't16') => criarCarreira(m, { id: 'c', manager: 'Zé', timeId, semente: 'vermelho' })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
const comCaixa = (c: Carreira, valor: number) => lancar(c, 'organizacao', valor - c.mercado.caixa[c.timeId]!)
const elenco = (c: Carreira) => c.mundo.jogadores.filter((j) => j.timeId === c.timeId)
/** No pack real, a semana 11 tem janela, e a 12, não. */
const naSemana = (c: Carreira, semana: number): Carreira => ({ ...c, dia: semana * 7 })
const comReserva = (c: Carreira): Carreira => {
  const j = elenco(c).find((x) => x.posicao === 'topo')!
  return {
    ...c, mundo: { ...c.mundo, jogadores: [...c.mundo.jogadores, { ...j, id: 'reserva', nick: 'Reserva' }] },
    vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, reserva: c.vestiario.jogadores[j.id]! } },
    mercado: { ...c.mercado, contratos: { ...c.mercado.contratos, reserva: { ...c.mercado.contratos[j.id]! } } },
  }
}

describe('saldo negativo', () => {
  it('contratar é recusado, e renovar não', () => {
    const livre = { ...real.jogadores[0]!, id: 'livre', nick: 'Livre', timeId: '' }
    const staff = [...real.staff, { id: 'caro', nome: 'Caro', timeId: '', funcao: 'tecnico' as const, qualidade: 99 }, { id: 'barato', nome: 'Barato', timeId: '', funcao: 'tecnico' as const, qualidade: 1 }]
    const base = nova({ ...real, jogadores: [...real.jogadores, livre], staff }, 'din')
    const c = comCaixa({ ...base, dia: 10 * 7 }, -5)
    expect(impedimento({ ...base, dia: 70 }, 'livre')).toBeNull()
    for (const [i, motivo] of [impedimento(c, 'livre'), motivoDaStaff(c, 'caro'), motivoParaNaoMarcar(c, 'encontro', 14), motivoParaNaoLancar(c, { produto: 'camisa', quantidade: 100, preco: 150 }),
      motivoParaNao({ ...c, base: { ...c.base!, times: { ...c.base!.times, din: { academy: false, trainee: false } } } }, { tipo: 'criar', categoria: 'academy' })].entries()) expect(motivo, `${i}`).toMatch(/saldo negativo/)
    expect(motivoDaStaff(c, 'barato')).toBeNull()
    const meu = elenco(c).find((j) => podeRenovar(c, j.id) === null)!
    expect(motivoDosTermos(c, meu.id, c.mercado.contratos[meu.id]!.salario)).toBeNull()
  })

  it('a direção não contrata ninguém no vermelho', () => {
    const livre = { ...real.jogadores.find((j) => j.timeId === 'din')!, id: 'livre', nick: 'Livre', timeId: '' }
    const m = { ...real, jogadores: [...real.jogadores, livre] }
    const c = naSemana(nova(m, 'gra'), 11)
    const chegou = (x: Carreira) => negociarDaIA(x).mercado.movimentos.some((y) => y.para === 'gra')
    expect(chegou(comCaixa(c, -5))).toBe(false)
  })

  it('com a janela fechada, a direção não vende ninguém; com ela aberta, vende um por domingo', () => {
    const c = com(comCaixa(comReserva(nova(real, 'gra')), -50_000_000), { semanasNoVermelho: 7 })
    const fechada = virarSemana(naSemana(c, 12))
    expect(fechada.financas!.semanasNoVermelho).toBe(8)
    expect(fechada.mercado.movimentos.filter((m) => m.pelaDirecao)).toEqual([])
    const aberta = virarSemana(naSemana(c, 11))
    const vendas = aberta.mercado.movimentos.filter((m) => m.pelaDirecao)
    expect(vendas).toHaveLength(1)
    expect(vendas[0]).toMatchObject({ de: 'gra' })
    expect(vendas[0]!.valor).toBeGreaterThan(0)
    expect(aberta.financas!.extrato.vendas).toBe(vendas[0]!.valor)
    dinheiroConfere(aberta)
    // Antes do oitavo domingo, nada.
    expect(virarSemana(naSemana(com(c, { semanasNoVermelho: 6 }), 11)).mercado.movimentos.filter((m) => m.pelaDirecao)).toEqual([])
  })

  it('a direção nunca vende o único jogador de uma posição, e sem comprador nada acontece', () => {
    const minimo = nova(real, 'gra')
    const so = { ...minimo, mundo: { ...minimo.mundo, jogadores: minimo.mundo.jogadores.filter((j, i, l) => j.timeId !== 'gra' || l.findIndex((x) => x.timeId === 'gra' && x.posicao === j.posicao) === i) } }
    expect(venderPelaDirecao(naSemana(so, 11))).toEqual(naSemana(so, 11))
    const pobres = comReserva(minimo)
    const semCaixa = naSemana({ ...pobres, mercado: { ...pobres.mercado, caixa: Object.fromEntries(real.times.map((t) => [t.id, 0])) } }, 11)
    expect(venderPelaDirecao(semCaixa)).toEqual(semCaixa)
  })

  it('anos inteiros no vermelho terminam sem erro e sem posição vazia', () => {
    let c = comCaixa(nova(), -100_000_000)
    for (let ano = 0; ano < 3; ano++) {
      c = virarAno(passarDias(c, diasDoAno(mundo)))
      dinheiroConfere(c)
      expect(new Set(elenco(c).map((j) => j.posicao)).size).toBe(POSICOES.length)
    }
    expect(c.financas!.semanasNoVermelho).toBeGreaterThan(8)
  })

  it('os dias param no primeiro domingo negativo, e não no segundo', () => {
    let c = comCaixa(nova(), -1_000_000)
    const paradas: number[] = []
    while (c.dia < 21) {
      const antes = c.dia
      const r = avancarDia(c, (x) => placar((x.melhorDe + 1) / 2, 0))
      if (r.parada?.tipo === 'saldoNegativo') paradas.push(r.carreira.dia)
      c = r.parada?.tipo === 'minhaSerie' ? passarDias(r.carreira, antes + 1) : r.carreira
    }
    expect(paradas.length).toBeLessThanOrEqual(1)
    expect(c.financas!.semanasNoVermelho).toBe(3)
    expect(com(c, { semanasNoVermelho: 0 }).financas!.semanasNoVermelho).toBe(0)
    const positivo = virarSemana({ ...comCaixa(c, 5_000_000), dia: 28 })
    expect(positivo.financas!.semanasNoVermelho).toBe(0)
  })
})

describe('alerta do saldo', () => {
  it('chega no primeiro domingo negativo mesmo quando uma fase termina nele', () => {
    const rapido = (x: { melhorDe: number }) => placar((x.melhorDe + 1) / 2, 0)
    let c = nova(real, 'foc')
    let comFase = 0
    while (c.dia < diasDoAno(real)) {
      if (c.dia % 7 === 6) {
        const r = avancarDia(comCaixa(c, -50_000_000), rapido)
        if (r.parada?.tipo !== 'minhaSerie') {
          expect(r.alerta, `dia ${c.dia}`).toEqual({ tipo: 'saldoNegativo' })
          if (r.parada?.tipo === 'faseEncerrada') {
            comFase++
            expect(montarPasso(c, r.carreira, r.parada, r.alerta).alerta).toEqual({ tipo: 'saldoNegativo' })
          }
        }
      }
      c = passarDias(c, c.dia + 1)
    }
    expect(comFase).toBeGreaterThan(0)
  }, 60_000)
})

describe('orçamento do ano seguinte', () => {
  it('um time com orçamento zero na planilha vira o ano e reabre', () => {
    const c = virarAno(passarDias(nova({ ...mundo, times: mundo.times.map((t) => (t.id === 't16' ? { ...t, orcamento: 0 } : t)) }), diasDoAno(mundo)))
    expect(c.mercado.caixa['t16']).toBe(0)
    expect(JSON.parse(JSON.stringify(c)).financas.crescimento).toBe(1)
  })

  it('o que passa do limite do caixa na virada é previsto antes', () => {
    const c = { ...comCaixa(passarDias(nova(), diasDoAno(mundo)), 90_000_000) }
    const limite = limiteDaVirada(c)
    expect(virarAno(c).mercado.caixa['t16']).toBe(limite)
    // No meio do ano, conta também o que ainda vai entrar.
    const meio = passarDias(nova(), 28)
    expect(limiteDaVirada(meio)).toBeGreaterThanOrEqual(orcamentoDoAnoQueVem(meio))
  })

  const planilha = mundo.times[0]!.orcamento
  const comReceita = (valor: number, extra: Partial<Record<'vendas' | 'premios', number>> = {}) => {
    const c = nova()
    return com(c, { extrato: { ...c.financas!.extrato, cota: valor, ...extra } })
  }

  it('sobe até 15%, não cai além do da planilha, e ignora a venda de jogadores', () => {
    expect(orcamentoDoAnoQueVem(comReceita(planilha * 1.4))).toBe(Math.round(planilha * 1.15))
    expect(orcamentoDoAnoQueVem(comReceita(planilha * 1.05))).toBe(Math.round(planilha * 1.05))
    expect(orcamentoDoAnoQueVem(comReceita(planilha * 0.5))).toBe(planilha)
    expect(orcamentoDoAnoQueVem(comReceita(planilha, { vendas: 9e9 }))).toBe(planilha)
    expect(orcamentoDoAnoQueVem(com(comReceita(planilha * 9), { crescimento: 1.9 }))).toBe(planilha * 2)
    expect(orcamentoDoAnoQueVem(com(comReceita(planilha), { crescimento: 1.5 }))).toBe(Math.round(planilha * 1.35))
  })

  it('a virada aplica o orçamento novo ao limite do meu time', () => {
    const c = passarDias(nova(), diasDoAno(mundo))
    const novo = orcamentoDoAnoQueVem(c)
    expect(orcamentoDe(virarAno(c), 't16')).toBe(novo)
  })
})

describe('previsão', () => {
  it('sem prêmios, bônus nem negócios, é o caixa do fim do ano', () => {
    const c = com(nova(), { patrocinios: nova().financas!.patrocinios.map((p) => ({ ...p, pagoEm: 1 })) })
    const meio = { ...c, mercado: { ...c.mercado, cuido: true } }
    const { de, ate } = previsaoDoAno(meio)
    expect(de).toBe(ate)
    const fim = passarDias(meio, diasDoAno(mundo))
    const { extrato } = fim.financas!
    expect(fim.mercado.caixa['t16']! - extrato.premios - extrato.vendas - extrato.contratacoes).toBe(de)
  })

  it('soma as faixas do evento e dos lotes, e deixa de fora o que fica para o ano que vem', () => {
    const c = { ...nova(), dia: 7 }
    const antes = previsaoDoAno(c)
    const comTudo = previsaoDoAno(lancarProduto(marcarEvento(c, 'torneio', 5), { produto: 'camisa', quantidade: 100, preco: 150 }))
    expect(comTudo.ate - comTudo.de).toBeGreaterThan(0)
    expect(comTudo.ate).not.toBe(antes.ate)
    const tarde = { ...nova(), dia: diasDoAno(mundo) - 7 }
    const { custo } = marcarEvento(tarde, 'torneio', 17).financas!.evento!
    expect(previsaoDoAno(marcarEvento(tarde, 'torneio', 17))).toEqual({ de: previsaoDoAno(tarde).de - custo, ate: previsaoDoAno(tarde).ate - custo })
  })
})
