import { politicaIA } from '../../src/motor/decisoesIA'
import { opcoesValidas } from '../../src/motor/draft'
import { agir, contextoDraft, criarDia, meuLado, type Acao, type Dia, type Preparo } from '../../src/dia/dia'
import type { Mundo } from '../../src/tipos'
import { atributosIguais, criarJogador, criarMundoTeste } from '../fabricas'

export const mundo = criarMundoTeste()
/** O mundo de teste com outro formato de série. */
export const mundoMD = (melhorDe: 1 | 3 | 5): Mundo => ({ ...mundo, regras: { ...mundo.regras, melhorDe } })
/** Os dois times com um reserva no meio. */
export const comReservas = (m: Mundo): Mundo => ({
  ...m,
  jogadores: [...m.jogadores, ...['t1', 't2'].map((timeId) =>
    criarJogador({ id: `${timeId}-reserva`, nick: `Reserva ${timeId}`, timeId, atributos: atributosIguais(70) }))],
})
export const preparo = (extra: Partial<Preparo> = {}): Preparo => ({
  semente: 'dia', meuTime: 't1', rival: 't2', modoDraft: 'jogado', modoPartida: 'jogada', estilo: 'medio', relogio: false, ...extra,
})

/** Uma ação possível no estado atual, sempre a mesma. */
export function acaoPossivel(d: Dia): Acao {
  switch (d.fase) {
    case 'lados':
      return { tipo: 'lados', escolha: d.escolhaRival?.tipo === 'lado' ? { tipo: 'ordem', ordem: 'primeiro' } : { tipo: 'lado', lado: 'azul' } }
    case 'draft':
      return { tipo: 'campeao', id: opcoesValidas(d.draft!, contextoDraft(d))[3]! }
    case 'posicoes':
      return { tipo: 'confirmarPosicoes' }
    case 'partida':
      return { tipo: 'decidir', opcaoId: d.partida!.pendente!.opcoes[meuLado(d)][0]!.id }
    case 'resultado':
      return { tipo: 'proximoJogo', modoDraft: d.modoDraft, modoPartida: d.modoPartida }
    case 'fim':
      throw new Error('A série acabou.')
  }
}

export function jogarAte(d: Dia, parar: (d: Dia) => boolean, cada?: (d: Dia) => void): Dia {
  while (!parar(d)) {
    d = agir(d, acaoPossivel(d))
    cada?.(d)
  }
  return d
}
type Extra = Partial<Preparo> & { melhorDe?: 1 | 3 | 5 }
export const novo = ({ melhorDe = 5, ...extra }: Extra = {}) => criarDia(mundoMD(melhorDe), preparo(extra))
export const naPartida = (extra: Extra = {}) => jogarAte(novo({ modoDraft: 'simulado', ...extra }), (d) => d.fase === 'partida')
export const ia = politicaIA
