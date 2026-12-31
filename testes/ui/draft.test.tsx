// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { agir, meuLado } from '../../src/dia/dia'
import { salvar } from '../../src/dia/save'
import { jogarAte, novo } from '../dia/apoio'
import { abrir, botao, esconder, memoria, passar, tocar } from './apoio'

/** Abre a tela já no ponto pedido, como quem retoma uma série. */
function abrirEm(d: ReturnType<typeof novo>, g = memoria()) {
  salvar(g, d)
  abrir(g)
  tocar('Continuar série')
  passar(700) // o rival pode ter banido antes
  return g
}
const noDraft = (extra = {}) => jogarAte(novo(extra), (d) => d.fase === 'draft')
const acoes = (g: { valor: string | null }) => JSON.parse(g.valor!).acoes as { tipo: string; id?: string }[]
const cartoes = () => within(screen.getByRole('listbox', { name: 'Campeões' })).getAllByRole('option')
const livre = (n = 0) => cartoes().filter((c) => c.getAttribute('aria-disabled') !== 'true')[n]!

beforeEach(() => { vi.useFakeTimers() })

/** Confirma o primeiro campeão livre, procurando nas posições se preciso. */
function escolherUm() {
  for (const p of ['Topo', 'Caçador', 'Meio', 'Atirador', 'Suporte']) {
    if (livre()) break
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${p}`) }))
  }
  fireEvent.click(livre())
  tocar(/^(Escolher|Banir) /)
  passar(5000)
}

describe('draft', () => {
  it('quem escolhe primeiro decide o lado ou a ordem', () => {
    const g = memoria()
    abrir(g)
    tocar('Jogar')
    const opcoes = screen.getAllByRole('button').filter((b) => /Lado|Escolher/.test(b.textContent!))
    expect([2, 4]).toContain(opcoes.length)
    fireEvent.click(opcoes[0]!)
    expect(acoes(g)).toHaveLength(1)
    expect(screen.getByRole('listbox', { name: 'Campeões' })).toBeTruthy()
  })

  it('banir e escolher até o fim leva às posições, e confirmar começa a partida', () => {
    const g = abrirEm(noDraft())
    for (let i = 0; i < 10; i++) escolherUm()
    expect(acoes(g).filter((a) => a.tipo === 'campeao')).toHaveLength(10)
    expect(screen.getByRole('heading', { name: 'Confira as posições' })).toBeTruthy()
    tocar('Começar partida')
    expect(acoes(g).at(-1)!.tipo).not.toBe('campeao')
  })

  it('toque duplo em Banir conta uma vez', () => {
    const g = abrirEm(noDraft())
    const antes = acoes(g).length
    fireEvent.click(livre())
    const b = botao(/^Banir /)
    // Dois toques antes de a tela redesenhar.
    act(() => { b.click(); b.click() })
    expect(acoes(g)).toHaveLength(antes + 1)
  })

  it('as ações do rival aparecem uma a uma, e só depois é a minha vez', () => {
    abrirEm(noDraft())
    const banidos = () => screen.getByTestId('bans-rival').textContent
    const antes = banidos()
    fireEvent.click(livre())
    tocar(/^Banir /)
    expect(banidos()).toBe(antes)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Vez do rival')
    passar(700)
    expect(banidos()).not.toBe(antes)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Seu ban')
  })

  it('campeão indisponível não pode ser selecionado e diz o motivo', () => {
    const d = jogarAte(noDraft(), (x) => x.draft!.passo >= 6)
    abrirEm(d)
    const banido = cartoes().find((c) => /Seu ban|Ban do rival/.test(c.textContent!)) ?? (() => {
      for (const t of screen.getAllByRole('tab')) {
        fireEvent.click(t)
        const c = cartoes().find((x) => /Seu ban|Ban do rival/.test(x.textContent!))
        if (c) return c
      }
      return undefined
    })()
    expect(banido!.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(banido!)
    expect(screen.queryByRole('button', { name: /^Escolher / })).toBeNull()
  })

  it('a aba Todos mostra todos os campeões, e cada posição mostra só os dela', () => {
    abrirEm(noDraft())
    const abas = within(screen.getByRole('tablist', { name: 'Campeões por posição' })).getAllByRole('tab')
    expect(abas.map((a) => a.textContent)).toEqual(['Todos', 'Topo', 'Caçador', 'Meio', 'Atirador', 'Suporte'])
    const campeoes = novo().serie.config.mundo.campeoes
    const nomes = () => cartoes().map((c) => c.querySelector('span')!.textContent).sort()
    fireEvent.click(abas[0]!)
    expect(abas[0]!.getAttribute('aria-selected')).toBe('true')
    expect(nomes()).toEqual(campeoes.map((c) => c.nome).sort())
    fireEvent.click(abas[3]!)
    expect(nomes()).toEqual(campeoes.filter((c) => c.posicao === 'meio' || c.posicao2 === 'meio').map((c) => c.nome).sort())
  })

  it('a busca acha pelo nome em todas as posições, sem ligar para acento ou maiúscula', () => {
    abrirEm(noDraft())
    tocar('Buscar campeão')
    const campo = screen.getByRole('searchbox', { name: 'Nome do campeão' })
    fireEvent.change(campo, { target: { value: ' CAMPEAO 7' } })
    const nomes = () => cartoes().map((c) => c.querySelector('span')!.textContent)
    expect(nomes().sort()).toEqual(['Campeão 7', ...Array.from({ length: 10 }, (_, i) => `Campeão ${70 + i}`)].sort())
    fireEvent.change(campo, { target: { value: 'xyz' } })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByText('Nenhum campeão com esse nome.')).toBeTruthy()
    tocar('Fechar busca')
    expect(cartoes().length).toBeGreaterThan(10)
    expect(screen.getAllByRole('tab')).toHaveLength(6)
  })

  it('banir pela busca fecha a busca na próxima vez', () => {
    const g = abrirEm(noDraft())
    const antes = acoes(g).length
    tocar('Buscar campeão')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'campeão 42' } })
    fireEvent.click(livre())
    tocar('Banir Campeão 42')
    expect(acoes(g)[antes]).toEqual({ tipo: 'campeao', id: 'c42' })
    passar(3000)
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('quem está na aba Todos continua nela depois de escolher', () => {
    abrirEm(noDraft())
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    fireEvent.click(livre())
    tocar(/^Banir /)
    passar(3000)
    expect(screen.getByRole('tab', { name: 'Todos' }).getAttribute('aria-selected')).toBe('true')
    expect(cartoes()).toHaveLength(80)
  })

  it('diz quem baniu cada campeão e o que o rival acabou de banir', () => {
    const d = jogarAte(noDraft(), (x) => x.draft!.passo >= 2)
    abrirEm(d)
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    const eu = meuLado(d)
    const rival = eu === 'azul' ? 'vermelho' : 'azul'
    const nome = (id: string) => d.serie.config.mundo.campeoes.find((c) => c.id === id)!.nome
    const com = (texto: string) => cartoes().filter((c) => c.querySelector('small')!.textContent === texto).map((c) => c.querySelector('span')!.textContent).sort()
    expect(com('Seu ban')).toEqual(d.draft!.bans[eu].map(nome).sort())
    expect(com('Ban do rival')).toEqual(d.draft!.bans[rival].map(nome).sort())
    expect(screen.getByText(new RegExp(`^Rival baniu .*${nome(d.draft!.bans[rival].at(-1)!)}`))).toBeTruthy()
  })

  it('tocar na opinião seleciona o campeão', () => {
    const d = jogarAte(noDraft(), (x) => x.opinioes.length === 2)
    abrirEm(d)
    const o = d.opinioes[0]!
    fireEvent.click(screen.getByText(new RegExp(o.texto.replace(/[.?!]/g, '.'))))
    const nome = d.serie.config.mundo.campeoes.find((c) => c.id === o.campeaoId)!.nome
    expect(botao(`Escolher ${nome}`)).toBeTruthy()
  })

  it('com o relógio, 30 s sem ação fazem a escolha; com a tela escondida, o tempo para', () => {
    const g = abrirEm(noDraft({ relogio: true }))
    const antes = acoes(g).length
    passar(20_000)
    esconder(true)
    passar(60_000)
    expect(acoes(g)).toHaveLength(antes)
    esconder(false)
    passar(8_000)
    expect(acoes(g)).toHaveLength(antes)
    passar(3_000)
    expect(acoes(g)).toHaveLength(antes + 1)
  })

  it('o relógio confirma o campeão selecionado', () => {
    const g = abrirEm(noDraft({ relogio: true }))
    const alvo = livre(4)
    fireEvent.click(alvo)
    passar(31_000)
    const nome = novo().serie.config.mundo.campeoes.find((c) => c.id === acoes(g).at(-1)!.id)!.nome
    expect(alvo.textContent).toContain(nome)
  })

  it('sem o relógio, nada acontece sozinho', () => {
    const g = abrirEm(noDraft())
    const antes = acoes(g).length
    passar(300_000)
    expect(acoes(g)).toHaveLength(antes)
  })

  it('trocar dois campeões de posição avisa quem ficou fora e vale na partida', () => {
    const d = jogarAte(noDraft(), (x) => x.fase === 'posicoes')
    const g = abrirEm(d)
    const lista = () => screen.getByRole('list', { name: 'Seu time' })
    const antes = within(lista()).getAllByRole('button').map((b) => b.textContent)
    fireEvent.click(within(lista()).getAllByRole('button')[0]!)
    fireEvent.click(within(lista()).getAllByRole('button')[4]!)
    expect(within(lista()).getAllByRole('button').map((b) => b.textContent)).not.toEqual(antes)
    expect(acoes(g).at(-1)).toEqual({ tipo: 'trocarPosicoes', de: 'topo', para: 'suporte' })
    expect(within(lista()).getAllByText('Fora de posição').length).toBeGreaterThan(0)
  })

  it('simular o resto pede confirmação e vai para a partida', () => {
    const g = abrirEm(noDraft())
    tocar('Simular o resto')
    expect(acoes(g).at(-1)!.tipo).toBe('lados')
    tocar('Confirmar simulação')
    expect(acoes(g).some((a) => a.tipo === 'simularDraft')).toBe(true)
  })

  it('no quinto jogo, mostra os 40 bloqueados e ainda permite terminar', () => {
    let d = novo()
    for (let i = 0; d.serie.jogos.length < 4 || d.fase !== 'draft'; i++) {
      if (d.fase === 'fim') d = novo({ semente: `s${i}` })
      d = d.fase === 'draft' && d.serie.jogos.length < 4
        ? agir(d, { tipo: 'simularDraft' })
        : d.fase === 'partida' ? agir(d, { tipo: 'irAoFim', estilo: 'medio' }) : jogarAte(d, (x) => x.acoes.length > d.acoes.length)
    }
    const g = abrirEm(d)
    let usados = 0
    for (const t of screen.getAllByRole('tab')) {
      fireEvent.click(t)
      usados += cartoes().filter((c) => /Usado no jogo [1-4]/.test(c.textContent!)).length
    }
    expect(usados).toBeGreaterThanOrEqual(40)
    for (let i = 0; i < 10; i++) escolherUm()
    expect(screen.getByRole('heading', { name: 'Confira as posições' })).toBeTruthy()
    cleanup()
    expect(g.valor).not.toBeNull()
  })
})
