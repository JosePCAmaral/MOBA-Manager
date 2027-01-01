import { describe, expect, it } from 'vitest'
import { agir, criarDia } from '../../src/dia/dia'
import { esquecer, retomar, salvar, type Guarda } from '../../src/dia/save'
import { ATRIBUTOS } from '../../src/tipos'
import { comReservas, jogarAte, mundo, mundoMD, novo } from './apoio'

function memoria(inicial: string | null = null): Guarda & { valor: string | null } {
  return {
    valor: inicial,
    ler() { return this.valor },
    gravar(t) { this.valor = t },
    apagar() { this.valor = null },
  }
}
const AVISO = 'A série salva não pôde ser retomada.'

describe('retomar a série', () => {
  it('salvar e retomar em cada ação de uma MD3 devolve o mesmo estado', () => {
    const g = memoria()
    jogarAte(novo({ melhorDe: 3 }), (d) => d.fase === 'fim', (d) => {
      expect(salvar(g, d)).toBe(true)
      const { dia, aviso } = retomar(g)
      expect(aviso).toBeNull()
      expect(dia).toEqual(d)
    })
  })

  it('a troca é refeita ao reabrir a série', () => {
    const g = memoria()
    const d = agir(jogarAte(criarDia(comReservas(mundoMD(3)), novo().preparo), (x) => x.fase === 'resultado'), { tipo: 'trocarTitular', jogadorId: 't1-reserva' })
    salvar(g, d)
    expect(retomar(g).dia).toEqual(d)
    salvar(g, jogarAte(d, (x) => x.fase === 'partida'))
    expect(retomar(g).dia!.partida!.config.escalacoes[retomar(g).dia!.lados!.azul === 'a' ? 'azul' : 'vermelho'].jogadores.meio.id).toBe('t1-reserva')
  })

  it('sem nada salvo, não há dia nem aviso', () => {
    expect(retomar(memoria())).toEqual({ dia: null, aviso: null })
  })

  it('save estragado, de outra versão ou com dados que não existem: avisa e apaga', () => {
    const g = memoria()
    salvar(g, jogarAte(novo(), (d) => d.fase === 'draft' && d.draft!.passo > 3))
    const bom = JSON.parse(g.valor!)
    const ruins = [
      '{"vers', 'null', '[]', '{}',
      JSON.stringify({ ...bom, versao: 999 }),
      JSON.stringify({ ...bom, preparo: { ...bom.preparo, rival: 'sumiu' } }),
      JSON.stringify({ ...bom, acoes: [...bom.acoes, { tipo: 'campeao', id: 'sumiu' }] }),
      JSON.stringify({ ...bom, acoes: [{ tipo: 'inventada' }] }),
      JSON.stringify({ ...bom, acoes: 5 }),
    ]
    for (const texto of ruins) {
      const x = memoria(texto)
      expect(retomar(x), texto.slice(0, 60)).toEqual({ dia: null, aviso: AVISO })
      expect(x.valor).toBeNull()
    }
  })

  it('a série continua com o mundo em que começou, mesmo que o pack mude', () => {
    const g = memoria()
    const pack = structuredClone(mundo)
    const d = jogarAte(criarDia(pack, novo().preparo), (x) => x.fase === 'resultado')
    salvar(g, d)
    for (const j of pack.jogadores) for (const a of ATRIBUTOS) j.atributos[a] = 1
    const { dia, aviso } = retomar(g)
    expect(aviso).toBeNull()
    expect(dia!.serie.jogos).toEqual(d.serie.jogos)
    expect(dia!.serie.config.mundo.jogadores[0]!.atributos.rota).not.toBe(1)
  })

  it('série terminada fica guardada até o resultado ser visto', () => {
    const g = memoria('antigo')
    const d = jogarAte(novo({ melhorDe: 1, modoDraft: 'simulado', modoPartida: 'direta' }), (x) => x.fase === 'fim')
    salvar(g, d)
    expect(retomar(g).dia).toEqual(d)
    esquecer(g)
    expect(retomar(g)).toEqual({ dia: null, aviso: null })
  })

  it('aparelho sem espaço ou bloqueado não derruba o jogo', () => {
    const falha = () => { throw new Error('QuotaExceededError') }
    const g: Guarda = { ler: falha, gravar: falha, apagar: falha }
    expect(salvar(g, novo())).toBe(false)
    expect(retomar(g)).toEqual({ dia: null, aviso: null })
  })

  it('retomar uma MD5 quase no fim leva até 200 ms', () => {
    const g = memoria()
    const d = jogarAte(novo(), (x) => x.fase === 'fim' || x.serie.jogos.length === 4)
    salvar(g, d.fase === 'fim' ? jogarAte(novo(), (x) => x.serie.jogos.length === 2 && x.fase === 'resultado') : d)
    retomar(g)
    const t = performance.now()
    retomar(g)
    expect(performance.now() - t).toBeLessThan(200)
  })
})
