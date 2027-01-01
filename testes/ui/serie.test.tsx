// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { salvar } from '../../src/dia/save'
import { vencedorDaSerie } from '../../src/motor/serie'
import { criarDia } from '../../src/dia/dia'
import { comReservas, jogarAte, mundoMD, novo, preparo } from '../dia/apoio'
import { abrir, memoria, passar, tocar } from './apoio'

const RAPIDO = { modoDraft: 'simulado', modoPartida: 'direta' } as const
const MD3 = mundoMD(3)
const preferencias = (extra = {}) => {
  const p = memoria()
  p.valor = JSON.stringify({ meuTime: 't1', rival: 't2', estilo: 'medio', ...RAPIDO, ...extra })
  return p
}
const acoes = (g: { valor: string | null }) => JSON.parse(g.valor!).acoes as Record<string, string>[]
const tituloH1 = () => screen.getByRole('heading', { level: 1 }).textContent
/** Resolve a escolha de lado, que leva direto ao resultado nos modos rápidos. */
const escolherLado = () => fireEvent.click(screen.getAllByRole('button').find((b) => /^Lado|^\d?Escolher/.test(b.textContent!))!)
/** Abre a tela já com um jogo encerrado. */
function noResultado(g = memoria()) {
  const d = jogarAte(novo({ melhorDe: 3, ...RAPIDO }), (x) => x.fase === 'resultado')
  salvar(g, d)
  abrir(g, preferencias(), 'tela', MD3)
  tocar('Continuar série')
  return { g, d }
}

beforeEach(() => { vi.useFakeTimers() })

