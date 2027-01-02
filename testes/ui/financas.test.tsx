// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { marcarEvento } from '../../src/mundo/eventos'
import { lancar, previsaoDoAno } from '../../src/mundo/financas'
import { ofertasPara } from '../../src/mundo/patrocinios'
import { diasDoAno, seriesDoDia } from '../../src/mundo/temporada'
import { encerrarLote, lancarProduto } from '../../src/mundo/produtos'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras } from '../../src/save/carreiras'
import { App } from '../../src/ui/App'
import { AlertaDoSaldo } from '../../src/ui/carreira/AlertaDoSaldo'
import { FimDoAno } from '../../src/ui/carreira/FimDoAno'
import { avancarDias } from '../../src/ui/carreira/avancarDias'
import { ToqueSeguro } from '../../src/ui/comum/ToqueSeguro'
import { faixaDeDinheiro, TelaFinancas, type AbaDasFinancas } from '../../src/ui/financas/TelaFinancas'
import { dinheiro } from '../../src/ui/nomes'
import { dinheiroConfere, placar } from '../mundo/apoio'
import { memoria, tocar } from './apoio'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = (): Carreira => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'financas' })
const com = (c: Carreira, parte: Partial<NonNullable<Carreira['financas']>>): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
/** O espaço de apoio vazio, com três ofertas. */
const comVaga = () => {
  const c = com(nova(), { patrocinios: nova().financas!.patrocinios.slice(0, 2), vagoDesde: { 2: 1 } })
  return com(c, { ofertas: ofertasPara(c, 2) })
}
const jogar = (c: { melhorDe: number }) => placar((c.melhorDe + 1) / 2, 0)
let atual: Carreira
function Tela({ c, serieAberta, inicial }: { c: Carreira; serieAberta: boolean; inicial: AbaDasFinancas }) {
  const [x, setX] = useState(c)
  atual = x
  return <ToqueSeguro espera={0}><TelaFinancas carreira={x} menu={null} serieAberta={serieAberta} mudar={(f) => setX(f)} inicial={inicial} /></ToqueSeguro>
}
function abrir(c: Carreira, inicial: AbaDasFinancas = 'Resumo', serieAberta = false) {
  cleanup()
  render(<Tela c={c} serieAberta={serieAberta} inicial={inicial} />)
}
const regiao = (nome: string) => within(screen.getByRole('region', { name: nome }))
const marcar = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }))
const campo = (nome: string) => screen.getByRole('textbox', { name: nome }) as HTMLInputElement

describe('dinheiro', () => {
  it('negativos são abreviados como os positivos', () => {
    expect([-1_200_000, -5_000, -7, 0].map(dinheiro)).toEqual(['-R$ 1,2 mi', '-R$ 5 mil', '-R$ 7', 'R$ 0'])
    expect(faixaDeDinheiro({ de: 1_000, ate: 2_000 })).toBe('R$ 1 mil a R$ 2 mil')
    expect(faixaDeDinheiro({ de: 5, ate: 5 })).toBe('R$ 5')
  })
})

