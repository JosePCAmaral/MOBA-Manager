// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { descer, encerrarCategoria, jovensDe, type Jovem } from '../../src/mundo/base'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { jogarDiaDaBase } from '../../src/mundo/competicoesDaBase'
import { rankingDaSoloQ } from '../../src/mundo/soloq'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras } from '../../src/save/carreiras'
import { App } from '../../src/ui/App'
import { TelaBase } from '../../src/ui/base/TelaBase'
import { Avisos } from '../../src/ui/carreira/Semana'
import { dinheiro, NOME_POSICAO } from '../../src/ui/nomes'
import { ToqueSeguro } from '../../src/ui/comum/ToqueSeguro'
import { TelaEstatisticas } from '../../src/ui/mundo/Estatisticas'
import { FichaTime } from '../../src/ui/time/FichaTime'
import { TelaTime } from '../../src/ui/time/Time'
import { packComTorneio } from '../pack/packTeste'
import { botao, memoria, tocar } from './apoio'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const inicial = criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'base' })
const daRegiao = (c: Carreira) => rankingDaSoloQ(c, { regiaoId: 'brasil' })
const talentos = (c: Carreira) => daRegiao(c).flatMap((x) => (x.jovem?.categoria === 'soloq' ? [x.jovem] : []))
const mudarJovem = (c: Carreira, id: string, extra: Partial<Jovem>): Carreira => ({ ...c, base: { ...c.base!, jovens: c.base!.jovens.map((j) => (j.id === id ? { ...j, ...extra } : j)) } })

