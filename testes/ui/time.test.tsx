// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { calcularOver } from '../../src/motor/jogador'
import { avancarDia, criarCarreira, type Carreira } from '../../src/mundo/carreira'
import { faixaPotencial } from '../../src/mundo/staff'
import { diasDoAno } from '../../src/mundo/temporada'
import { agendaDeTreinos, rivaisDaSemana } from '../../src/mundo/treinos'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras, type Carreiras } from '../../src/save/carreiras'
import type { Jogador, MembroStaff, Mundo } from '../../src/tipos'
import { App } from '../../src/ui/App'
import { avancarDias } from '../../src/ui/carreira/avancarDias'
import { TelaTime } from '../../src/ui/time/Time'
import { placar } from '../mundo/apoio'
import { packComTorneio } from '../pack/packTeste'
import { botao, memoria, tocar } from './apoio'

const antigo = lerPack(packComTorneio()).mundo!
const reserva = (j: Jogador): Jogador => ({ ...j, id: `${j.id}-b`, nick: `Banco ${j.posicao}`, potencial: 90, atributos: { ...j.atributos, mecanica: 60 } })
const livre = (id: string, qualidade: number, timeId = '', funcao: MembroStaff['funcao'] = 'tecnico'): MembroStaff => ({ id, nome: id, timeId, funcao, qualidade })
/** O pack de teste com um reserva no topo e no meio do t8, e três técnicos. */
const mundo: Mundo = {
  ...antigo,
  jogadores: [...antigo.jogadores, ...antigo.jogadores.filter((j) => j.id === 't8-topo' || j.id === 't8-meio').map(reserva)],
  staff: [livre('Atual', 50, 't8'), livre('Craque', 95), livre('Possível', 60)],
}
/** Com folga nos salários: o orçamento do pack de teste é igual para todos, e t8 é dos mais caros da liga. */
const nova = (m = mundo, extra: Partial<Carreira> = {}): Carreira => {
  const c = criarCarreira(m, { id: 'c', manager: 'Zé', timeId: 't8', semente: 'time' })
  return { ...c, financas: { ...c.financas!, crescimento: 2 }, ...extra }
}
const jogar = (c: { melhorDe: number }) => placar((c.melhorDe + 1) / 2, 0)
const ateMinha = (c: Carreira): Carreira => {
  const { carreira, parada } = avancarDia(c, jogar)
  return parada?.tipo === 'minhaSerie' ? carreira : ateMinha(carreira)
}