describe('resumo', () => {
  it('na primeira semana, abre sem gráfico, sem extrato e sem ano passado', () => {
    abrir(nova())
    expect(screen.getByText(/O gráfico começa no primeiro domingo/)).toBeTruthy()
    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Ano passado' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Torcida' }).textContent).toMatch(/mil fãs/)
  })

  it('o extrato mostra cada categoria com sinal, receitas primeiro, e soma o caixa', () => {
    const c = lancar(lancar(lancar(nova(), 'salarios', -400_000), 'cota', 900_000), 'staff', -50_000)
    abrir({ ...c, dia: 7, financas: { ...c.financas!, saldos: [c.mercado.caixa.gra!] } })
    const linhas = regiao('Extrato').getAllByRole('listitem').map((x) => x.textContent!)
    expect(linhas).toEqual([expect.stringMatching(/Cota da liga.*\+R\$ 900 mil/), expect.stringMatching(/Salários.*-R\$ 400 mil/), expect.stringMatching(/Staff.*-R\$ 50 mil/)])
    expect(regiao('Extrato').getByText(/Resultado/).textContent).toMatch(/\+R\$ 450 mil/)
    dinheiroConfere(c)
  })

  it('o gráfico diz a semana e o caixa de cada domingo', () => {
    const c = { ...com(nova(), { saldos: [1_000_000, 2_000_000, -300_000] }), dia: 21 }
    abrir(c)
    expect(screen.getByText('Semana 3: -R$ 300 mil')).toBeTruthy()
    fireEvent.change(screen.getByRole('slider', { name: 'Semana' }), { target: { value: '1' } })
    expect(screen.getByText('Semana 2: R$ 2 mi')).toBeTruthy()
    // Uma carreira antiga, aberta no meio do ano: só o último domingo.
    abrir({ ...com(nova(), { saldos: [5_000] }), dia: 70 })
    expect(screen.getByText('Semana 10: R$ 5 mil')).toBeTruthy()
  })

  it('a previsão diz o que deixa de fora', () => {
    const c = nova()
    abrir(c)
    expect(screen.getByRole('region', { name: 'Caixa' }).textContent).toContain(`Fim do ano: ${faixaDeDinheiro(previsaoDoAno(c))}`)
    expect(regiao('Caixa').getByText(/sem contar prêmios, bônus e novos negócios/i)).toBeTruthy()
  })

  it('os motivos da aprovação aparecem com o nome de quem chegou ou saiu', () => {
    abrir(com(nova(), { aprovacao: 41.6, motivos: [{ tipo: 'saida', aprovacao: -8, nick: 'Fulano' }, { tipo: 'vitorias', aprovacao: 2.35 }] }))
    const torcida = regiao('Torcida')
    expect(torcida.getByText('42')).toBeTruthy()
    expect(torcida.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['Saída de Fulano-8', 'Vitórias+2,4'])
  })

  it('com o saldo negativo, diz o que está bloqueado e quantas semanas faltam', () => {
    const c = lancar(nova(), 'organizacao', -10_000_000)
    abrir(com(c, { semanasNoVermelho: 3 }))
    expect(screen.getByRole('alert').textContent).toMatch(/Contratações, eventos e produtos.*5 domingos/)
    abrir(com(c, { semanasNoVermelho: 9 }))
    expect(screen.getByRole('alert').textContent).toMatch(/um jogador por semana.*janela/)
  })
})

