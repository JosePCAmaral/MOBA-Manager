import { expect, it } from 'vitest'
import { escalarTitulares } from '../../src/motor/escalar'
import { atributosIguais, criarJogador, criarMundoTeste } from '../fabricas'

it('escala o de maior over em cada posição', () => {
  const mundo = criarMundoTeste()
  mundo.jogadores.push(criarJogador({ id: 'craque', timeId: 't1', posicao: 'meio', atributos: atributosIguais(90) }))
  const e = escalarTitulares(mundo, 't1')
  expect(e.jogadores.meio.id).toBe('craque')
  expect(e.jogadores.topo.id).toBe('t1-topo')
})

it('recusa time sem jogador em alguma posição', () => {
  const mundo = criarMundoTeste()
  mundo.jogadores = mundo.jogadores.filter((j) => j.id !== 't1-topo')
  expect(() => escalarTitulares(mundo, 't1')).toThrow('topo')
})
