// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { diasDoAno } from '../../src/mundo/temporada'
import { lerPack, type ArquivosPack } from '../../src/pack/lerPack'
import { tabelaDaFase, titulosDoTime } from '../../src/mundo/consultas'
import { Novidades } from '../../src/ui/carreira/Novidades'
import { FichaTime } from '../../src/ui/time/FichaTime'
import { TelaMundo } from '../../src/ui/mundo/Mundo'
import { POSICOES } from '../../src/tipos'
import { avancarSemParar, placar } from '../mundo/apoio'
import { packComTorneio, trocarCelula } from '../pack/packTeste'
import { tocar } from './apoio'

afterEach(cleanup)

const forca = (id: string) => Number(id.slice(1))
/** O time de número maior vence sempre. */
const jogar = (c: { melhorDe: number; escalacoes: { a: { timeId: string }; b: { timeId: string } } }) => {
  const n = (c.melhorDe + 1) / 2
  return forca(c.escalacoes.a.timeId) > forca(c.escalacoes.b.timeId) ? placar(n, 0) : placar(0, n)
}
function criar(timeId: string, dias = 0, pack: ArquivosPack = packComTorneio()): Carreira {
  const mundo = lerPack(pack).mundo!
  let c = criarCarreira(mundo, { id: 'x', manager: 'Zé', timeId, semente: 's' })
  while (c.dia < dias) c = avancarSemParar(c, jogar)
  return c
}
const abrir = (carreira: Carreira) => render(<TelaMundo carreira={carreira} menu={null} />)
const escolher = (nome: string | RegExp) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Competições' })).getByRole('button', { name: nome }))
const aba = (nome: string) => fireEvent.click(screen.getByRole('tab', { name: nome }))
const linhas = (tabela: HTMLElement) => within(tabela).getAllByRole('row').slice(1)

it('minha liga vem primeiro, com o meu time em destaque', () => {
  abrir(criar('t12', 10))
  const itens = within(screen.getByRole('navigation', { name: 'Competições' })).getAllByRole('button')
  expect(itens[0]!.textContent).toMatch(/Liga Dois/)
  expect(itens[0]!.getAttribute('aria-current')).toBe('true')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Liga Dois')
  const minha = linhas(screen.getByRole('table')).filter((l) => l.className.includes('eu'))
  expect(minha.map((l) => l.textContent)).toEqual([expect.stringContaining('Time t12')])
})

it('a tabela marca quem se classifica, conforme a planilha', () => {
  const marcados = () => linhas(screen.getByRole('table')).filter((l) => within(l).queryByText('Zona de classificação')).length
  abrir(criar('t1', 10))
  expect(marcados()).toBe(6)
  expect(screen.getByText('Os 6 primeiros avançam para a próxima fase: Playoffs.')).toBeTruthy()
  cleanup()
  abrir(criar('t1', 10, trocarCelula(packComTorneio(), 'fases.csv', 2, 'avancam', '4')))
  expect(marcados()).toBe(4)
})

it('só diz que o tempo desempata onde ele desempata', () => {
  abrir(criar('t16', 84))
  aba('Tabela')
  expect(screen.getByText(/Tempo é a duração média das vitórias, usada no desempate/)).toBeTruthy()
  escolher(/^Mundial/)
  aba('Tabela')
  expect(screen.queryByText(/usada no desempate/)).toBeNull()
})

it('fase com grupos: o fim da fase diz o lugar no grupo', () => {
  const pack = trocarCelula(packComTorneio(), 'fases.csv', 2, 'grupos', '2')
  const c = criar('t1', 28, pack)
  const endereco = { competicaoId: 'l1-1', faseId: 'regular' }
  const grupos = tabelaDaFase(c.mundo, c.temporada, endereco)!
  for (const [g, linhas] of grupos.entries()) for (const [i, l] of linhas.entries()) {
    render(<Novidades carreira={{ ...c, timeId: l.timeId }} fases={[endereco]} fechar={() => {}} />)
    expect(screen.getByRole('dialog').textContent).toContain(`terminou em ${i + 1}º no Grupo ${'AB'[g]}`)
    cleanup()
  }
})

it('antes do primeiro jogo, ninguém tem lugar nem está marcado', () => {
  abrir(criar('t1'))
  expect(screen.queryByText('Zona de classificação')).toBeNull()
  expect(linhas(screen.getByRole('table')).every((l) => l.textContent!.startsWith('–'))).toBe(true)
})

it('a chave mostra "a definir" antes dos jogos e os times depois', () => {
  abrir(criar('t8', 10))
  aba('Chave')
  expect(screen.getAllByText('A definir')).toHaveLength(16)
  cleanup()
  abrir(criar('t8', 7 * 7))
  expect(screen.getByRole('tab', { name: 'Chave' }).getAttribute('aria-selected')).toBe('true')
  expect(screen.queryByText('A definir')).toBeNull()
  expect(screen.getByRole('button', { name: /Final.*Time t8 3, Time t7 0/ })).toBeTruthy()
})