/** A carreira como a tela a deixou. */
let atual: Carreira
function Tela({ c, serieAberta, tela: T }: { c: Carreira; serieAberta: boolean; tela: typeof TelaBase | typeof TelaTime }) {
  const [x, setX] = useState(c)
  atual = x
  return <ToqueSeguro espera={0}><T carreira={x} menu={null} serieAberta={serieAberta} mudar={(f) => setX(f)} /></ToqueSeguro>
}
function abrir(c = inicial, aba?: string, serieAberta = false) {
  cleanup()
  render(<Tela c={c} serieAberta={serieAberta} tela={TelaBase} />)
  if (aba) irPara(aba)
}
const irPara = (aba: string) => fireEvent.click(screen.getByRole('tab', { name: aba }))
const linhas = () => within(screen.getByRole('table', { name: 'Ranking da soloQ' })).getAllByRole('row').slice(1)
const ficha = (nick: string) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${nick},`) }))
  return within(screen.getByRole('dialog', { name: nick }))
}

describe('soloQ', () => {
  it('o filtro de posição mostra só aquela posição e mantém o lugar no ranking', () => {
    abrir()
    expect(linhas()).toHaveLength(daRegiao(inicial).length)
    fireEvent.click(screen.getByRole('radio', { name: 'Meio' }))
    const esperadas = rankingDaSoloQ(inicial, { regiaoId: 'brasil', posicao: 'meio' })
    expect(linhas().map((l) => within(l).getAllByRole('cell')[0]!.textContent)).toEqual(esperadas.map((x) => String(x.lugar)))
    expect(linhas().every((l) => /Meio/.test(l.textContent!))).toBe(true)
  })

  it('os profissionais aparecem com o time e o over, e dá para ver só eles ou só os talentos', () => {
    abrir()
    const quem = (valor: string) => fireEvent.change(screen.getByRole('combobox', { name: 'Quem aparece' }), { target: { value: valor } })
    quem('jovens')
    expect(linhas()).toHaveLength(40)
    quem('profissionais')
    const profissionais = rankingDaSoloQ(inicial, { regiaoId: 'brasil', quem: 'profissionais' })
    expect(linhas()).toHaveLength(profissionais.length)
    const deFora = profissionais.find((x) => x.jogador.timeId !== 'gra')!
    const linha = linhas().find((l) => l.textContent!.includes(deFora.jogador.nick))!
    expect(linha.textContent).toContain(mundo.times.find((t) => t.id === deFora.jogador.timeId)!.sigla)
    expect(within(linha).getByText(String(calcularOver(deFora.jogador)))).toBeTruthy()
    expect(linhas().filter((l) => l.className === 'eu')).toHaveLength(inicial.mundo.jogadores.filter((j) => j.timeId === 'gra').length)
    const meu = profissionais.find((x) => x.jogador.timeId === 'gra')!
    expect(ficha(meu.jogador.nick).getByText('Atributos')).toBeTruthy()
  })

  it('sem observar, a ficha mostra faixas e nenhum atributo', () => {
    abrir()
    const j = talentos(inicial)[0]!
    const f = ficha(j.nick)
    expect(f.getAllByText(/^\d+ a \d+$/)).toHaveLength(2)
    expect(f.queryByText('Mecânica')).toBeNull()
    expect(f.getByText(/não mostra Macro nem Comunicação/)).toBeTruthy()
    expect(f.getByRole('list', { name: 'Campeões na soloQ' }).children.length).toBeGreaterThan(0)
    abrir(mudarJovem(inicial, j.id, { observado: 1 }))
    const g = ficha(j.nick)
    expect(g.getByText('Mecânica')).toBeTruthy()
    expect(g.getByText(String(calcularOver(j)), { selector: '.retrato-da-ficha b' })).toBeTruthy()
    expect(g.queryByRole('button', { name: 'Observar' })).toBeNull()
  })

  it('observar usa um dos três lugares, e com todos ocupados o botão explica', () => {
    abrir()
    const [a, b, c, d] = talentos(inicial)
    for (const j of [a!, b!, c!]) tocar(`Observar ${j.nick}`)
    expect(screen.getByText('Olheiro: 3 de 3 observando')).toBeTruthy()
    tocar(`Observar ${d!.nick}`)
    const f = within(screen.getByRole('dialog', { name: d!.nick }))
    expect((f.getByRole('button', { name: 'Observar' }) as HTMLButtonElement).disabled).toBe(true)
    expect(f.getByText(/já acompanha 3 talentos/)).toBeTruthy()
    fireEvent.click(f.getByRole('button', { name: 'Fechar' }))
    tocar(`Parar de observar ${a!.nick}`)
    expect(atual.base!.observando).toEqual([b!.id, c!.id])
  })

  it('assinar leva o talento para a academy, e na soloQ ele passa a ter a marca do time', () => {
    abrir()
    const j = talentos(inicial)[0]!
    const f = ficha(j.nick)
    fireEvent.click(f.getByRole('button', { name: 'Assinar para a academy' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: `Observar ${j.nick}` })).toBeNull()
    expect(linhas().find((l) => l.textContent!.includes(j.nick))!.className).toContain('eu')
    irPara('Academy')
    expect(screen.getByRole('button', { name: new RegExp(`^${j.nick},`) })).toBeTruthy()
  })

  it('sem vaga, assinar fica desligado e diz por quê', () => {
    abrir()
    const f = ficha(talentos(inicial)[0]!.nick)
    expect((f.getByRole('button', { name: 'Assinar para o trainee' }) as HTMLButtonElement).disabled).toBe(true)
    expect(f.getByText(/só recebe até os 18 anos|já tem 5 jovens/)).toBeTruthy()
  })
})

describe('academy e trainee', () => {
  const adulto = jovensDe(inicial, 'gra', 'academy')[0]!

  it('subir leva ao time principal', () => {
    abrir(inicial, 'Academy')
    fireEvent.click(ficha(adulto.nick).getByRole('button', { name: 'Subir ao time principal' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(atual.mundo.jogadores.find((j) => j.id === adulto.id)?.timeId).toBe('gra')
  })

  it('com a série de hoje aberta, subir para o time principal fica desligado', () => {
    abrir(inicial, 'Academy', true)
    const f = ficha(adulto.nick)
    expect((f.getByRole('button', { name: 'Subir ao time principal' }) as HTMLButtonElement).disabled).toBe(true)
    expect(f.getByText(/Termine a série de hoje/)).toBeTruthy()
  })

  it('o foco do treino muda na ficha', () => {
    abrir(inicial, 'Academy')
    fireEvent.click(ficha(adulto.nick).getByRole('button', { name: /^Treino/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Atributo' }))
    tocar(/^Macro/)
    expect(jovensDe(atual, 'gra', 'academy')[0]!.foco).toEqual({ tipo: 'atributo', atributo: 'macro' })
  })

  it('dispensar pede confirmação', () => {
    abrir(inicial, 'Academy')
    const f = ficha(adulto.nick)
    fireEvent.click(f.getByRole('button', { name: 'Dispensar' }))
    expect(jovensDe(atual, 'gra', 'academy')).toHaveLength(5)
    fireEvent.click(f.getByRole('button', { name: 'Confirmar' }))
    expect(jovensDe(atual, 'gra', 'academy')).toHaveLength(4)
    expect(screen.getByText(new RegExp(`em ${NOME_POSICAO[adulto.posicao]}.*convidado`, 'i'))).toBeTruthy()
  })

  it('encerrar pede confirmação e mostra a economia; depois dá para abrir de novo', () => {
    abrir(inicial, 'Trainee')
    tocar('Encerrar')
    const f = within(screen.getByRole('dialog', { name: 'Encerrar o trainee?' }))
    const { orcamento } = mundo.times.find((t) => t.id === 'gra')!
    expect(f.getByText(new RegExp(dinheiro(orcamento * 0.015).replace(/[$.]/g, '\\$&')))).toBeTruthy()
    expect(atual.base!.times.gra!.trainee).toBe(true)
    fireEvent.click(f.getByRole('button', { name: 'Encerrar' }))
    expect(atual.base!.times.gra!.trainee).toBe(false)
    tocar('Abrir o trainee')
    expect(atual.base!.times.gra!.trainee).toBe(true)
  })

  it('carreira antiga sem competições da base mostra os jovens e diz que não há jogos', () => {
    const c = criarCarreira({ ...mundo, competicoesDaBase: [] }, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'antiga' })
    abrir(c, 'Academy')
    expect(within(screen.getByRole('list', { name: 'Jovens' })).getAllByRole('listitem')).toHaveLength(5)
    expect(screen.getByText(/não tem competições da base/)).toBeTruthy()
    irPara('Competição')
    expect(screen.getByText(/não tem competições da base/)).toBeTruthy()
  })
})

describe('competição', () => {
  let c = inicial
  for (let i = 0; i < 28; i++) c = { ...jogarDiaDaBase(c), dia: c.dia + 1 }

  it('mostra tabela, jogos e estatísticas da minha liga, com o nome de quem já subiu', () => {
    const [id] = Object.entries(c.base!.temporadas.academy.competicoes).find(([, x]) => Object.keys(x.estatisticas.jogadores).some((j) => c.base!.jovens.find((y) => y.id === j)?.timeId === 'gra'))!
    const j = c.base!.jovens.find((x) => x.timeId === 'gra' && c.base!.temporadas.academy.competicoes[id]!.estatisticas.jogadores[x.id])!
    abrir(c, 'Academy')
    fireEvent.click(ficha(j.nick).getByRole('button', { name: 'Subir ao time principal' }))
    irPara('Competição')
    irPara('Estatísticas')
    expect(screen.getByRole('tabpanel', { name: 'Estatísticas' }).textContent).toContain(j.nick)
    irPara('Jogos')
    expect(screen.getByRole('tabpanel', { name: 'Jogos' })).toBeTruthy()
  })

  it('encerrada a categoria, o que ela já jogou continua visível', () => {
    // Uma competição que já acabou, com o meu time nela.
    const t = c.base!.temporadas.academy
    const competicoes = Object.fromEntries(Object.entries(t.competicoes).map(([id, x]) => [id, x.fases.length > 0 ? { ...x, classificacao: x.fases[0]!.times } : x]))
    const acabou = { ...c, base: { ...c.base!, temporadas: { ...c.base!.temporadas, academy: { ...t, competicoes } } } }
    abrir(encerrarCategoria(acabou, 'academy'), 'Competição')
    expect(screen.getByRole('tabpanel', { name: 'Competição' }).textContent).toContain(mundo.times.find((x) => x.id === 'gra')!.nome)
  })
})

describe('no resto do jogo', () => {
  /** Um reserva de 20 anos no topo do time principal. */
  const comReserva = (): Carreira => {
    const topo = inicial.mundo.jogadores.find((j) => j.timeId === 'gra' && j.posicao === 'topo')!
    const novo = { ...topo, id: 'novato', nick: 'Novato', idade: 20 }
    return {
      ...inicial, mundo: { ...inicial.mundo, jogadores: [...inicial.mundo.jogadores, novo] },
      vestiario: { ...inicial.vestiario, jogadores: { ...inicial.vestiario.jogadores, novato: inicial.vestiario.jogadores[topo.id]! } },
      mercado: { ...inicial.mercado, contratos: { ...inicial.mercado.contratos, novato: inicial.mercado.contratos[topo.id]! } },
    }
  }

  it('a ficha do time principal manda para a academy até os 22 anos', () => {
    render(<Tela c={comReserva()} serieAberta={false} tela={TelaTime} />)
    fireEvent.click(screen.getByRole('button', { name: /^Novato/ }))
    tocar('Mandar para a academy')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(jovensDe(atual, 'gra', 'academy').map((j) => j.nick)).toContain('Novato')
  })

  it('as estatísticas mostram o nome de quem desceu para a academy no meio do ano', () => {
    const c = descer(comReserva(), 'novato')
    render(<TelaEstatisticas carreira={c} numeros={{ jogadores: { novato: { jogos: 3, vitorias: 2, abates: 9, mortes: 2, assistencias: 4 } }, campeoes: {} }} />)
    expect(screen.getByText('Novato')).toBeTruthy()
  })

  it('a ficha dos outros times lista os jovens deles', () => {
    render(<FichaTime carreira={inicial} timeId="pan" fechar={() => {}} />)
    const lista = within(screen.getByRole('list', { name: 'Jovens da base' }))
    expect(lista.getAllByRole('listitem')).toHaveLength(10)
    const j = jovensDe(inicial, 'pan', 'academy')[0]!
    expect(lista.getByText(j.nick).closest('li')!.textContent).toContain(`${j.idade} anos`)
  })

  it('o Início avisa da observação completa e de quem já supera o reserva', () => {
    const avisos = (c: Carreira) => { cleanup(); render(<Avisos carreira={c} ir={() => {}} />); return screen.queryAllByRole('listitem').map((x) => x.textContent!) }
    const j = talentos(inicial)[0]!
    expect(avisos({ ...inicial, base: { ...inicial.base!, completos: [j.id] } }).join()).toMatch(new RegExp(`${j.nick}.*Observação completa`))
    const c = comReserva()
    const jovem = jovensDe(c, 'gra', 'academy').find((x) => x.posicao === 'topo')!
    const { atributos } = c.mundo.jogadores.find((x) => x.id === 'novato')!
    const forte = mudarJovem(c, jovem.id, { atributos: Object.fromEntries(Object.entries(atributos).map(([a, v]) => [a, v + 2])) as Jovem['atributos'] })
    expect(avisos(forte).join()).toMatch(new RegExp(`${jovem.nick}.*Supera o reserva`))
    expect(avisos(c).join()).not.toMatch(/Supera/)
  })

  it('pelo menu, a aba Base abre na soloQ, e o que foi feito fica guardado', async () => {
    const fabrica = new IDBFactory()
    const pequeno = lerPack(packComTorneio()).mundo!
    const carreiras = () => criarCarreiras({ banco: criarBanco(fabrica) })
    await carreiras().guardar(1, criarCarreira(pequeno, { id: 'c', manager: 'Zé', timeId: 't8', semente: 'menu' }))
    render(<App mundo={pequeno} carreiras={carreiras()} guarda={memoria()} preferencias={memoria()} criarSemente={() => 'x'} esperaToque={0}
      avancador={{ avancar: async () => {}, parar: () => {}, pular: () => {} }} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Carreira de Zé/ }))
    await screen.findByRole('navigation', { name: 'Menu da carreira' })
    tocar('Base')
    expect(screen.getByRole('tab', { name: 'SoloQ' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getAllByRole('button', { name: /^Observar / })[0]!)
    await expect.poll(async () => {
      const r = await carreiras().abrir(1)
      return r.ok && r.carreira.base!.observando.length
    }).toBe(1)
    expect(botao('Base').getAttribute('aria-current')).toBe('page')
  })
})
