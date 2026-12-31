import { describe, expect, it } from 'vitest'
import {
  aplicarAcao, distribuirPosicoes, iniciarDraft, opcoesValidas, proximaAcao, type ContextoDraft,
} from '../../src/motor/draft'
import { POSICOES } from '../../src/tipos'
import { criarCampeao, criarEscalacao, criarMundoTeste } from '../fabricas'

const ctx: ContextoDraft = {
  mundo: criarMundoTeste(),
  escalacoes: { azul: criarEscalacao(75, 't1'), vermelho: criarEscalacao(75, 't2') },
  patch: {},
}

describe('draft', () => {
  it('segue a sequência: 6 bans, 6 picks, 4 bans, 4 picks', () => {
    let e = iniciarDraft('azul', [])
    const acoes: string[] = []
    for (let a = proximaAcao(e, ctx.mundo.regras); a; a = proximaAcao(e, ctx.mundo.regras)) {
      acoes.push(`${a.tipo === 'ban' ? 'B' : 'P'}${a.lado === 'azul' ? 1 : 2}`)
      e = aplicarAcao(e, opcoesValidas(e, ctx)[0]!, ctx)
    }
    expect(acoes.join(' ')).toBe('B1 B2 B1 B2 B1 B2 P1 P2 P2 P1 P1 P2 B2 B1 B2 B1 P2 P1 P1 P2')
    expect(e.picks.azul).toHaveLength(5)
    expect(e.picks.vermelho).toHaveLength(5)
    expect(e.bans.azul).toHaveLength(5)
  })

  it('quem escolhe primeiro pode ser o vermelho', () => {
    expect(proximaAcao(iniciarDraft('vermelho', []), ctx.mundo.regras)).toEqual({ lado: 'vermelho', tipo: 'ban' })
  })

  it('recusa campeão banido, escolhido, bloqueado ou inexistente', () => {
    let e = iniciarDraft('azul', ['c80'])
    expect(() => aplicarAcao(e, 'c80', ctx)).toThrow()
    expect(() => aplicarAcao(e, 'nada', ctx)).toThrow()
    e = aplicarAcao(e, 'c1', ctx)
    expect(() => aplicarAcao(e, 'c1', ctx)).toThrow()
    expect(opcoesValidas(e, ctx)).not.toContain('c1')
    expect(opcoesValidas(e, ctx)).not.toContain('c80')
  })

  it('não altera o estado original', () => {
    const e = iniciarDraft('azul', [])
    const antes = JSON.stringify(e)
    aplicarAcao(e, 'c1', ctx)
    expect(JSON.stringify(e)).toBe(antes)
  })

  it('não deixa banir o último campeão que os times precisam para uma posição', () => {
    // Só restam dois campeões de topo: um para cada time.
    const topos = ctx.mundo.campeoes.filter((c) => c.posicao === 'topo').map((c) => c.id)
    const e = iniciarDraft('azul', topos.slice(2))
    for (const id of topos.slice(0, 2)) expect(opcoesValidas(e, ctx)).not.toContain(id)
  })
})

describe('distribuirPosicoes', () => {
  const campeoes = [
    criarCampeao({ id: 'a', posicao: 'meio', posicao2: 'topo' }),
    criarCampeao({ id: 'b', posicao: 'meio' }),
    criarCampeao({ id: 'c', posicao: 'cacador' }),
    criarCampeao({ id: 'd', posicao: 'atirador' }),
    criarCampeao({ id: 'e', posicao: 'suporte' }),
  ]
  it('usa a segunda posição quando compensa', () => {
    expect(distribuirPosicoes(['a', 'b', 'c', 'd', 'e'], criarEscalacao(75, 't1', campeoes), campeoes)).toEqual({
      topo: 'a', meio: 'b', cacador: 'c', atirador: 'd', suporte: 'e',
    })
  })

  it('entre posições possíveis, prefere quem domina o campeão', () => {
    const dois = [criarCampeao({ id: 'a', posicao: 'meio', posicao2: 'topo' }), criarCampeao({ id: 'b', posicao: 'meio', posicao2: 'topo' }), ...campeoes.slice(2)]
    const esc = criarEscalacao(75, 't1', dois)
    esc.jogadores.meio.maestrias['b'] = 10
    expect(distribuirPosicoes(['a', 'b', 'c', 'd', 'e'], esc, dois)).toMatchObject({ topo: 'b', meio: 'a' })
  })

  it('sempre preenche as cinco, mesmo com campeões da mesma posição', () => {
    const iguais = Array.from({ length: 5 }, (_, i) => criarCampeao({ id: `m${i}`, posicao: 'meio' }))
    const d = distribuirPosicoes(iguais.map((c) => c.id), criarEscalacao(75, 't1', iguais), iguais)
    expect(Object.keys(d).sort()).toEqual([...POSICOES].sort())
    expect(new Set(Object.values(d)).size).toBe(5)
  })
})
