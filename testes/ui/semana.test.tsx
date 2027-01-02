// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { ESTADO } from '../../src/motor/constantes'
import type { Patch } from '../../src/motor/draft'
import { criarCarreira, criarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras } from '../../src/save/carreiras'
import type { Atributo, Mundo } from '../../src/tipos'
import { App } from '../../src/ui/App'
import { Inicio } from '../../src/ui/carreira/Inicio'
import { Avisos } from '../../src/ui/carreira/Semana'
import { minhaFase, tabelaDaFase } from '../../src/mundo/consultas'
import { agendaDeTreinos } from '../../src/mundo/treinos'
import { Draft } from '../../src/ui/draft/Draft'
import { TelaMundo } from '../../src/ui/mundo/Mundo'
import { FichaTime } from '../../src/ui/time/FichaTime'
import { jogarAte, novo } from '../dia/apoio'
import { packComTorneio } from '../pack/packTeste'
import { memoria, tocar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
const livre = { id: 'livre', nome: 'Livre', timeId: '', funcao: 'tecnico', qualidade: 50 } as const
interface Cena { cansados?: string[]; patch?: Partial<Carreira['vestiario']['patch']>; subiu?: [string, Atributo][]; caiu?: string; dia?: number; mundo?: Mundo }
function cena({ cansados = [], patch = {}, subiu = [], caiu, dia = 0, mundo: m = mundo }: Cena = {}): Carreira {
  const c = { ...criarCarreira(m, { id: 'c', manager: 'Zé', timeId: 't8', semente: 'semana' }), dia }
  const v = c.vestiario
  // Sem contratos no fim, que também são aviso.
  const contratos = Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: 3 }]))
  return {
    ...c, mercado: { ...c.mercado, contratos }, vestiario: {
      ...v, patch: { ...v.patch, ...patch },
      jogadores: { ...v.jogadores, ...Object.fromEntries(cansados.map((id) => [id, { ...v.jogadores[id]!, energia: ESTADO.energiaMinima * 0.7 }])) },
      relatorio: [...subiu.map(([jogadorId, atributo]) => ({ jogadorId, atributo, de: 70, para: 71 })), ...(caiu ? [{ jogadorId: caiu, atributo: 'farm' as const, de: 70, para: 69 }] : [])],
    },
  }
}
const anunciado = { proximo: { semana: 5, mudancas: { c1: 0.02, c2: -0.03 } satisfies Patch } }
const avisos = () => screen.queryAllByRole('listitem').map((x) => x.textContent!)
const mostrar = (c: Carreira) => { cleanup(); render(<Avisos carreira={c} ir={() => {}} />) }

