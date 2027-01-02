// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import type { PropostaRecebida } from '../../src/mundo/contratos'
import { aceitaOTime, buscar, custoDeDispensar, impedimento, motivoParaDispensar, pedidoDoClube } from '../../src/mundo/negociar'
import { semanaAbsoluta } from '../../src/mundo/temporada'
import { escalarNaCarreira } from '../../src/mundo/vestiario'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras } from '../../src/save/carreiras'
import { App } from '../../src/ui/App'
import { ToqueSeguro } from '../../src/ui/comum/ToqueSeguro'
import { dinheiro } from '../../src/ui/nomes'
import { TelaMercado, type AbaDoMercado } from '../../src/ui/mercado/TelaMercado'
import { memoria, tocar } from './apoio'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = (dia = 41 * 7): Carreira => ({ ...criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'mercado' }), dia })
/** Dinheiro de sobra, para a compra só depender da conversa. */
const rico = (c: Carreira): Carreira => ({
  ...c, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, gra: 1e9 } }, mundo: { ...c.mundo, times: c.mundo.times.map((t) => (t.id === 'gra' ? { ...t, orcamento: 1e9 } : t)) },
})
const elenco = (c: Carreira) => c.mundo.jogadores.filter((j) => j.timeId === 'gra')
/** Alguém de outro time que pode vir hoje. */
const alvoDe = (c: Carreira) => c.mundo.jogadores.find((j) => j.timeId !== 'gra' && j.timeId !== '' && j.regiaoId === 'brasil' && impedimento(c, j.id) === null)!