let fabrica: IDBFactory
let carreiras: Carreiras
const outraAba = () => criarCarreiras({ banco: criarBanco(fabrica) })
beforeEach(() => {
  fabrica = new IDBFactory()
  carreiras = outraAba()
})
const guardada = async () => {
  const r = await outraAba().abrir(1)
  if (!r.ok) throw new Error(r.motivo)
  return r.carreira
}
async function reabrir() {
  cleanup()
  carreiras = outraAba()
  const preferencias = memoria()
  preferencias.valor = JSON.stringify({ modoDraft: 'simulado', modoPartida: 'jogada', estilo: 'medio', relogio: false })
  render(<App mundo={antigo} carreiras={carreiras} guarda={memoria()} preferencias={preferencias} criarSemente={() => 'x'} esperaToque={0}
    avancador={{ avancar: (c, passo) => avancarDias(c, { passo, parou: () => false, jogar }), parar: () => {}, pular: () => {} }} />)
  fireEvent.click(await screen.findByRole('button', { name: /^Carreira de Zé/ }))
  await screen.findByRole('navigation', { name: 'Menu da carreira' })
}
async function abrir(c: Carreira, aba?: 'Treino' | 'Staff') {
  await outraAba().guardar(1, c)
  await reabrir()
  tocar('Time')
  if (aba) irPara(aba)
}
const irPara = (aba: string) => fireEvent.click(screen.getByRole('tab', { name: aba }))
const lista = (nome: string) => within(screen.getByRole('list', { name: nome }))
const ficha = (nick: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${nick}`) }))
const marcar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: nome }))

describe('elenco', () => {
  it('escala um reserva, e ele começa a série seguinte', async () => {
    await abrir(ateMinha(nova()))
    expect(lista('Titulares').getAllByRole('listitem')).toHaveLength(5)
    expect(lista('Reservas').getAllByRole('listitem')).toHaveLength(2)
    ficha('Banco topo')
    tocar('Escalar')
    tocar('Fechar')
    expect(lista('Titulares').getByRole('button', { name: /^Banco topo/ })).toBeTruthy()
    expect(lista('Reservas').getByRole('button', { name: /^Nick t8 topo/ })).toBeTruthy()
    await waitFor(async () => expect((await guardada()).vestiario.titulares).toEqual({ topo: 't8-topo-b' }))
    tocar('Início')
    tocar('Jogar')
    expect(within(screen.getByRole('region', { name: 'Seu time' })).getByText(/Banco topo/)).toBeTruthy()
  })

  it('Deixar com o técnico devolve a posição', async () => {
    await abrir(nova(mundo, { vestiario: { ...nova().vestiario, titulares: { topo: 't8-topo-b' } } }))
    ficha('Banco topo')
    tocar('Deixar com o técnico')
    tocar('Fechar')
    expect(lista('Titulares').getByRole('button', { name: /^Nick t8 topo/ })).toBeTruthy()
    await waitFor(async () => expect((await guardada()).vestiario.titulares).toEqual({}))
  })

  it('o potencial aparece só como faixa', async () => {
    await abrir(nova())
    ficha('Nick t8 topo')
    const j = mundo.jogadores.find((x) => x.id === 't8-topo')!
    const { de, ate } = faixaPotencial(j, 50)
    const texto = screen.getByRole('dialog').textContent!
    expect(calcularOver(j)).toBe(77)
    expect(texto).toContain(`${de} a ${ate}`)
    expect(texto).not.toMatch(/\b95\b/)
  })

  it('a ficha diz quanto o over mudou na temporada, e carreiras antigas não inventam um número', async () => {
    const c = nova()
    await abrir({ ...c, vestiario: { ...c.vestiario, overNoComeco: { ...c.vestiario.overNoComeco, 't8-topo': 75, 't8-cacador': 80 } } })
    ficha('Nick t8 topo')
    expect(screen.getByRole('dialog').textContent).toContain('Nesta temporada+2')
    tocar('Fechar')
    ficha('Nick t8 cacador')
    expect(screen.getByRole('dialog').textContent).toContain('Nesta temporada-3')
    const { overNoComeco: _, ...antigo } = c.vestiario
    cleanup()
    fabrica = new IDBFactory()
    carreiras = outraAba()
    await abrir({ ...c, vestiario: antigo })
    ficha('Nick t8 topo')
    expect(screen.getByRole('dialog').textContent).not.toContain('Nesta temporada')
  })
})

it('com a série em andamento, Escalar e Contratar ficam desligados e dizem por quê, e o treino segue livre', async () => {
  const aberta = { ...mundo, calendario: mundo.calendario.map((p) => ({ ...p, janela: true })) }
  await abrir(ateMinha(nova(aberta)))
  tocar('Início')
  tocar('Jogar')
  tocar('Começar')
  tocar('Sair da série')
  await screen.findByRole('button', { name: 'Continuar série' })
  tocar('Time')
  ficha('Banco topo')
  expect(botao('Escalar').disabled).toBe(true)
  expect(screen.getByText(/Termine a série de hoje/)).toBeTruthy()
  tocar('Fechar')
  irPara('Staff')
  expect(screen.getByText(/Termine a série de hoje/)).toBeTruthy()
  expect(botao('Ver candidatos a técnico').disabled).toBe(true)
  irPara('Treino')
  fireEvent.click(screen.getByRole('button', { name: /^Nick t8 topo/ }))
  marcar('Descanso')
  tocar('Pronto')
  await waitFor(async () => expect((await guardada()).vestiario.jogadores['t8-topo']!.foco).toEqual({ tipo: 'descanso' }))
  await reabrir()
  expect(botao('Continuar série')).toBeTruthy()
})

describe('treino', () => {
  it('muda o foco, reabre o jogo e o foco continua', async () => {
    await abrir(nova(), 'Treino')
    fireEvent.click(screen.getByRole('button', { name: /^Nick t8 meio/ }))
    marcar('Atributo')
    // Enquanto o atributo não é escolhido, nada muda.
    expect(screen.queryByRole('radio', { name: 'Treino forte' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Mecânica/ }))
    marcar('Treino forte')
    expect(screen.getByText(/energia/i, { selector: '[role=status]' })).toBeTruthy()
    tocar('Pronto')
    await waitFor(async () => expect((await guardada()).vestiario.jogadores['t8-meio']).toMatchObject({ foco: { tipo: 'atributo', atributo: 'mecanica' }, intensidade: 'forte' }))
    await reabrir()
    tocar('Time')
    irPara('Treino')
    expect(botao(/^Nick t8 meio/).textContent).toMatch(/Mecânica.*Forte/)
    fireEvent.click(botao(/^Nick t8 meio/))
    marcar('Campeão')
    fireEvent.click(within(screen.getByRole('group', { name: 'Campeão para treinar' })).getAllByRole('button')[0]!)
    tocar('Pronto')
    await waitFor(async () => expect((await guardada()).vestiario.jogadores['t8-meio']!.foco.tipo).toBe('campeao'))
  })

  const dias = () => lista('Treinos da semana').getAllByRole('listitem')

  it('tocar em um período troca o que o time faz, e os adversários mostrados são os que acontecem', async () => {
    let c = nova()
    await abrir(c, 'Treino')
    marcar('Semana do time')
    tocar(/^segunda de manhã: individual/)
    tocar(/^segunda de manhã: folga/)
    tocar(/^terça de tarde: em equipe/)
    await waitFor(async () => expect((await guardada()).vestiario.planoTreinos.dias?.slice(0, 3)).toEqual([['equipe', 'equipe'], ['individual', 'individual'], ['individual', 'equipe']]))
    expect((screen.getByRole('radio', { name: 'Eu decido' }) as HTMLInputElement).checked).toBe(true)
    const mostrados = dias().map((x) => x.textContent!)
    c = await guardada()
    const { treinos } = agendaDeTreinos(c)
    expect(treinos.filter((t) => t.dia === 0)).toHaveLength(2)
    while (c.dia < 5) c = avancarDia(c, jogar).carreira
    expect(c.vestiario.treinos.map(({ dia, periodo, rivalId }) => ({ dia, periodo, rivalId }))).toEqual(treinos)
    for (const t of treinos) expect(mostrados[t.dia]).toContain(mundo.times.find((x) => x.id === t.rivalId)!.sigla)
    marcar('O técnico decide')
    await waitFor(async () => expect((await guardada()).vestiario.planoTreinos.dias).toBeNull())
  })

  it('as horas somam os períodos da semana, e o texto diz quanto rende o treino individual', async () => {
    await abrir(nova(), 'Treino')
    marcar('Semana do time')
    const painel = () => screen.getByRole('region', { name: 'Horas da semana' }).textContent!
    // De segunda a sexta, metade para cada coisa.
    expect(painel()).toMatch(/Em equipe20 h.*Individual20 h.*Folga0 h.*rende o normal/)
    tocar(/^segunda de tarde: em equipe/)
    expect(painel()).toMatch(/Em equipe16 h.*Individual24 h.*rende 8% a mais/)
  })

  it('escolhe contra quem treinar, e o plano aparece na agenda', async () => {
    await abrir(nova(), 'Treino')
    marcar('Semana do time')
    tocar(/^Contra quem/)
    const rival = rivaisDaSemana(nova()).at(-1)!
    tocar(new RegExp(`Time ${rival}\\s*Liga`))
    expect(lista('Treinos da semana').getAllByRole('button', { name: new RegExp(`contra Time ${rival}$`) }).length).toBeGreaterThan(0)
    await waitFor(async () => expect((await guardada()).vestiario.planoTreinos.rivalId).toBe(rival))
  })

  it('o texto do foco não promete ganho a quem não sobe mais', async () => {
    const com = (idade: number, potencial: number) => nova({ ...mundo, jogadores: mundo.jogadores.map((j) => (j.id === 't8-topo' ? { ...j, idade, potencial } : j)) })
    const texto = (c: Carreira) => {
      cleanup()
      const { foco, intensidade } = { foco: { tipo: 'atributo', atributo: 'mecanica' } as const, intensidade: 'forte' as const }
      const x = { ...c, vestiario: { ...c.vestiario, jogadores: { ...c.vestiario.jogadores, 't8-topo': { ...c.vestiario.jogadores['t8-topo']!, foco, intensidade } } } }
      render(<TelaTime carreira={x} menu={null} serieAberta={false} mudar={() => {}} />)
      irPara('Treino')
      fireEvent.click(botao(/^Nick t8 topo/))
      return screen.getByText(/energia/i, { selector: '[role=status]' }).textContent!
    }
    expect(texto(com(18, 95))).toMatch(/ganha prioridade/)
    expect(texto(com(30, 77))).toMatch(/não sobe mais/)
    // No potencial e perto dele, o texto é o mesmo.
    expect(texto(com(23, 77))).toMatch(/evolui pouco/)
    expect(texto(com(23, 77))).toBe(texto(com(23, 78)))
  })

  it('a semana do time mostra o jogo, o descanso e por que não há treino em equipe', () => {
    const c = nova()
    const ver = (x: Carreira) => {
      cleanup()
      render(<TelaTime carreira={x} menu={null} serieAberta={false} mudar={() => {}} />)
      irPara('Treino')
      marcar('Semana do time')
      return screen.getByRole('tabpanel').textContent!
    }
    ver(c)
    expect(dias()[5]!.textContent).toMatch(/Jogo/)
    expect(dias()[6]!.textContent).toMatch(/Jogo/)
    ver({ ...c, dia: 7 })
    expect(dias()[0]!.textContent).toMatch(/Descanso/)
    const individual = Array.from({ length: 7 }, () => ['individual', 'individual'] as const)
    expect(ver({ ...c, dia: 6 })).toMatch(/Não há mais dias de treino/)
    expect(ver({ ...c, dia: 2, vestiario: { ...c.vestiario, planoTreinos: { dias: individual, rivalId: null } } })).toMatch(/Nenhum treino em equipe marcado/)
  })

  it('depois do último dia do ano, não marca treino em uma semana que não existe', () => {
    render(<TelaTime carreira={nova(mundo, { dia: diasDoAno(mundo) })} menu={null} serieAberta={false} mudar={() => {}} />)
    irPara('Treino')
    marcar('Semana do time')
    expect(screen.queryByRole('list', { name: 'Treinos da semana' })).toBeNull()
    expect(screen.queryByText(/Semana 15/)).toBeNull()
  })
})

describe('staff', () => {
  const naJanela = () => nova(mundo, { dia: 12 * 7 })

  it('fora da janela, mostra a semana em que a próxima abre', async () => {
    await abrir(nova(), 'Staff')
    expect(screen.getByText(/abre na semana 13/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Ver candidatos/ })).toBeNull()
  })

  it('na janela, contrata depois de confirmar; quem recusa aparece com o motivo', async () => {
    await abrir(naJanela(), 'Staff')
    tocar('Ver candidatos a técnico')
    const craque = lista('Candidatos').getByText('Craque').closest('li')!
    expect(within(craque).queryByRole('button')).toBeNull()
    expect(craque.textContent).toMatch(/Quer um time mais forte/)
    tocar('Contratar Possível')
    expect(lista('Candidatos').getByText('Possível').closest('li')!.textContent).toMatch(/R\$ 2,2 mil a mais por ano/)
    expect((await guardada()).mundo.staff).toEqual(mundo.staff)
    tocar('Confirmar Possível')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('region', { name: 'Técnico' }).textContent).toMatch(/Possível.*60.*já trocou/i)
    await waitFor(async () => expect((await guardada()).mundo.staff.find((s) => s.timeId === 't8')?.id).toBe('Possível'))
  })

  it('sem ninguém livre, diz que não há ninguém', async () => {
    await abrir(naJanela(), 'Staff')
    tocar('Ver candidatos a olheiro')
    expect(screen.getByText(/Ninguém disponível/)).toBeTruthy()
  })
})

it('carreira antiga sem reservas e sem staff abre as três telas', async () => {
  await abrir(nova(antigo))
  expect(screen.queryByRole('list', { name: 'Reservas' })).toBeNull()
  ficha('Nick t8 topo')
  tocar('Fechar')
  irPara('Treino')
  expect(botao(/^Nick t8 topo/)).toBeTruthy()
  irPara('Staff')
  expect(screen.getAllByText('Ninguém na função')).toHaveLength(3)
})

it('segunda aba do navegador: a mudança não cobre o progresso da outra', async () => {
  await abrir(nova())
  const b = outraAba()
  await b.abrir(1)
  const deLa = ateMinha(nova())
  await b.guardar(1, deLa)
  ficha('Banco topo')
  tocar('Escalar')
  expect(await screen.findByRole('dialog', { name: 'Carreira aberta em outro lugar' })).toBeTruthy()
  expect(await guardada()).toEqual(deLa)
})

it('a ficha do meu jogador mostra o contrato e abre a renovação', async () => {
  const c = nova()
  await abrir({ ...c, mercado: { ...c.mercado, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: id === 't8-topo' ? 1 : 3 }])) } })
  ficha('Nick t8 topo')
  const f = within(screen.getByRole('dialog', { name: 'Nick t8 topo' }))
  expect(f.getByText('Temporada 1')).toBeTruthy()
  fireEvent.click(f.getByRole('button', { name: 'Renovar' }))
  expect(screen.getByRole('radio', { name: '2 anos' })).toBeTruthy()
  cleanup()
  fabrica = new IDBFactory()
  await abrir({ ...c, mercado: { ...c.mercado, contratos: Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: 3 }])) } })
  ficha('Nick t8 topo')
  expect(screen.queryByRole('button', { name: 'Renovar' })).toBeNull()
})

it('da ficha de outro time dá para abrir a negociação de um jogador', async () => {
  await abrir(nova())
  tocar('Mundo')
  fireEvent.click(screen.getAllByRole('button', { name: 'Ver Time t7' })[0]!)
  const time = within(screen.getByRole('dialog', { name: 'Time t7' }))
  expect(time.getByText('Nick t7 meio').closest('li')!.textContent).toMatch(/contrato até a \dª temporada/)
  fireEvent.click(time.getByRole('button', { name: 'Negociar com Nick t7 meio' }))
  expect(screen.queryByRole('dialog', { name: 'Time t7' })).toBeNull()
  expect(within(screen.getByRole('dialog', { name: 'Nick t7 meio' })).getByText(/janela abre na semana/)).toBeTruthy()
})