describe('patrocínios', () => {
  it('assinar pede confirmação, mostra a marca no espaço e muda a carreira', () => {
    const c = comVaga()
    abrir(c, 'Patrocínios')
    expect(regiao('Apoio').getByText(/direção escolhe em 3 semanas/)).toBeTruthy()
    fireEvent.click(regiao('Apoio').getByRole('button', { name: 'Ver ofertas' }))
    const oferta = c.financas!.ofertas[2]!
    tocar(`Assinar com ${oferta.marca}`)
    expect(atual.financas!.ofertas).toHaveLength(3)
    tocar(`Confirmar ${oferta.marca}`)
    expect(atual.financas!.ofertas).toEqual([])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(regiao('Apoio').getByText(oferta.marca)).toBeTruthy()
  })

  it('a meta mostra o progresso e, depois de paga, que o bônus foi recebido', () => {
    const [p, q, r] = nova().financas!.patrocinios
    const metas = [{ ...p!, meta: { tipo: 'fas', quantos: 300_000 } }, { ...q!, pagoEm: 1 }, { ...r!, meta: { tipo: 'posicao', ate: 3 } }] as const
    abrir(com(nova(), { patrocinios: [...metas] }), 'Patrocínios')
    expect(regiao('Principal').getByText(/Ter 300 mil fãs no fim da temporada/)).toBeTruthy()
    expect(regiao('Principal').getByText(/Hoje: 213,9 mil/)).toBeTruthy()
    expect(regiao('Camisa').getByText('Bônus recebido')).toBeTruthy()
    expect(regiao('Apoio').getByText(/Terminar uma etapa da liga até o 3º lugar/)).toBeTruthy()
  })

  it('com a série em andamento, não assina e explica', () => {
    abrir(comVaga(), 'Patrocínios', true)
    fireEvent.click(regiao('Apoio').getByRole('button', { name: 'Ver ofertas' }))
    expect(screen.getByText(/Termine a série de hoje/)).toBeTruthy()
    for (const b of screen.getAllByRole('button', { name: /^Assinar com/ })) expect((b as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('eventos', () => {
  it('marca depois de confirmar, com custo e faixa na tela, e cancela com a devolução à vista', () => {
    abrir(nova(), 'Eventos')
    marcar('Torneio amador')
    fireEvent.click(screen.getByRole('button', { name: 'Uma semana depois' }))
    expect(screen.getByText(/Semana 4/)).toBeTruthy()
    expect(regiao('Marcar evento').getByText(/^R\$ .* a R\$ .*$/)).toBeTruthy()
    expect(screen.getByText(/com os fãs e a aprovação de hoje/i)).toBeTruthy()
    tocar('Marcar evento')
    expect(atual.financas!.evento).toBeNull()
    tocar(/^Confirmar/)
    expect(atual.financas!.evento).toMatchObject({ tipo: 'torneio', semana: 4 })
    dinheiroConfere(atual)
    tocar('Cancelar evento')
    expect(screen.getByText(/devolve/i).textContent).toMatch(/R\$/)
    tocar('Confirmar cancelamento')
    expect(atual.financas!.evento).toBeNull()
    dinheiroConfere(atual)
  })

  it('com aprovação baixa, diz que pode dar prejuízo', () => {
    abrir(com(nova(), { aprovacao: 10 }), 'Eventos')
    expect(regiao('Marcar evento').getAllByText(/prejuízo/i).length).toBeGreaterThan(0)
  })

  it('os últimos eventos mostram o resultado', () => {
    abrir(com(nova(), { eventosFeitos: [{ tipo: 'encontro', semana: 1, custo: 10_000, renda: 14_000, fas: 0, aprovacao: 3 }] }), 'Eventos')
    expect(regiao('Últimos eventos').getByText(/Encontro com fãs/).closest('li')!.textContent).toMatch(/\+R\$ 4 mil/)
  })
})

describe('produtos', () => {
  const vendas = () => regiao('Novo lote').getByText('Vendas').closest('div')!.textContent!

  it('mudar o preço muda a faixa de vendas', () => {
    abrir(nova(), 'Produtos')
    fireEvent.change(campo('Quantidade'), { target: { value: '9000' } })
    const antes = vendas()
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar o preço' }))
    expect(vendas()).not.toBe(antes)
  })

  it('campo vazio ou com letras desliga o botão com o motivo, sem NaN na tela', () => {
    abrir(nova(), 'Produtos')
    for (const value of ['', 'abc', '5']) {
      fireEvent.change(campo('Quantidade'), { target: { value } })
      expect(screen.queryByRole('button', { name: 'Lançar' })).toBeNull()
      expect(screen.getByText(/lote mínimo é de 10/)).toBeTruthy()
      expect(document.body.textContent).not.toMatch(/NaN|Infinity/)
    }
  })

  it('a coleção pede um jogador, lança depois de confirmar, e o lote aparece à venda', () => {
    abrir(nova(), 'Produtos')
    marcar('Coleção de um jogador')
    const j = mundo.jogadores.find((x) => x.timeId === 'gra')!
    fireEvent.change(screen.getByRole('combobox', { name: 'Jogador' }), { target: { value: j.id } })
    tocar('Lançar')
    expect(atual.financas!.lotes).toEqual([])
    tocar(/^Confirmar/)
    expect(atual.financas!.lotes[0]).toMatchObject({ produto: 'colecao', jogador: { nick: j.nick } })
    dinheiroConfere(atual)
    expect(regiao('À venda').getByText(new RegExp(j.nick))).toBeTruthy()
  })

  it('o lote de quem saiu do time continua com o nome, e encerrar mostra quanto volta', () => {
    const j = mundo.jogadores.find((x) => x.timeId === 'gra')!
    const c = lancarProduto(nova(), { produto: 'colecao', jogadorId: j.id, quantidade: 20, preco: 240 })
    abrir({ ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.filter((x) => x.id !== j.id) } }, 'Produtos')
    expect(regiao('À venda').getByText(new RegExp(j.nick))).toBeTruthy()
    tocar('Encerrar lote')
    tocar(/^Confirmar/)
    expect(atual.financas!.lotes[0]!.sobra).toBe(20)
    dinheiroConfere(atual)
  })
})

describe('textos que dependem do dia', () => {
  const vermelho = (dia: number, semanasNoVermelho: number) => com({ ...lancar(nova(), 'organizacao', -50_000_000), dia }, { semanasNoVermelho })
  it('a venda da direção diz se a janela está aberta ou quando abre', () => {
    abrir(vermelho(12 * 7, 9))
    expect(screen.getByRole('alert').textContent).toMatch(/A próxima abre na semana 23\./)
    cleanup()
    abrir(vermelho(10 * 7, 9))
    expect(screen.getByRole('alert').textContent).toMatch(/A janela está aberta até a semana 11\./)
    cleanup()
    abrir(vermelho(12 * 7, 2))
    expect(screen.getByRole('alert').textContent).toMatch(/6 domingos.*só com a janela aberta/)
  })

  it('o resumo avisa quando a virada vai recolher parte do caixa', () => {
    abrir(nova())
    expect(screen.queryByText(/fica com a organização/)).toBeNull()
    cleanup()
    abrir(lancar(nova(), 'vendas', 90_000_000))
    expect(screen.getByText(/Na virada, o caixa guarda até cerca de R\$.*fica com a organização/)).toBeTruthy()
  })

  it('o fim do ano diz quanto fica com a organização', () => {
    const c = lancar(nova(), 'vendas', 90_000_000)
    const competicoes = Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['gra'] }]))
    render(<FimDoAno carreira={{ ...c, dia: diasDoAno(mundo), temporada: { ...c.temporada, competicoes } }} menu={null} exportar={() => {}} virar={() => {}} />)
    expect(screen.getByRole('region', { name: 'Caixa' }).textContent).toMatch(/ficam com a organização/)
  })

  it('quem já saiu não aparece como ídolo, e a coleção dele acaba no domingo', () => {
    const j = mundo.jogadores.find((x) => x.timeId === 'gra')!
    const c = com(lancarProduto(nova(), { produto: 'colecao', jogadorId: j.id, quantidade: 20, preco: 240 }), { idolos: [j.id] })
    const saiu = { ...c, mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((x) => (x.id === j.id ? { ...x, timeId: 'din' } : x)) } }
    abrir(saiu)
    expect(screen.queryByText(/Ídolos da torcida/)).toBeNull()
    cleanup()
    abrir(saiu, 'Produtos')
    expect(regiao('À venda').getByText(/Acaba no domingo/)).toBeTruthy()
    const fechado = encerrarLote(saiu, saiu.financas!.lotes[0]!.id)
    expect(previsaoDoAno(saiu)).toEqual(previsaoDoAno(fechado))
  })
})