let atual: Carreira
function Tela({ c, serieAberta, inicial }: { c: Carreira; serieAberta: boolean; inicial: AbaDoMercado }) {
  const [x, setX] = useState(c)
  atual = x
  return <ToqueSeguro espera={0}><TelaMercado carreira={x} menu={null} serieAberta={serieAberta} mudar={(f) => setX(f)} inicial={inicial} /></ToqueSeguro>
}
function abrir(c: Carreira, inicial: AbaDoMercado = 'Buscar', serieAberta = false) {
  cleanup()
  render(<Tela c={c} serieAberta={serieAberta} inicial={inicial} />)
}
const linhas = () => within(screen.getByRole('table', { name: 'Jogadores' })).getAllByRole('row').slice(1)
const escrever = (texto: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Nome' }), { target: { value: texto } })
const escolher = (filtro: string, valor: string) => fireEvent.change(screen.getByRole('combobox', { name: filtro }), { target: { value: valor } })
const abrirFicha = (nick: string) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${nick},`) }))
  return within(screen.getByRole('dialog', { name: nick }))
}
function procurar(nick: string) {
  escrever(nick)
  return abrirFicha(nick)
}

describe('o topo', () => {
  it('mostra caixa, folha e a janela', () => {
    const c = nova()
    abrir(c)
    const topo = within(screen.getByRole('list', { name: 'Finanças' }))
    expect(topo.getByText(dinheiro(c.mercado.caixa.gra!))).toBeTruthy()
    expect(topo.getByText(/^\d+% do orçamento$/)).toBeTruthy()
    expect(topo.getByText('Aberta até a semana 48')).toBeTruthy()
    abrir(nova(0))
    expect(screen.getByText('Abre na semana 11')).toBeTruthy()
  })
})

describe('busca', () => {
  it('começa nos jogadores da minha liga que eu posso pagar', () => {
    const c = nova()
    abrir(c)
    const daLiga = new Set(mundo.times.filter((t) => t.ligaId === mundo.times.find((x) => x.id === 'gra')!.ligaId).map((t) => t.id))
    const esperados = buscar(c, { texto: '', precoMaximo: c.mercado.caixa.gra! }).filter((x) => x.jogador.timeId === '' || daLiga.has(x.jogador.timeId))
    expect(linhas()).toHaveLength(Math.min(60, esperados.length))
  })

  it('os jogadores sem time aparecem com a região, e a liga filtra por ela', () => {
    const c = nova()
    abrir(c)
    escolher('Situação', 'livre')
    expect(linhas()).toHaveLength(60)
    escolher('Liga', 'coreia')
    expect(linhas()).toHaveLength(10)
    for (const l of linhas()) expect(l.textContent).toMatch(/Sem time.*Coreia.*Livre/)
  })

  it('nome e posição combinam os filtros', () => {
    const c = nova()
    abrir(c)
    escolher('Posição', 'meio')
    escrever('a')
    const esperados = buscar(c, { texto: 'a', posicao: 'meio' })
    expect(linhas()).toHaveLength(Math.min(60, esperados.length))
    expect(linhas().every((l) => /Meio/.test(l.textContent!))).toBe(true)
    escrever('nome que não existe')
    expect(screen.getByText('Ninguém com estes filtros.')).toBeTruthy()
  })
})

describe('negociar', () => {
  it('comprar passa pelo clube e pelo jogador, e o elenco ganha o reforço', () => {
    const c = rico(nova())
    const j = alvoDe(c)
    abrir(c)
    const f = procurar(j.nick)
    expect(f.getByText(/O clube pede/).textContent).toContain(`O clube pede ${dinheiro(pedidoDoClube(c, j.id))}.`)
    expect(f.queryByRole('button', { name: 'Assinar' })).toBeNull()
    fireEvent.click(f.getByRole('button', { name: 'Fazer oferta' }))
    fireEvent.click(f.getByRole('radio', { name: '3 anos' }))
    fireEvent.click(f.getByRole('button', { name: 'Assinar' }))
    expect(elenco(atual).map((x) => x.id)).toContain(j.id)
    expect(atual.mercado.contratos[j.id]!.fim).toBe(1 + 3)
    expect(atual.mercado.caixa.gra).toBeLessThan(c.mercado.caixa.gra!)
    expect(f.getByText(`${j.nick} assinou e já é do seu time.`)).toBeTruthy()
  })

  it('uma oferta baixa traz uma contraproposta e gasta uma rodada', () => {
    const c = rico(nova())
    const j = alvoDe(c)
    abrir(c)
    const f = procurar(j.nick)
    for (let n = 0; n < 5; n++) fireEvent.click(f.getByRole('button', { name: 'Diminuir a oferta' }))
    fireEvent.click(f.getByRole('button', { name: 'Fazer oferta' }))
    expect(atual.mercado.conversas[j.id]!.rodadas).toBe(1)
    expect(f.getByText(/O clube recusou/)).toBeTruthy()
    expect(f.getByText(/Restam 2 ofertas/)).toBeTruthy()
  })

  it('pagar a multa pula o acordo com o clube', () => {
    const c = rico(nova())
    const j = alvoDe(c)
    abrir(c)
    const f = procurar(j.nick)
    fireEvent.click(f.getByRole('button', { name: `Pagar a multa, ${dinheiro(c.mercado.contratos[j.id]!.multa)}` }))
    fireEvent.click(f.getByRole('button', { name: 'Assinar' }))
    expect(atual.mercado.caixa.gra).toBe(1e9 - c.mercado.contratos[j.id]!.multa)
  })

  it('com a série de hoje aberta, a tela explica e não deixa assinar', () => {
    const c = rico(nova())
    const j = alvoDe(c)
    abrir(c, 'Buscar', true)
    const f = procurar(j.nick)
    expect(f.getByText('Termine a série de hoje para contratar ou vender.')).toBeTruthy()
    expect(f.queryByRole('button', { name: 'Fazer oferta' })).toBeNull()
  })

  it('fora da janela, a busca funciona e a ficha diz quando abre', () => {
    const c = nova(0)
    abrir(c)
    const j = c.mundo.jogadores.find((x) => x.timeId !== 'gra' && aceitaOTime(c, x, 'gra'))!
    const f = procurar(j.nick)
    expect(f.getByText('A janela abre na semana 11.')).toBeTruthy()
    expect(f.queryByRole('button', { name: 'Fazer oferta' })).toBeNull()
  })

  it('com a janela fechada no fim do ano, quem está no último ano assina para a próxima temporada', () => {
    const c = rico(nova(30 * 7))
    const j = c.mundo.jogadores.find((x) => x.timeId !== 'gra' && x.regiaoId === 'brasil' && impedimento(c, x.id) === null)!
    abrir(c)
    const f = procurar(j.nick)
    fireEvent.click(f.getByRole('button', { name: 'Assinar' }))
    expect(atual.mercado.preContratos[j.id]?.timeId).toBe('gra')
    expect(f.getByText(`${j.nick} assinou e chega na próxima temporada.`)).toBeTruthy()
  })
})

describe('contratos', () => {
  it('vêm do fim mais próximo ao mais distante, e renovar soma os anos', () => {
    const c = rico(nova())
    abrir(c, 'Contratos')
    const ordem = within(screen.getByRole('table', { name: 'Contratos' })).getAllByRole('row').slice(1).map((l) => Number(/temporada (\d)/i.exec(l.textContent!)![1]))
    expect(ordem).toHaveLength(elenco(c).length)
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b))
    const j = elenco(c).find((x) => c.mercado.contratos[x.id]!.fim === 1)!
    const f = abrirFicha(j.nick)
    fireEvent.click(f.getByRole('button', { name: 'Renovar' }))
    fireEvent.click(f.getByRole('button', { name: 'Assinar' }))
    expect(atual.mercado.contratos[j.id]!.fim).toBe(3)
    expect(f.getByText(`${j.nick} renovou até a temporada 3.`)).toBeTruthy()
  })

  it('pôr à venda e não renovar ligam e desligam', () => {
    const c = nova()
    const j = elenco(c)[0]!
    abrir(c, 'Contratos')
    const f = abrirFicha(j.nick)
    fireEvent.click(f.getByRole('button', { name: 'Pôr à venda' }))
    expect(atual.mercado.aVenda).toEqual([j.id])
    fireEvent.click(f.getByRole('button', { name: 'Tirar da venda' }))
    expect(atual.mercado.aVenda).toEqual([])
    fireEvent.click(f.getByRole('button', { name: 'Não renovar' }))
    expect(atual.mercado.naoRenovar).toEqual([j.id])
  })

  it('a chave da direção liga e desliga, e negociar com alguém de fora desliga', () => {
    const c = rico(nova())
    abrir(c, 'Contratos')
    const chave = () => screen.getByRole('checkbox', { name: 'A direção contrata por você' }) as HTMLInputElement
    expect(chave().checked).toBe(true)
    fireEvent.click(chave())
    expect([chave().checked, atual.mercado.cuido]).toEqual([false, true])
    fireEvent.click(chave())
    expect([chave().checked, atual.mercado.cuido]).toEqual([true, false])
    fireEvent.click(screen.getByRole('tab', { name: 'Buscar' }))
    fireEvent.click(procurar(alvoDe(c).nick).getByRole('button', { name: 'Fazer oferta' }))
    expect(atual.mercado.cuido).toBe(true)
  })

  it('dispensar mostra o custo, pede confirmação e paga até o fim do ano', () => {
    const c = rico(nova())
    const j = elenco(c).find((x) => motivoParaDispensar(c, x.id) === null)!
    abrir(c, 'Contratos')
    const f = abrirFicha(j.nick)
    fireEvent.click(f.getByRole('button', { name: 'Dispensar' }))
    expect(atual).toBe(c)
    expect(f.getByText(new RegExp(`${dinheiro(custoDeDispensar(c, j.id)).replace('$', '\\$')}`))).toBeTruthy()
    fireEvent.click(f.getByRole('button', { name: `Dispensar ${j.nick}` }))
    expect(elenco(atual).map((x) => x.id)).not.toContain(j.id)
    expect(atual.mercado.caixa.gra).toBe(1e9 - custoDeDispensar(c, j.id))
    expect(f.getByRole('status').textContent).toBe(`${j.nick} saiu do time.`)
  })

  it('quem chegou nesta janela não recebe ofertas, e a tela diz', () => {
    const c = rico(nova())
    const j = elenco(c)[0]!
    abrir({ ...c, mercado: { ...c.mercado, movimentos: [{ semana: semanaAbsoluta(c), jogadorId: j.id, nick: j.nick, de: '', para: 'gra', valor: 0 }, { semana: semanaAbsoluta(c), jogadorId: 'z', nick: 'Zé Ninguém', de: 'gra', para: '', valor: 0 }] } }, 'Contratos')
    expect(abrirFicha(j.nick).getByText(/chegou nesta janela/)).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Propostas' }))
    expect(screen.getByText('Zé Ninguém').closest('li')!.textContent).toMatch(/contrato ser encerrado/)
  })

  it('com a série aberta ou sem outro na posição, não dá para dispensar', () => {
    const c = rico(nova())
    const j = elenco(c).find((x) => motivoParaDispensar(c, x.id) === null)!
    abrir(c, 'Contratos', true)
    expect((abrirFicha(j.nick).getByRole('button', { name: 'Dispensar' }) as HTMLButtonElement).disabled).toBe(true)
    const so = { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((x) => x.timeId !== 'gra' || x.posicao !== j.posicao || x.id === j.id) } }
    abrir(so, 'Contratos')
    const f = abrirFicha(j.nick)
    expect((f.getByRole('button', { name: 'Dispensar' }) as HTMLButtonElement).disabled).toBe(true)
    expect(f.getByText(/outro jogador na posição/)).toBeTruthy()
  })
})

describe('propostas', () => {
  const comProposta = (extra: Partial<PropostaRecebida> = {}): Carreira => {
    const c = nova()
    const j = elenco(c)[0]!
    const caixa = { ...c.mercado.caixa, pan: 1e9 }
    return {
      ...c, mundo: { ...c.mundo, times: c.mundo.times.map((t) => (t.id === 'pan' ? { ...t, orcamento: 1e9 } : t)) },
      mercado: { ...c.mercado, caixa, propostas: [{ id: 'p', jogadorId: j.id, timeId: 'pan', valor: 2_000_000, tipo: 'compra', ate: semanaAbsoluta(c), ...extra }] },
    }
  }

  it('recusar tira ela da lista e não muda o elenco', () => {
    const c = comProposta()
    abrir(c, 'Propostas')
    tocar('Recusar')
    expect(atual.mercado.propostas).toEqual([])
    expect(elenco(atual)).toEqual(elenco(c))
    expect(screen.getByText(/Nenhuma proposta/)).toBeTruthy()
  })

  it('aceitar pede confirmação, vende e cobre a posição', () => {
    const c = comProposta()
    const j = elenco(c)[0]!
    abrir(c, 'Propostas')
    tocar('Aceitar')
    expect(atual).toBe(c)
    tocar(`Vender ${j.nick}`)
    expect(elenco(atual).map((x) => x.id)).not.toContain(j.id)
    expect(atual.mercado.caixa.gra).toBe(c.mercado.caixa.gra! + 2_000_000)
    expect(() => escalarNaCarreira(atual, 'gra')).not.toThrow()
    expect(within(screen.getByRole('list', { name: 'Últimas transferências' })).getByText(j.nick)).toBeTruthy()
  })

  it('pedir demais faz o time desistir, e a tela diz', () => {
    const c = comProposta()
    abrir(c, 'Propostas')
    tocar('Pedir mais')
    for (let n = 0; n < 5; n++) tocar('Aumentar o pedido')
    tocar('Enviar pedido')
    expect(atual.mercado.propostas).toEqual([])
    expect(elenco(atual)).toEqual(elenco(c))
    expect(screen.getByText(/desistiu/)).toBeTruthy()
  })

  it('no pré-contrato, a saída é renovar antes', () => {
    const c = rico(comProposta({ tipo: 'preContrato', valor: 0 }))
    abrir(c, 'Propostas')
    expect(screen.queryByRole('button', { name: 'Recusar' })).toBeNull()
    tocar('Renovar')
    expect(screen.getByRole('dialog', { name: elenco(c)[0]!.nick })).toBeTruthy()
  })
})

it('depois de contratar e reabrir a vaga, o jogador e o caixa estão certos', async () => {
  const c = rico(nova())
  const j = alvoDe(c)
  const fabrica = new IDBFactory()
  const carreiras = () => criarCarreiras({ banco: criarBanco(fabrica) })
  await carreiras().guardar(1, c)
  render(<App mundo={mundo} carreiras={carreiras()} guarda={memoria()} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0}
    avancador={{ avancar: async () => {}, parar: () => {}, pular: () => {} }} />)
  fireEvent.click(await screen.findByRole('button', { name: /^Carreira de Zé/ }))
  await screen.findByRole('navigation', { name: 'Menu da carreira' })
  tocar('Mercado')
  const f = procurar(j.nick)
  fireEvent.click(f.getByRole('button', { name: 'Fazer oferta' }))
  fireEvent.click(f.getByRole('button', { name: 'Assinar' }))
  await f.findByText(/já é do seu time/)
  await expect.poll(async () => {
    const r = await carreiras().abrir(1)
    return r.ok && r.carreira.mercado.movimentos.length
  }).toBe(1)
  const aberta = await carreiras().abrir(1)
  if (!aberta.ok) throw new Error('A vaga não abriu.')
  expect(elenco(aberta.carreira).map((x) => x.id)).toContain(j.id)
  expect(aberta.carreira.mercado.movimentos.at(-1)).toMatchObject({ jogadorId: j.id, para: 'gra' })
  expect(aberta.carreira.mercado.caixa.gra).toBe(1e9 - aberta.carreira.mercado.movimentos.at(-1)!.valor)
  expect(calcularOver(elenco(aberta.carreira).find((x) => x.id === j.id)!)).toBe(calcularOver(j))
}, 20_000)