describe('avisos do Início', () => {
  it('sem nada a dizer, nada aparece', () => {
    mostrar(cena({ caiu: 't8-topo' }))
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('no máximo três avisos, os mais importantes primeiro', () => {
    const naJanela = { dia: 12 * 7 + 1, mundo: { ...mundo, staff: [livre] } }
    mostrar(cena({ ...naJanela, cansados: ['t8-topo'], patch: { proximo: { semana: 14, mudancas: {} } }, subiu: [['t8-meio', 'mecanica']] }))
    expect(avisos()).toHaveLength(3)
    expect(avisos()[0]).toMatch(/Nick t8 topo.*Energia 30%/)
    expect(avisos()[1]).toMatch(/Janela aberta.*semana 14/)
    expect(avisos()[2]).toMatch(/patch.*semana 14/i)
    // No dia em que a janela principal abre, ela vem antes.
    mostrar(cena({ ...naJanela, dia: 12 * 7, cansados: ['t8-topo'] }))
    expect(avisos()[0]).toMatch(/Janela aberta/)
    mostrar(cena({ subiu: [['t8-meio', 'mecanica']] }))
    expect(avisos()).toEqual([expect.stringMatching(/Nick t8 meio.*Mecânica/)])
  })

  it('o cansaço dos outros times não aparece', () => {
    mostrar(cena({ cansados: ['t1-topo'] }))
    expect(avisos()).toEqual([])
  })

  const finan = (parte: Partial<NonNullable<Carreira['financas']>>, c = cena()): Carreira => ({ ...c, financas: { ...c.financas!, ...parte } })
  it('os avisos das finanças: saldo, patrocínio vazio, evento e lote', () => {
    const c = cena()
    mostrar({ ...c, mercado: { ...c.mercado, caixa: { ...c.mercado.caixa, t8: -5 } } })
    expect(avisos()).toEqual([expect.stringMatching(/Saldo negativo.*-R\$ 5/)])
    mostrar(finan({ patrocinios: c.financas!.patrocinios.slice(1), ofertas: [{ ...c.financas!.patrocinios[0]!, id: 'x' }], vagoDesde: { 0: 1 } }))
    expect(avisos()).toEqual([expect.stringMatching(/Patrocínio.*3 ofertas|Patrocínio.*Espaço vazio/)])
    mostrar(finan({ evento: { tipo: 'torneio', semana: 1, custo: 1 } }))
    expect(avisos()).toEqual([expect.stringMatching(/Torneio amador.*Neste domingo/)])
    mostrar(finan({ eventosFeitos: [{ tipo: 'encontro', semana: 1, custo: 1_000, renda: 3_000, fas: 0, aprovacao: 3 }] }, cena({ dia: 7 })))
    expect(avisos()).toEqual([expect.stringMatching(/Encontro com fãs.*\+R\$ 2 mil/)])
    const lote = { id: 1, produto: 'camisa' as const, quantidade: 10, preco: 150, custo: 600, vendidos: 10, procura: 10, desgaste: 1, inicio: 1, sobra: 0, fim: 1 }
    mostrar(finan({ lotes: [lote] }, cena({ dia: 7 })))
    expect(avisos()).toEqual([expect.stringMatching(/Camisa.*10 de 10/)])
    mostrar(finan({ lotes: [lote] }, cena({ dia: 14 })))
    expect(avisos()).toEqual([])
  })

  /** Um titular meu no último ano, na parte final dele. */
  const noFim = (extra: Partial<Carreira['mercado']> = {}): Carreira => {
    const c = cena({ dia: 8 * 7, cansados: ['t8-topo'] })
    const contratos = Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: id === 't8-meio' ? 1 : 3 }]))
    return { ...c, mercado: { ...c.mercado, contratos, ...extra } }
  }

  it('uma proposta vem antes de qualquer outro aviso, e depois quem saiu pela multa', () => {
    const c = noFim()
    const propostas = [{ id: 'p', jogadorId: 't8-topo', timeId: 't16', valor: 1e6, tipo: 'compra' as const, ate: 9 }]
    const movimentos = [{ semana: 9, jogadorId: 'x', nick: 'Fulano', de: 't8', para: 't16', valor: 1e6, pelaMulta: true }]
    mostrar({ ...c, mercado: { ...c.mercado, propostas, movimentos } })
    expect(avisos()).toEqual([expect.stringMatching(/Nick t8 topo.*Recebeu proposta/), expect.stringMatching(/Fulano.*Multa paga/), expect.stringMatching(/Nick t8 meio.*Contrato no fim/)])
  })

  it('quem a direção contratou hoje é aviso, e quem eu contratei não', () => {
    const c = cena({ dia: 8 * 7 })
    const movimentos = [{ semana: 9, jogadorId: 't8-topo', nick: 'Fulano', de: '', para: 't8', valor: 0 }]
    mostrar({ ...c, mercado: { ...c.mercado, movimentos } })
    expect(avisos()).toEqual([expect.stringMatching(/Fulano.*Chegou pela direção/)])
    mostrar({ ...c, mercado: { ...c.mercado, movimentos, cuido: true } })
    expect(avisos()).toEqual([])
  })

  it('o contrato no fim só é aviso de titular que pode renovar', () => {
    mostrar(noFim())
    expect(avisos()[0]).toMatch(/Nick t8 meio.*Contrato no fim/)
    mostrar(noFim({ naoRenovar: ['t8-meio'] }))
    expect(avisos()).toEqual([expect.stringMatching(/Energia/)])
  })

  it('a janela da staff só é aviso se há quem contratar e função por trocar', () => {
    mostrar(cena({ dia: 12 * 7 }))
    expect(avisos()).toEqual([expect.stringMatching(/Janela aberta/)])
    mostrar(cena({ dia: 12 * 7, mundo: { ...mundo, staff: [livre] } }))
    expect(avisos()).toEqual([expect.stringMatching(/Janela aberta/), expect.stringMatching(/Staff/)])
    const c = cena({ dia: 12 * 7, mundo: { ...mundo, staff: [livre] } })
    mostrar({ ...c, vestiario: { ...c.vestiario, trocasStaff: ['tecnico'] } })
    expect(avisos()).toEqual([expect.stringMatching(/Janela aberta/)])
  })

  it('o patch que entrou é aviso só na primeira semana dele', () => {
    const patch = { numero: 2, semana: 5, efeitos: { c1: 0.01 } }
    mostrar(cena({ patch, dia: 4 * 7 }))
    expect(avisos()).toEqual([expect.stringMatching(/Patch 2/)])
    mostrar(cena({ patch, dia: 5 * 7 }))
    expect(avisos()).toEqual([])
  })
})