describe('alerta', () => {
  it('a venda da direção diz quem saiu, para onde e por quanto', () => {
    const c = lancar(nova(), 'organizacao', -50_000_000)
    const para = mundo.times.find((t) => t.id !== 'gra')!
    const vendido = { semana: 1, jogadorId: 'x', nick: 'Fulano', de: 'gra', para: para.id, valor: 800_000, pelaDirecao: true as const }
    render(<ToqueSeguro espera={0}><AlertaDoSaldo carreira={{ ...c, mercado: { ...c.mercado, movimentos: [vendido] } }} alerta={{ tipo: 'vendaDaDirecao', jogadorId: 'x' }} fechar={() => {}} ver={() => {}} /></ToqueSeguro>)
    expect(screen.getByRole('dialog', { name: 'A direção vendeu um jogador' }).textContent).toContain(`Fulano foi para ${para.nome} por R$ 800 mil`)
  })
})

describe('no jogo', () => {
  async function abrirCarreira(c: Carreira) {
    const fabrica = new IDBFactory()
    const carreiras = criarCarreiras({ banco: criarBanco(fabrica) })
    await carreiras.guardar(1, c)
    render(<App mundo={mundo} carreiras={carreiras} guarda={memoria()} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0} avancador={{ avancar: (c, passo) => avancarDias(c, { passo, parou: () => false, jogar }), parar: () => {}, pular: () => {} }} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Carreira de Zé/ }))
    await screen.findByRole('navigation', { name: 'Menu da carreira' })
    return () => criarCarreiras({ banco: criarBanco(fabrica) }).abrir(1)
  }

  it('o caixa do Início abre Finanças, e um evento marcado continua lá ao reabrir, com o custo cobrado uma vez', async () => {
    const reabrir = await abrirCarreira(nova())
    tocar(/^Caixa/)
    expect(screen.getByRole('heading', { name: 'Finanças' })).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Eventos' }))
    tocar('Marcar evento')
    tocar(/^Confirmar/)
    await new Promise((r) => setTimeout(r, 100))
    const r = await reabrir()
    if (!r.ok) throw new Error(r.motivo)
    const esperado = marcarEvento(nova(), 'encontro', 3)
    expect(r.carreira.financas!.evento).toEqual(esperado.financas!.evento)
    expect(r.carreira.mercado.caixa.gra).toBe(esperado.mercado.caixa.gra)
  })

  it('Som e Sair ficam em Opções', async () => {
    await abrirCarreira(nova())
    tocar('Opções')
    tocar('Sair da carreira')
    expect(await screen.findByRole('button', { name: /^Carreira de Zé/ })).toBeTruthy()
  })

  it('o primeiro domingo no vermelho abre uma folha que leva a Finanças', async () => {
    // Um time sem série no primeiro domingo, para o dia só avançar.
    const jogam = new Set(seriesDoDia(nova().temporada, 6).flatMap(({ serie }) => [serie.a, serie.b]))
    const timeId = mundo.times.find((t) => !jogam.has(t.id))!.id
    await abrirCarreira({ ...lancar(criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente: 'financas' }), 'organizacao', -50_000_000), dia: 6 })
    tocar('Avançar')
    const folha = within(await screen.findByRole('dialog', { name: 'Saldo negativo' }))
    fireEvent.click(folha.getByRole('button', { name: 'Ver finanças' }))
    expect(screen.getByRole('heading', { name: 'Finanças' })).toBeTruthy()
  })
})