it('grupos da Liga Chinesa aparecem separados', () => {
  abrir(criar('t1', 10, trocarCelula(packComTorneio(), 'fases.csv', 2, 'grupos', '2')))
  const [a, b] = [screen.getByRole('table', { name: 'Grupo A' }), screen.getByRole('table', { name: 'Grupo B' })]
  expect([linhas(a).length, linhas(b).length]).toEqual([4, 4])
  expect(within(a).getAllByText('Zona de classificação')).toHaveLength(3)
  expect(screen.getByText('Os 3 primeiros de cada grupo avançam para a próxima fase: Playoffs.')).toBeTruthy()
})

it('competição que ainda não começou diz a semana em que começa', () => {
  abrir(criar('t1', 10))
  escolher(/^Copa/)
  expect(screen.getByText('Começa na semana 8')).toBeTruthy()
  expect(screen.queryByRole('tab')).toBeNull()
})

it('só aparecem as abas que o formato usa', () => {
  const c = criar('t1', 84)
  abrir(c)
  escolher(/^Copa/)
  expect(screen.getAllByRole('tab').map((x) => x.textContent)).toEqual(['Chave', 'Jogos', 'Estatísticas'])
  escolher(/^Mundial/)
  expect(screen.getAllByRole('tab').map((x) => x.textContent)).toEqual(['Tabela', 'Chave', 'Jogos', 'Estatísticas'])
  expect(screen.getByText('Campeão: Time t16')).toBeTruthy()
})

it('os jogos abrem na rodada atual, e tocar em uma série mostra cada jogo', () => {
  abrir(criar('t1', 7 * 7))
  aba('Jogos')
  expect(screen.getByText('Playoffs, rodada 5')).toBeTruthy()
  tocar('Rodada anterior')
  expect(screen.getByText('Playoffs, rodada 4')).toBeTruthy()
  for (let i = 0; i < 20 && !(screen.getByRole('button', { name: 'Rodada anterior' }) as HTMLButtonElement).disabled; i++) tocar('Rodada anterior')
  expect(screen.getByText('Fase regular, rodada 1')).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: /^Time t\d \d, Time t\d \d/ })[0]!)
  const janela = within(screen.getByRole('dialog', { hidden: true }))
  expect(janela.getAllByText(/^Jogo \d$/).length).toBeGreaterThan(0)
  expect(janela.getAllByText('30 min').length).toBeGreaterThan(0)
})

describe('estatísticas', () => {
  function comNumeros(): Carreira {
    const c = criar('t1', 10)
    const [x, y, z] = c.mundo.campeoes.map((k) => k.id) as [string, string, string]
    const estado = c.temporada.competicoes['l1-1']!
    const n = (abates: number, mortes: number) => ({ jogos: 6, vitorias: 3, abates, mortes, assistencias: 10 })
    const estatisticas = {
      jogadores: { 't1-topo': n(10, 20), 't2-topo': n(30, 5), 't3-topo': n(20, 1) },
      campeoes: { [x]: { escolhas: 4, vitorias: 4, bans: 1 }, [y]: { escolhas: 5, vitorias: 3, bans: 9 }, [z]: { escolhas: 10, vitorias: 5, bans: 0 } },
    }
    return { ...c, temporada: { ...c.temporada, competicoes: { ...c.temporada.competicoes, 'l1-1': { ...estado, estatisticas } } } }
  }
  const nomes = () => linhas(screen.getByRole('table')).map((l) => within(l).getByRole('rowheader').textContent!)

  it('jogadores em ordem de abates, e a coluna tocada muda a ordem', () => {
    abrir(comNumeros())
    aba('Estatísticas')
    expect(nomes().map((x) => x.match(/t\d/)![0])).toEqual(['t2', 't3', 't1'])
    tocar('Mortes')
    expect(nomes().map((x) => x.match(/t\d/)![0])).toEqual(['t1', 't2', 't3'])
    expect(screen.getByRole('columnheader', { name: 'Mortes' }).getAttribute('aria-sort')).toBe('descending')
  })

  it('campeão com menos de 5 jogos não lidera a taxa de vitória', () => {
    const c = comNumeros()
    const nome = (i: number) => c.mundo.campeoes[i]!.nome
    abrir(c)
    aba('Estatísticas')
    fireEvent.click(screen.getByRole('radio', { name: 'Campeões' }))
    expect(nomes()).toEqual([nome(2), nome(1), nome(0)])
    tocar('Vitórias')
    expect(nomes()).toEqual([nome(1), nome(2), nome(0)])
    expect(linhas(screen.getByRole('table'))[2]!.textContent).toContain('100%')
  })
})