describe('tocar em um aviso', () => {
  let fabrica: IDBFactory
  beforeEach(() => { fabrica = new IDBFactory() })
  async function abrir(c: Carreira) {
    const carreiras = criarCarreiras({ banco: criarBanco(fabrica) })
    await carreiras.guardar(1, c)
    const parado = { avancar: () => Promise.resolve(), parar: () => {}, pular: () => {} }
    render(<App mundo={mundo} carreiras={carreiras} avancador={parado} guarda={memoria()} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Carreira de Zé/ }))
    await screen.findByRole('navigation', { name: 'Menu da carreira' })
  }

  it('tocar no aviso de cansaço abre o treino individual', async () => {
    await abrir(cena({ cansados: ['t8-topo'] }))
    tocar(/Nick t8 topo.*Energia/)
    expect(screen.getByRole('list', { name: 'Treino de cada jogador' })).toBeTruthy()
    // Pelo menu, a aba volta a abrir no começo.
    tocar('Início')
    tocar('Time')
    expect(screen.getByRole('list', { name: 'Titulares' })).toBeTruthy()
  })

  it('tocar no aviso de contrato abre os contratos, e no caixa, Finanças', async () => {
    const c = cena({ dia: 8 * 7 })
    await abrir({ ...c, mercado: { ...c.mercado, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: id === 't8-meio' ? 1 : 3 }])) } })
    tocar(/Nick t8 meio.*Contrato no fim/)
    expect(screen.getByRole('table', { name: 'Contratos' })).toBeTruthy()
    tocar('Início')
    tocar(/^Caixa/)
    expect(screen.getByRole('tab', { name: 'Resumo' }).getAttribute('aria-selected')).toBe('true')
  })

  it('tocar no aviso do patch abre o patch no Mundo', async () => {
    await abrir(cena({ patch: anunciado }))
    tocar(/patch/i)
    expect(screen.getByRole('region', { name: 'Patch' })).toBeTruthy()
  })
})

describe('patch no Mundo', () => {
  const abrirPatch = (c: Carreira) => {
    render(<TelaMundo carreira={c} menu={null} />)
    tocar(/^Patch/)
    return screen.getByRole('region', { name: 'Patch' })
  }

  it('o patch anunciado mostra a semana em que passa a valer', () => {
    const tela = abrirPatch(cena({ patch: anunciado }))
    const proximo = within(tela).getByRole('region', { name: /Próximo/ })
    expect(proximo.textContent).toMatch(/semana 5/i)
    const nome = (id: string) => mundo.campeoes.find((x) => x.id === id)!.nome
    expect(within(within(proximo).getByRole('list', { name: 'Mais fortes' })).getByText(nome('c1'))).toBeTruthy()
    expect(within(within(proximo).getByRole('list', { name: 'Mais fracos' })).getByText(nome('c2'))).toBeTruthy()
    // O número exato não aparece.
    expect(tela.textContent).not.toMatch(/%|0[,.]0/)
  })

  it('a semana anunciada no fim do ano é contada na temporada seguinte', () => {
    const tela = abrirPatch(cena({ dia: 13 * 7, patch: { numero: 3, semana: 11, efeitos: { c1: 0.05 }, proximo: { semana: 15, mudancas: { c2: 0.01 } } } }))
    expect(tela.textContent).toMatch(/semana 1 da próxima temporada/i)
  })

  it('sem patch nenhum, diz isso; com os patches desligados, o lugar some', () => {
    expect(abrirPatch(cena()).textContent).toMatch(/Nenhum patch/)
    cleanup()
    render(<TelaMundo carreira={cena({ mundo: { ...mundo, patchSemanas: 0 } })} menu={null} />)
    expect(screen.queryByRole('button', { name: /^Patch/ })).toBeNull()
  })
})