describe('série', () => {
  it('uma MD3 pela tela, do preparo ao fim da série', () => {
    const g = memoria()
    abrir(g, preferencias(), 'tela', MD3)
    tocar('Jogar')
    let jogos = 0
    for (; jogos < 3; jogos++) {
      escolherLado()
      expect(tituloH1()).toMatch(/^(Vitória|Derrota)$/)
      if (!screen.queryByRole('button', { name: 'Próximo jogo' })) { jogos++; break }
      tocar('Próximo jogo')
    }
    tocar('Ver a série')
    expect(tituloH1()).toMatch(/ venceu a série$/)
    const lista = within(screen.getByRole('list', { name: 'Jogos da série' })).getAllByRole('listitem')
    expect(lista).toHaveLength(jogos)
    for (const l of lista) expect(l.textContent).toMatch(/Jogo \d.*\d+ a \d+.*\d+ min/)
    tocar('Voltar ao início')
    expect(screen.getByRole('button', { name: 'Jogar' })).toBeTruthy()
  })

  it('mostra placar, três fatores, destaque, gráfico e dez jogadores', () => {
    const { d } = noResultado()
    expect(screen.getByRole('group', { name: /^Série: .+ \d, .+ \d$/ })).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'O que mais pesou' })).getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByRole('region', { name: 'Destaque da partida' }).textContent).toMatch(/\d+\/\d+\/\d+/)
    fireEvent.click(screen.getByRole('tab', { name: 'Ouro' }))
    expect(screen.getByRole('img', { name: /Vantagem de ouro/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Jogadores' }))
    const linhas = screen.getAllByRole('table').flatMap((t) => within(t).getAllByRole('row').slice(1))
    expect(linhas).toHaveLength(10)
    const s = d.partida!.stats[0]!
    expect(linhas[0]!.textContent).toContain(`${s.abates}/${s.mortes}/${s.assistencias}`)
  })

  it('trocar o modo antes do próximo jogo vale para ele', () => {
    const { g } = noResultado()
    tocar('Mudar como jogar')
    fireEvent.click(screen.getByRole('radio', { name: 'Assistir' }))
    tocar('Pronto')
    tocar('Próximo jogo')
    expect(acoes(g).at(-1)).toEqual({ tipo: 'proximoJogo', modoDraft: 'simulado', modoPartida: 'assistida' })
    escolherLado()
    expect(screen.getByRole('timer')).toBeTruthy()
  })

  describe('trocar jogador', () => {
    const MD5 = comReservas(mundoMD(5))
    function comBanco() {
      const g = memoria()
      salvar(g, jogarAte(criarDia(MD5, preparo(RAPIDO)), (x) => x.fase === 'resultado'))
      abrir(g, preferencias(), 'tela', MD5)
      tocar('Continuar série')
      return g
    }

    it('mostra quem entra e quem sai, troca e desfaz', () => {
      const g = comBanco()
      tocar('Trocar jogador')
      const linha = () => within(screen.getByRole('list', { name: 'Reservas' })).getAllByRole('listitem')
      expect(linha()).toHaveLength(1)
      expect(linha()[0]!.textContent).toMatch(/Meio.*Reserva t1.*100%.*70.*Titular.*Teste.*100%.*75/)
      tocar('Trocar Teste por Reserva t1')
      expect(acoes(g).at(-1)).toEqual({ tipo: 'trocarTitular', jogadorId: 't1-reserva' })
      expect(screen.getByRole('dialog', { name: 'Trocar jogador' })).toBeTruthy()
      tocar('Trocar Reserva t1 por Teste')
      expect(acoes(g).at(-1)).toEqual({ tipo: 'trocarTitular', jogadorId: 't1-meio' })
    })

    it('quem entrou joga o próximo jogo', () => {
      comBanco()
      tocar('Trocar jogador')
      tocar('Trocar Teste por Reserva t1')
      tocar('Pronto')
      tocar('Próximo jogo')
      escolherLado()
      fireEvent.click(screen.getByRole('tab', { name: 'Jogadores' }))
      expect(screen.getAllByText('Reserva t1')).toHaveLength(1)
    })

    it('sem reservas, não há botão', () => {
      noResultado()
      expect(screen.queryByRole('button', { name: 'Trocar jogador' })).toBeNull()
    })

    it('com a série encerrada, não há botão', () => {
      const g = memoria()
      const m = comReservas(mundoMD(1))
      abrir(g, preferencias(), 'tela', m)
      tocar('Jogar')
      escolherLado()
      expect(screen.getByRole('button', { name: 'Ver a série' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Trocar jogador' })).toBeNull()
    })
  })

  it('toque duplo em Próximo jogo conta uma vez', () => {
    const { g } = noResultado()
    const antes = acoes(g).length
    const b = screen.getByRole('button', { name: 'Próximo jogo' })
    fireEvent.click(b)
    fireEvent.click(b)
    expect(acoes(g)).toHaveLength(antes + 1)
  })

  it('recarregar na tela de resultado volta à mesma tela', () => {
    const { g } = noResultado()
    const texto = document.querySelector('[data-resultado]')!.textContent
    cleanup()
    abrir(g, preferencias(), 'tela', MD3)
    tocar('Continuar série')
    expect(document.querySelector('[data-resultado]')!.textContent).toBe(texto)
  })

  it('série terminada e já vista não aparece em Continuar', () => {
    const g = memoria()
    abrir(g, preferencias(), 'tela', mundoMD(1))
    tocar('Jogar')
    escolherLado()
    expect(screen.getByRole('button', { name: 'Ver a série' })).toBeTruthy()
    cleanup()
    abrir(g, preferencias(), 'tela', mundoMD(1))
    expect(screen.queryByRole('button', { name: 'Continuar série' })).toBeNull()
  })

  it('fechar o jogo durante a animação final não perde o resultado', () => {
    const g = memoria()
    const d = jogarAte(novo({ melhorDe: 1, modoDraft: 'simulado' }), (x) => x.fase === 'fim')
    expect(vencedorDaSerie(d.serie)).not.toBeNull()
    salvar(g, d)
    abrir(g, preferencias(), 'tela', mundoMD(1))
    tocar('Ver resultado')
    expect(tituloH1()).toMatch(/^(Vitória|Derrota)$/)
    expect(g.valor).toBeNull()
  })

  it('Jogar de novo começa outra série com os mesmos times', () => {
    const g = memoria()
    abrir(g, preferencias(), 'tela', mundoMD(1))
    tocar('Jogar')
    escolherLado()
    tocar('Ver a série')
    tocar('Jogar de novo')
    passar(100)
    const save = JSON.parse(g.valor!)
    expect(save.acoes).toHaveLength(0)
    expect(save.preparo).toMatchObject({ meuTime: 't1', rival: 't2', ...RAPIDO })
  })
})
