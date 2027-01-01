import { beforeAll, describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { calcularOver } from '../../src/motor/jogador'
import { criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { diasDoAno } from '../../src/mundo/temporada'
import { virarAno } from '../../src/mundo/viradaDoAno'
import { lerPack } from '../../src/pack/lerPack'
import { FUNCOES_STAFF, POSICOES } from '../../src/tipos'

const mundo = lerPack(carregarPack('packs/base')).mundo!
const nova = () => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId: 'gra', semente: 'virada' })
/** O ano terminado sem jogar: cada competição fica com um campeão qualquer. */
const noFim = (c: Carreira): Carreira => ({
  ...c, dia: diasDoAno(c.mundo),
  temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: [c.timeId] }])) },
})
const virar = (c: Carreira) => virarAno(noFim(c))

describe('dez viradas do ano', () => {
  const anos: Carreira[] = []
  beforeAll(() => {
    anos.push(nova())
    for (let i = 0; i < 10; i++) anos.push(virar(anos.at(-1)!))
  }, 60_000)

  it('todo time tem as cinco posições, estado e contrato para todos', () => {
    for (const c of anos) {
      for (const t of c.mundo.times) for (const p of POSICOES) expect(c.mundo.jogadores.some((j) => j.timeId === t.id && j.posicao === p), `${t.nome} ${p}`).toBe(true)
      for (const j of c.mundo.jogadores) {
        expect(c.vestiario.jogadores, j.nick).toHaveProperty(j.id)
        expect(c.vestiario.overNoComeco![j.id]).toBe(calcularOver(j))
        expect(c.mercado.contratos[j.id] !== undefined, j.nick).toBe(j.timeId !== '')
        expect(j.idade).toBeLessThanOrEqual(35)
      }
      expect(Object.keys(c.vestiario.jogadores)).toHaveLength(c.mundo.jogadores.length)
    }
  })

  it('os ids e os nicks de quem está em atividade não se repetem', () => {
    const vistos = new Map<string, string>()
    for (const c of anos) {
      const ativos = [...c.mundo.jogadores, ...(c.base?.jovens ?? [])]
      expect(new Set(ativos.map((j) => j.id)).size).toBe(ativos.length)
      expect(new Set(ativos.map((j) => j.nick)).size).toBe(ativos.length)
      for (const j of ativos) {
        expect(vistos.get(j.id) ?? j.nick).toBe(j.nick)
        vistos.set(j.id, j.nick)
      }
    }
  })

  it('todo ano há profissionais livres para contratar em cada função', () => {
    for (const c of anos) for (const f of FUNCOES_STAFF) expect(c.mundo.staff.filter((s) => s.timeId === '' && s.funcao === f).length).toBeGreaterThanOrEqual(5)
  })

  it('a mesma carreira virada duas vezes dá o mesmo mundo, e sobrevive ao JSON', () => {
    expect(virar(anos[2]!)).toEqual(anos[3])
    expect(JSON.parse(JSON.stringify(anos[3]))).toEqual(anos[3])
  })
})