it('o draft da carreira marca os campeões do patch, e o do amistoso não', () => {
  const c = cena({ patch: { numero: 1, semana: 1, efeitos: { c1: 0.03, c2: -0.02 } } })
  const dia = c.temporada.competicoes['l1-1']!.fases[0]!.series.find((s) => s.a === 't8' || s.b === 't8')!.dia
  const d = criarMinhaSerie({ ...c, dia }, { modoDraft: 'jogado', modoPartida: 'direta', estilo: 'medio', relogio: false })
  const abrirDraft = (x: typeof d) => {
    render(<Draft dia={jogarAte(x, (y) => y.fase === 'draft')} enviar={() => {}} pausar={() => {}} />)
    tocar('Sair da série') // só confere que a tela abriu
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    return screen.getAllByRole('option').map((x) => x.textContent!)
  }
  const nome = (id: string) => mundo.campeoes.find((x) => x.id === id)!.nome
  const naCarreira = abrirDraft(d)
  expect(naCarreira.filter((t) => /mais (forte|fraco) no patch/i.test(t))).toHaveLength(2)
  expect(naCarreira.find((t) => t.includes(`${nome('c1')},`))).toMatch(/mais forte/i)
  expect(naCarreira.find((t) => t.includes(`${nome('c2')},`))).toMatch(/mais fraco/i)
  cleanup()
  expect(abrirDraft(novo()).filter((t) => /patch/i.test(t))).toEqual([])
})

it('a ficha de outro time mostra os reservas', () => {
  const topo = mundo.jogadores.find((j) => j.id === 't3-topo')!
  const m = { ...mundo, jogadores: [...mundo.jogadores, { ...topo, id: 't3-b', nick: 'Do Banco', atributos: { ...topo.atributos, mecanica: 20 } }] }
  const { unmount } = render(<FichaTime carreira={cena({ mundo: m })} timeId="t3" fechar={() => {}} />)
  expect(within(screen.getByRole('list', { name: 'Reservas' })).getByText('Do Banco')).toBeTruthy()
  unmount()
  render(<FichaTime carreira={cena()} timeId="t3" fechar={() => {}} />)
  expect(screen.queryByRole('list', { name: 'Reservas' })).toBeNull()
})

describe('o Início', () => {
  const abrir = (c: Carreira) => { cleanup(); render(<Inicio carreira={c} serie={null} erro={null} menu={null} avancar={() => {}} jogar={() => {}} continuar={() => {}} ir={() => {}} />) }

  it('a tabela mostra todos os times do meu grupo, e a linha do meu time fica marcada', () => {
    const c = cena({})
    abrir(c)
    const linhas = within(screen.getByRole('region', { name: 'Sua competição' })).getAllByRole('row').slice(1)
    expect(linhas).toHaveLength(tabelaDaFase(c.mundo, c.temporada, minhaFase(c)!)!.find((g) => g.some((l) => l.timeId === 't8'))!.length)
    expect(linhas.filter((l) => l.className === 'eu').map((l) => l.textContent)).toEqual([expect.stringContaining('Time t8')])
  })

  it('cada dia da semana diz contra quem é o treino ou o jogo', () => {
    const c = cena({})
    abrir(c)
    const dias = within(screen.getByRole('list', { name: 'Sua semana' })).getAllByRole('listitem').map((x) => x.getAttribute('aria-label')!)
    const { treinos } = agendaDeTreinos(c)
    expect(treinos.length).toBeGreaterThan(3)
    for (const t of treinos) expect(dias[t.dia]).toContain(`treino contra Time ${t.rivalId}`)
    expect(dias[5]).toMatch(/^sábado, jogo contra/)
    abrir(cena({ dia: 7 }))
    expect(within(screen.getByRole('list', { name: 'Sua semana' })).getAllByRole('listitem')[0]!.getAttribute('aria-label')).toBe('segunda, descanso')
  })
})