it('o ranking e os campeões mostram o ano, e o histórico guarda os anteriores', () => {
  const fim = criar('t16', 98)
  expect(fim.dia).toBe(diasDoAno(fim.mundo))
  abrir(virarAno(fim))
  escolher('Rankings')
  expect(linhas(screen.getByRole('table', { name: 'Times' }))[0]!.textContent).toMatch(/^1º.*Time t16/)
  expect(linhas(screen.getByRole('table', { name: 'Ligas' }))[0]!.textContent).toMatch(/^1ºLiga Dois/)
  escolher('Campeões')
  const quadro = () => linhas(screen.getByRole('table')).map((l) => l.textContent)
  // O ano atual vem primeiro, ainda sem campeões. Os torneios abrem a tela.
  expect(quadro()).toEqual(['2' + 'A definir'.repeat(2), expect.stringMatching(/^1T\d+Time t\d+T16Time t16$/)])
  expect(screen.getAllByRole('columnheader').map((x) => x.textContent)).toEqual(['Temporada', 'Copa', 'Mundial'])
  fireEvent.click(screen.getByRole('radio', { name: 'Liga Um' }))
  expect(quadro()).toEqual(['2A definir', '1T8Time t8'])
})

it('mostra os campeões escolhidos por cada lado', () => {
  const c = criar('t1', 10)
  const [k] = c.mundo.campeoes
  const estado = c.temporada.competicoes['l1-1']!
  const lado = Object.fromEntries(POSICOES.map((p) => [p, k!.id])) as never
  const fases = estado.fases.map((f) => ({ ...f, series: f.series.map((s) => (s.resultado ? { ...s, resultado: { ...s.resultado, jogos: s.resultado.jogos.map((j) => ({ ...j, abates: { a: 17, b: 8 }, campeoes: { a: lado, b: lado } })) } } : s)) }))
  abrir({ ...c, temporada: { ...c.temporada, competicoes: { ...c.temporada.competicoes, 'l1-1': { ...estado, fases } } } })
  aba('Jogos')
  while (!(screen.getByRole('button', { name: 'Rodada anterior' }) as HTMLButtonElement).disabled) tocar('Rodada anterior')
  fireEvent.click(screen.getAllByRole('button', { name: /^Time t\d \d, Time t\d \d/ })[0]!)
  const janela = within(screen.getByRole('dialog', { hidden: true }))
  expect(janela.getAllByText('17 a 8').length).toBeGreaterThan(0)
  expect(janela.getAllByText(new RegExp(k!.nome)).length).toBeGreaterThan(0)
})

it('títulos do time: conta cada competição e diz as temporadas, com os torneios primeiro', () => {
  let c = virarAno(criar('t16', 98))
  expect(titulosDoTime(c, 't16')).toEqual([
    { nome: 'Copa', temporadas: [1] }, { nome: 'Mundial', temporadas: [1] }, { nome: 'Liga Dois etapa 1', temporadas: [1] },
  ])
  expect(titulosDoTime(c, 't1')).toEqual([])
  c = { ...c, historico: [...c.historico, { ...c.historico[0]!, temporada: 2 }] }
  expect(titulosDoTime(c, 't16')[0]!.temporadas).toEqual([1, 2])
})

it('a ficha do time mostra over, jogadores, staff e títulos', () => {
  const antes = criar('t16', 98)
  // Com contratos longos, ninguém sai na virada.
  const contratos = Object.fromEntries(Object.entries(antes.mercado.contratos).map(([id, x]) => [id, { ...x, fim: 3 }]))
  const c = virarAno({ ...antes, mercado: { ...antes.mercado, contratos } })
  const staff = [{ id: 's1', nome: 'Mestre', timeId: 't16', funcao: 'tecnico' as const, qualidade: 71 }]
  render(<FichaTime carreira={{ ...c, mundo: { ...c.mundo, staff } }} timeId="t16" fechar={() => {}} />)
  const ficha = screen.getByRole('dialog', { name: 'Time t16' })
  expect(ficha.textContent).toMatch(/Liga Dois.*Over médio 85.*Títulos 3/)
  expect(within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem')).toHaveLength(5)
  expect(screen.getByRole('list', { name: 'Staff' }).textContent).toBe('MestreTécnico71')
  expect(screen.getByRole('region', { name: 'Títulos' }).textContent).toMatch(/1MundialTemporada 1/)
})

it('o histórico mostra os aposentados por ano, mesmo de um time que já não os tem', () => {
  const c = criar('t16')
  const a = { jogadorId: 'x', nick: 'Veterano', posicao: 'meio' as const, timeId: 't3', idade: 33, over: 71, temporada: 1 }
  render(<TelaMundo carreira={{ ...c, aposentados: [a, { ...a, jogadorId: 'y', nick: 'Outro', timeId: '', temporada: 2 }] }} menu={null} />)
  escolher('Campeões')
  fireEvent.click(screen.getByRole('radio', { name: 'Aposentados' }))
  expect(screen.getAllByRole('heading', { level: 2 }).map((x) => x.textContent)).toEqual(['Temporada 2', 'Temporada 1'])
  expect(screen.getByRole('list', { name: 'Aposentados da temporada 1' }).textContent).toMatch(/VeteranoMeio, 33 anos, Time t371$/)
  expect(screen.getByRole('list', { name: 'Aposentados da temporada 2' }).textContent).toMatch(/Outro.*sem time/)
})
