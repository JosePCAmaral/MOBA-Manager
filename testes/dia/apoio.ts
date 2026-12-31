import { politicaIA } from '../../src/motor/decisoesIA'
import { opcoesValidas } from '../../src/motor/draft'
import { agir, contextoDraft, criarDia, meuLado, type Acao, type Dia, type Preparo } from '../../src/dia/dia'
import { criarMundoTeste } from '../fabricas'

export const mundo = criarMundoTeste()
export const preparo = (extra: Partial<Preparo> = {}): Preparo => ({
  semente: 'dia', meuTime: 't1', rival: 't2', melhorDe: 5, modoDraft: 'jogado', modoPartida: 'jogada', estilo: 'medio', relogio: false, ...extra,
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
export const novo = (extra: Partial<Preparo> = {}) => criarDia(mundo, preparo(extra))
export const naPartida = (extra: Partial<Preparo> = {}) => jogarAte(novo({ modoDraft: 'simulado', ...extra }), (d) => d.fase === 'partida')
export const ia = politicaIA
