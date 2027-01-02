// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarRng, sortear } from '../../src/motor/rng'
import type { ConfigSerie } from '../../src/motor/serie'
import * as modulo from '../../src/mundo/carreira'
import { avancarDia, criarCarreira, criarMinhaSerie, registrarMinhaSerie, type Carreira } from '../../src/mundo/carreira'
import { diasDoAno, semanasDoAno, jogarDia, seriesDoDia } from '../../src/mundo/temporada'
import { definirTreinos } from '../../src/mundo/treinos'
import { lerPack } from '../../src/pack/lerPack'
import { criarBanco } from '../../src/save/banco'
import { criarCarreiras, type Carreiras } from '../../src/save/carreiras'
import { App } from '../../src/ui/App'
import { Avancando } from '../../src/ui/carreira/Avancando'
import { FimDoAno } from '../../src/ui/carreira/FimDoAno'
import { avancarDias, criarLeitura } from '../../src/ui/carreira/avancarDias'
import type { Avancador } from '../../src/ui/carreiraWorker'
import { nomeDoDia } from '../../src/ui/nomes'
import { jogarAte } from '../dia/apoio'
import { placar } from '../mundo/apoio'
import { comLigaSemJogos, packComTorneio } from '../pack/packTeste'
import { botao, memoria, tocar } from './apoio'

vi.mock('../../src/mundo/carreira', { spy: true })

const mundo = lerPack(packComTorneio()).mundo!
const RAPIDO = { modoDraft: 'simulado', modoPartida: 'direta', estilo: 'medio', relogio: false } as const
const jogar = (c: ConfigSerie) => (sortear(criarRng(c.semente)) < 0.5 ? placar((c.melhorDe + 1) / 2, 0) : placar(0, (c.melhorDe + 1) / 2))
const nova = (semente = 'tela', timeId = 't16') => criarCarreira(mundo, { id: 'c', manager: 'Zé', timeId, semente })
const ateMinha = (c: Carreira): Carreira => {
  const { carreira, parada } = avancarDia(c, jogar)
  return parada?.tipo === 'minhaSerie' ? carreira : ateMinha(carreira)
}

let fabrica: IDBFactory
let carreiras: Carreiras
/** Com `ler`, cada dia com jogos espera o jogador, como no jogo. Sem ele, os dias passam direto. */
let ler = false
/** Segura o avanço no fim do primeiro dia, sem ouvir nem Parar. */
let preso: Promise<void> | null = null
const chamadas = { avancar: 0 }
function criarAvancador(): Avancador {
  const leitura = criarLeitura(() => Promise.resolve())
  return {
    avancar(c, passo) {
      chamadas.avancar++
      leitura.comecar()
      return avancarDias(c, { passo, parou: leitura.parou, jogar, esperar: preso ? () => preso! : ler ? leitura.esperar : () => Promise.resolve() })
    },
    ...leitura,
  }
}
function abrirJogo(extra: { guarda?: ReturnType<typeof memoria>; modoPartida?: 'jogada'; mundo?: typeof mundo } = {}) {
  const preferencias = memoria()
  preferencias.valor = JSON.stringify({ ...RAPIDO, ...(extra.modoPartida && { modoPartida: extra.modoPartida }) })
  return render(<App mundo={extra.mundo ?? mundo} carreiras={carreiras} avancador={criarAvancador()} guarda={extra.guarda ?? memoria()} preferencias={preferencias} criarSemente={() => 'tela'} esperaToque={0} />)
}
const jogarHoje = () => { tocar('Jogar'); tocar('Começar') }
const outraAba = () => criarCarreiras({ banco: criarBanco(fabrica) })
const esperarBotao = (nome: string | RegExp) => screen.findByRole('button', { name: nome })
async function abrirCarreira() {
  fireEvent.click(await esperarBotao(/^Carreira de Zé/))
  await screen.findByRole('navigation', { name: 'Menu da carreira' })
}
const lado = () => fireEvent.click(screen.getAllByRole('button').find((b) => /^Lado|^\d?Escolher/.test(b.textContent!))!)
const guardada = async (vaga = 1) => {
  const r = await outraAba().abrir(vaga)
  if (!r.ok) throw new Error(r.motivo)
  return r
}
const jogarSerie = () => {
  for (let i = 0; i < 5; i++) {
    lado()
    if (screen.queryByRole('button', { name: 'Ver a série' })) return
    tocar('Próximo jogo')
  }
}

beforeEach(() => {
  fabrica = new IDBFactory()
  carreiras = outraAba()
  ler = false
  preso = null
  chamadas.avancar = 0
})
afterEach(() => { vi.restoreAllMocks() })

it('cria a carreira, avança até o primeiro jogo, joga e vê a tabela mudar', async () => {
  abrirJogo()
  fireEvent.click((await screen.findAllByRole('button', { name: /^Nova carreira/ }))[0]!)
  expect(botao('Começar carreira').disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome do manager' }), { target: { value: '  Zé ' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Liga Dois' }))
  tocar('Time t16')
  expect(within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem')).toHaveLength(5)
  expect(screen.getByRole('region', { name: 'Seu time' }).textContent).toMatch(/Time t16.*85.*R\$/)
  tocar('Começar carreira')
  await screen.findByRole('navigation', { name: 'Menu da carreira' })
  expect((await guardada()).carreira).toMatchObject({ manager: 'Zé', timeId: 't16', dia: 0 })

  const minhaLinha = () => within(screen.getByRole('table')).getAllByRole('row').find((l) => l.textContent!.includes('Time t16'))!.textContent
  const antes = minhaLinha()
  tocar('Avançar')
  await esperarBotao('Jogar')
  expect(screen.getByText('Hoje')).toBeTruthy()
  jogarHoje()
  jogarSerie()
  tocar('Ver a série')
  expect(screen.queryByRole('button', { name: 'Jogar de novo' })).toBeNull()
  tocar('Voltar à carreira')
  await esperarBotao('Avançar')
  expect(minhaLinha()).not.toBe(antes)
  await waitFor(async () => expect((await guardada()).carreira.temporada.competicoes['l2-1']!.estatisticas.jogadores['t16-topo']).toBeTruthy())
})

it('dois toques em Avançar valem um', async () => {
  await carreiras.guardar(1, nova())
  ler = true
  abrirJogo()
  await abrirCarreira()
  const b = botao('Avançar')
  fireEvent.click(b)
  fireEvent.click(b)
  expect(chamadas.avancar).toBe(1)
})

describe('placares dos outros jogos', () => {
  // O t8 joga no dia 5. Antes dele, só os dias 3 e 4 têm jogos, de outra liga.
  const avancar = async () => {
    await carreiras.guardar(1, definirTreinos(nova('tela', 't8'), { dias: Array.from({ length: 7 }, () => ['individual', 'individual']), rivalId: null }))
    ler = true
    abrirJogo()
    await abrirCarreira()
    tocar('Avançar')
    await esperarBotao('Continuar')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nomeDoDia(3))
  }
  it('o dia do treino mostra o resultado dele em uma linha própria', async () => {
    await carreiras.guardar(1, nova('tela', 't8'))
    ler = true
    abrirJogo()
    await abrirCarreira()
    tocar('Avançar')
    await esperarBotao('Continuar')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nomeDoDia(0))
    const treino = within(screen.getByRole('region', { name: 'Treino' })).getByRole('listitem')
    expect(treino.textContent).toMatch(/T8.*(2 a 0|0 a 2).*T\d/)
    expect(screen.queryByText('Sem jogos neste dia.')).toBeNull()
  })

  const umTempo = () => act(async () => { await new Promise((ok) => setTimeout(ok, 50)) })

  it('cada dia com jogos fica na tela até o toque, e Continuar volta ao Início, também no último antes da minha série', async () => {
    await avancar()
    await umTempo()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nomeDoDia(3))
    expect(within(screen.getByRole('region', { name: 'Liga Dois' })).getAllByRole('listitem')).toHaveLength(4)
    tocar('Continuar')
    await esperarBotao('Avançar')
    await umTempo()
    expect(screen.getByRole('navigation', { name: 'Menu da carreira' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nomeDoDia(4))
    await waitFor(async () => expect((await guardada()).carreira.dia).toBe(4))
    tocar('Avançar')
    await esperarBotao('Continuar')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nomeDoDia(4))
    tocar('Continuar')
    expect(await esperarBotao('Jogar')).toBeTruthy()
  })

  describe('separados por liga', () => {
    const jogada = (timeId: string) => {
      const c = nova('tela', timeId)
      let { temporada } = c
      // No pack de teste, cada liga tem os seus dias. Aqui a primeira rodada das duas cai também no dia 6.
      const competicoes = Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, {
        ...x, fases: x.fases.map((f) => ({ ...f, series: f.series.map((s, i) => (s.rodada === 1 && i % 2 === 0 ? { ...s, dia: 6 } : s)) })),
      }]))
      temporada = { ...temporada, competicoes }
      for (let dia = 0; dia < 14; dia++) temporada = jogarDia(mundo, temporada, dia, jogar)
      return { ...c, temporada }
    }
    const nada = () => {}
    const mostrar = (c: Carreira, dia: number) => render(
      <Avancando carreira={c} avancando={{ dia, lendo: true, pulando: false, parando: false }} pular={nada} parar={nada} />)
    const grupos = () => screen.getAllByRole('region').map((x) => x.getAttribute('aria-label'))
    const ligasDoDia = (c: Carreira, dia: number) => new Set(seriesDoDia(c.temporada, dia).map((x) => x.competicaoId)).size

    it('a minha liga vem primeiro, e as outras ficam à parte, com todos os jogos', () => {
      for (const [timeId, minha, outra] of [['t8', 'Liga Um', 'Liga Dois'], ['t16', 'Liga Dois', 'Liga Um']] as const) {
        const c = jogada(timeId)
        const dia = Array.from({ length: 14 }, (_, i) => i).find((d) => ligasDoDia(c, d) === 2)!
        mostrar(c, dia)
        expect(grupos()).toEqual([`Sua liga: ${minha}`, 'Outras ligas', outra])
        expect(within(screen.getByRole('region', { name: 'Outras ligas' })).queryByRole('region', { name: outra })).toBeTruthy()
        expect(screen.getAllByRole('listitem')).toHaveLength(seriesDoDia(c.temporada, dia).length)
        cleanup()
      }
    })

    it('sem jogo da minha liga, mostra só as outras, divididas', () => {
      mostrar(jogada('t8'), 3)
      expect(grupos()).toEqual(['Liga Dois'])
    })
  })

  it('Pular placares vai direto até a minha série', async () => {
    await avancar()
    tocar('Pular placares')
    expect(await esperarBotao('Jogar')).toBeTruthy()
    await waitFor(async () => expect((await guardada()).carreira.dia).toBe(5))
  })

  it('minimizar ou fechar com os placares na tela guarda até o dia deles', async () => {
    await avancar()
    expect((await guardada()).carreira.dia).toBe(0)
    const tela = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    tela.mockRestore()
    await waitFor(async () => expect((await guardada()).carreira.dia).toBe(4))
  })
})

it('reabrir no meio da minha série continua a série', async () => {
  await carreiras.guardar(1, ateMinha(nova()))
  abrirJogo({ modoPartida: 'jogada' })
  await abrirCarreira()
  jogarHoje()
  lado()
  expect(screen.getByRole('timer')).toBeTruthy()
  await waitFor(async () => expect((await guardada()).serie?.fase).toBe('partida'))
  cleanup()
  carreiras = outraAba()
  abrirJogo()
  await abrirCarreira()
  tocar('Continuar série')
  expect(screen.getByRole('timer')).toBeTruthy()
})

it('Sair no meio da série volta ao Início da carreira, com a série guardada', async () => {
  await carreiras.guardar(1, ateMinha(nova()))
  abrirJogo()
  await abrirCarreira()
  jogarHoje()
  tocar('Sair da série')
  expect(await esperarBotao('Continuar série')).toBeTruthy()
  await waitFor(async () => expect((await guardada()).serie?.fase).toBe('lados'))
  // E dali até a entrada, sem perder nada.
  tocar('Opções')
  tocar('Sair da carreira')
  await abrirCarreira()
  tocar('Continuar série')
  expect(screen.getAllByRole('button').some((b) => /^Lado|Escolher/.test(b.textContent!))).toBe(true)
})

it('sair com a série decidida, antes de ver o resultado, não o perde', async () => {
  const c = ateMinha(nova())
  await carreiras.guardar(1, c)
  await carreiras.guardarSerie(1, jogarAte(criarMinhaSerie(c, { ...RAPIDO, modoPartida: 'jogada' }), (d) => d.fase === 'fim'))
  abrirJogo()
  await abrirCarreira()
  tocar('Ver resultado')
  tocar('Ver a série')
  tocar('Voltar à carreira')
  expect(await esperarBotao('Avançar')).toBeTruthy()
  await waitFor(async () => expect((await guardada()).serie).toBeNull())
})

describe('amistoso', () => {
  it('não mexe na carreira, e a sua série fica guardada ao sair', async () => {
    const c = nova()
    await carreiras.guardar(1, c)
    const guarda = memoria()
    abrirJogo({ guarda })
    fireEvent.click(await esperarBotao('Amistoso'))
    tocar('Jogar')
    tocar('Sair da série')
    expect(await esperarBotao(/^Carreira de Zé/)).toBeTruthy()
    expect(guarda.valor).not.toBeNull()
    tocar('Amistoso')
    expect(botao('Continuar série')).toBeTruthy()
    tocar('Voltar')
    expect(await esperarBotao('Amistoso')).toBeTruthy()
    expect((await guardada()).carreira).toEqual(c)
  })
})

describe('problemas ao guardar', () => {
  it('sem espaço: avisa, oferece exportar o estado da tela e segue jogando', async () => {
    await carreiras.guardar(1, nova())
    abrirJogo()
    await abrirCarreira()
    const guardar = vi.spyOn(carreiras, 'guardar').mockResolvedValue('cheio')
    tocar('Avançar')
    await esperarBotao('Jogar')
    expect(await screen.findByText(/Sem espaço no aparelho/)).toBeTruthy()
    let arquivo: Blob | undefined
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => { arquivo = b; return 'blob:x' }, revokeObjectURL: () => {} }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    tocar('Exportar')
    await waitFor(() => expect(arquivo).toBeTruthy())
    expect(JSON.parse(await arquivo!.text()).carreira.dia).toBeGreaterThan(0)
    // Guardar só a série não apaga o aviso: a carreira continua sem ser guardada.
    jogarHoje()
    tocar('Sair da série')
    expect(await screen.findByText(/Sem espaço no aparelho/)).toBeTruthy()
    // Com espaço de novo, a próxima ação guarda tudo.
    guardar.mockRestore()
    tocar('Continuar série')
    lado()
    await waitFor(async () => expect((await guardada()).carreira.temporada.competicoes['l2-1']!.estatisticas.jogadores['t16-topo']).toBeTruthy())
  })

  it('aberta em outra aba: avisa e só deixa sair', async () => {
    await carreiras.guardar(1, nova())
    abrirJogo()
    await abrirCarreira()
    const b = outraAba()
    await b.abrir(1)
    const deLa = ateMinha(nova())
    await b.guardar(1, deLa)
    tocar('Avançar')
    expect(await screen.findByRole('dialog', { name: 'Carreira aberta em outro lugar' })).toBeTruthy()
    tocar('Voltar à entrada')
    expect(await esperarBotao(/^Carreira de Zé/)).toBeTruthy()
    expect((await guardada()).carreira).toEqual(deLa)
  })

  it('depois de perder a carreira para outra aba, um avanço que ainda termina não grava', async () => {
    await carreiras.guardar(1, nova())
    let soltar = () => {}
    preso = new Promise((ok) => { soltar = ok })
    abrirJogo()
    await abrirCarreira()
    tocar('Avançar')
    await screen.findByRole('heading', { name: nomeDoDia(0) })
    const b = outraAba()
    await b.abrir(1)
    const deLa = ateMinha(nova())
    await b.guardar(1, deLa)
    const tela = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    tela.mockRestore()
    expect(await screen.findByRole('dialog', { name: 'Carreira aberta em outro lugar' })).toBeTruthy()
    tocar('Voltar à entrada')
    // Reabrir devolve o controle da vaga a esta aba.
    await abrirCarreira()
    await act(async () => { soltar(); await new Promise((ok) => setTimeout(ok, 50)) })
    expect((await guardada()).carreira).toEqual(deLa)
  })

  it('resultado que não entra na carreira: avisa, e a série não se perde', async () => {
    const c = ateMinha(nova())
    await carreiras.guardar(1, c)
    abrirJogo()
    await abrirCarreira()
    jogarHoje()
    const espiao = vi.spyOn(modulo, 'registrarMinhaSerie').mockImplementation(() => { throw new Error('dados impossíveis') })
    jogarSerie()
    tocar('Ver a série')
    tocar('Voltar à carreira')
    expect((await screen.findByRole('alert')).textContent).toMatch(/resultado .* não entrou na carreira/)
    espiao.mockRestore()
    tocar('Ver resultado')
    tocar('Ver a série')
    tocar('Voltar à carreira')
    expect(await esperarBotao('Avançar')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('aparelho que não guarda nada: explica, e o amistoso funciona', async () => {
    vi.spyOn(carreiras, 'listar').mockRejectedValue(new Error('bloqueado'))
    abrirJogo()
    expect(await screen.findByText(/não deixa o jogo guardar/)).toBeTruthy()
    tocar('Amistoso')
    expect(botao('Jogar')).toBeTruthy()
  })
})

describe('vagas', () => {
  it('importar em uma vaga que outra aba ocupou não apaga a carreira de lá', async () => {
    await carreiras.guardar(1, nova())
    const { container } = abrirJogo()
    await esperarBotao(/^Carreira de Zé/)
    const deLa = { ...nova('outra'), manager: 'Ana' }
    await outraAba().guardar(2, deLa)
    fireEvent.click(screen.getByRole('button', { name: 'Importar na vaga 2' }))
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [await carreiras.exportar(1)] } })
    expect(await screen.findByText(/mudou em outra aba/)).toBeTruthy()
    expect((await guardada(2)).carreira.manager).toBe('Ana')
    expect(await esperarBotao(/^Carreira de Ana/)).toBeTruthy()
  })

  it('os três pontos abrem um menu, que fecha tocando fora ou com Esc', async () => {
    await carreiras.guardar(1, nova())
    const { container } = abrirJogo()
    const pontos = await esperarBotao('Opções da carreira de Zé')
    for (const fechar of [() => fireEvent.click(container.querySelector('.fora-do-menu')!), () => fireEvent.keyDown(botao('Exportar save'), { key: 'Escape' }), () => fireEvent.click(pontos)]) {
      fireEvent.click(pontos)
      expect(pontos.getAttribute('aria-expanded')).toBe('true')
      expect(botao('Exportar save')).toBeTruthy()
      fechar()
      expect(screen.queryByRole('button', { name: 'Exportar save' })).toBeNull()
    }
  })

  it('renomear o técnico muda a credencial e a carreira', async () => {
    await carreiras.guardar(1, nova())
    abrirJogo()
    fireEvent.click(await esperarBotao('Opções da carreira de Zé'))
    tocar('Renomear técnico')
    const campo = screen.getByRole('textbox', { name: 'Nome do técnico' })
    for (const igual of ['  ', ' Zé ']) {
      fireEvent.change(campo, { target: { value: igual } })
      expect((botao('Salvar') as HTMLButtonElement).disabled).toBe(true)
    }
    fireEvent.change(campo, { target: { value: ' Ana ' } })
    tocar('Salvar')
    expect(await esperarBotao(/^Carreira de Ana/)).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect((await guardada()).carreira.manager).toBe('Ana')
  })

  it('excluir pede confirmação', async () => {
    await carreiras.guardar(1, nova())
    abrirJogo()
    fireEvent.click(await esperarBotao('Opções da carreira de Zé'))
    tocar('Excluir carreira')
    tocar('Cancelar')
    expect(await outraAba().listar()).toHaveLength(1)
    tocar('Opções da carreira de Zé')
    tocar('Excluir carreira')
    tocar('Excluir para sempre')
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Nova carreira/ })).toHaveLength(3))
    expect(await outraAba().listar()).toHaveLength(0)
  })

  it('importar em uma vaga vazia entra direto', async () => {
    await carreiras.guardar(1, nova())
    const { container } = abrirJogo()
    await esperarBotao(/^Carreira de Zé/)
    const arquivo = await carreiras.exportar(1)
    fireEvent.click(screen.getByRole('button', { name: 'Importar na vaga 2' }))
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [arquivo] } })
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Carreira de Zé/ })).toHaveLength(2))
  })

  it('arquivo errado e carreira que não abre explicam o motivo', async () => {
    await carreiras.guardar(1, nova())
    const { container } = abrirJogo()
    fireEvent.click(await esperarBotao('Importar na vaga 2'))
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new Blob(['x'])] } })
    expect(await screen.findByText(/não é uma carreira/)).toBeTruthy()
    fireEvent.click(await esperarBotao('Fechar'))
    vi.spyOn(carreiras, 'abrir').mockResolvedValue({ ok: false, motivo: 'De uma versão mais nova.' })
    tocar(/^Carreira de Zé/)
    expect(await screen.findByText('De uma versão mais nova.')).toBeTruthy()
  })
})

it('ao fim de uma fase, conta como o meu time terminou', async () => {
  let c = nova()
  // Joga até a véspera do fim da fase regular.
  for (;;) {
    const r = avancarDia(c, jogar)
    if (r.parada?.tipo === 'faseEncerrada') break
    c = r.carreira
    if (r.parada?.tipo === 'minhaSerie') c = registrarMinhaSerie(c, jogarAte(criarMinhaSerie(c, RAPIDO), (d) => d.fase === 'fim'))
  }
  await carreiras.guardar(1, c)
  abrirJogo()
  await abrirCarreira()
  tocar('Avançar')
  const folha = await screen.findByRole('dialog', { name: 'Fase encerrada' })
  expect(folha.textContent).toMatch(/Liga Dois etapa 1.*Fase regular.*Time t16 terminou em \dº/)
  tocar('Continuar')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('fim do ano mostra os campeões e a minha campanha, e começa o próximo', async () => {
  let c = nova()
  while (c.dia < diasDoAno(mundo)) {
    const r = avancarDia(c, jogar)
    c = r.carreira
    if (r.parada?.tipo === 'minhaSerie') c = registrarMinhaSerie(c, jogarAte(criarMinhaSerie(c, RAPIDO), (d) => d.fase === 'fim'))
  }
  await carreiras.guardar(1, c)
  abrirJogo()
  fireEvent.click(await esperarBotao(/^Carreira de Zé/))
  expect(await screen.findByRole('heading', { name: 'Fim da temporada 1' })).toBeTruthy()
  const texto = document.body.textContent!
  for (const x of mundo.competicoes) {
    const campeao = mundo.times.find((t) => t.id === c.temporada.competicoes[x.id]!.classificacao![0])!
    expect(texto).toContain(campeao.nome)
  }
  expect(screen.getByRole('list', { name: 'Sua campanha' }).textContent).toMatch(/Liga Dois etapa 1\s*\dº/)
  tocar('Começar a temporada 2')
  expect(await esperarBotao('Avançar')).toBeTruthy()
  await waitFor(async () => expect((await guardada()).carreira).toMatchObject({ dia: 0, temporada: { numero: 2 } }))
})

it('o fim do ano mostra quem se aposentou no meu time', () => {
  const c = nova()
  const idade = (id: string) => (id === 't16-topo' || id === 't3-meio' ? 36 : 21)
  const m = { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: idade(j.id) })) }
  const ninguemPara = { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: 21 })) }
  const fim = (m2: typeof m) => ({ ...c, mundo: m2, dia: diasDoAno(mundo), temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['t1'] }])) } })
  const mostrar = (x: Carreira) => { cleanup(); render(<FimDoAno carreira={x} menu={null} exportar={() => {}} virar={() => {}} />) }
  mostrar(fim(m))
  expect(screen.getByRole('list', { name: 'Aposentadorias no seu time' }).textContent).toMatch(/Nick t16 topo.*Topo.*37 anos/)
  expect(screen.getByRole('list', { name: 'Aposentadorias nos outros times' }).textContent).toMatch(/Nick t3 meio/)
  mostrar(fim(ninguemPara))
  expect(screen.queryByRole('heading', { name: 'Aposentadorias' })).toBeNull()
})

it('o fim do ano lista as chegadas, as saídas, as renovações e os novatos do meu time', () => {
  const c = nova()
  const contratos = Object.fromEntries(Object.entries(c.mercado.contratos).map(([id, x]) => [id, { ...x, fim: id === 't16-topo' || id === 't16-meio' ? 1 : 3 }]))
  const { 't16-suporte': _, ...overNoComeco } = c.vestiario.overNoComeco!
  const semana = semanasDoAno(mundo)
  const fim: Carreira = {
    ...c, dia: diasDoAno(mundo), vestiario: { ...c.vestiario, overNoComeco },
    mundo: { ...c.mundo, jogadores: c.mundo.jogadores.map((j) => ({ ...j, idade: 21 })) },
    temporada: { ...c.temporada, competicoes: Object.fromEntries(Object.entries(c.temporada.competicoes).map(([id, x]) => [id, { ...x, classificacao: ['t1'] }])) },
    mercado: {
      ...c.mercado, contratos, naoRenovar: ['t16-topo'],
      movimentos: [{ semana, jogadorId: 't16-atirador', nick: 'Nick t16 atirador', de: 't3', para: 't16', valor: 5 }, { semana, jogadorId: 't3-topo', nick: 'Nick t3 topo', de: 't16', para: 't3', valor: 5 }],
    },
  }
  render(<FimDoAno carreira={fim} menu={null} exportar={() => {}} virar={() => {}} />)
  const lista = (nome: string) => screen.getByRole('list', { name: nome }).textContent
  expect(lista('Chegadas')).toMatch(/^Nick t16 atirador Veio de Time t3$/)
  expect(lista('Saídas')).toMatch(/Nick t3 topo Foi para Time t3.*Nick t16 topo Fica sem contrato/)
  expect(lista('Renovações da direção')).toMatch(/^Nick t16 meio Até a temporada 4/)
  expect(lista('Novatos no time principal')).toMatch(/^Nick t16 suporte/)
})

it('tocar em um time abre a ficha dele, e fechar volta ao mesmo lugar', async () => {
  await carreiras.guardar(1, ateMinha(nova()))
  abrirJogo()
  await abrirCarreira()
  fireEvent.click(screen.getAllByRole('button', { name: 'Ver Time t16' })[0]!)
  expect(screen.getByRole('dialog', { name: 'Time t16' })).toBeTruthy()
  tocar('Fechar')
  tocar('Mundo')
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Competições' })).getByRole('button', { name: /Liga Um/ }))
  fireEvent.click(botao('Ver Time t3'))
  expect(screen.getByRole('dialog', { name: 'Time t3' })).toBeTruthy()
  tocar('Fechar')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Liga Um')
})

it('Nova carreira não oferece times sem jogos, mas o amistoso oferece', async () => {
  abrirJogo({ mundo: lerPack(comLigaSemJogos(packComTorneio())).mundo! })
  fireEvent.click((await screen.findAllByRole('button', { name: /^Nova carreira/ }))[0]!)
  expect(screen.getByRole('radio', { name: 'Liga Dois' })).toBeTruthy()
  expect(screen.queryByRole('radio', { name: 'Acesso' })).toBeNull()
  tocar('Voltar')
  fireEvent.click(await esperarBotao('Amistoso'))
  tocar(/Seu time, toque para trocar/)
  expect(screen.getByRole('radio', { name: 'Acesso' })).toBeTruthy()
})

it('como jogar se decide antes da partida, e não no Início', async () => {
  await carreiras.guardar(1, ateMinha(nova()))
  abrirJogo()
  await abrirCarreira()
  expect(screen.queryByRole('button', { name: 'Mudar como jogar' })).toBeNull()
  tocar('Jogar')
  // Os dois times e as regras da série de hoje.
  expect(within(screen.getByRole('region', { name: 'Seu time' })).getByText('Time t16')).toBeTruthy()
  expect(within(screen.getByRole('region', { name: 'Time rival' })).getAllByRole('listitem')).toHaveLength(5)
  expect(screen.getByLabelText('Regras da partida').textContent).toMatch(/Liga Dois.*MD\d/)
  const passivo = () => screen.getByRole('radio', { name: 'Passivo' }) as HTMLInputElement
  tocar('Mudar como jogar')
  fireEvent.click(passivo())
  tocar('Pronto')
  // Voltar não começa a série nem esquece a escolha.
  tocar('Voltar')
  expect((await guardada()).serie).toBeNull()
  tocar('Mundo')
  tocar('Início')
  tocar('Jogar')
  tocar('Mudar como jogar')
  expect(passivo().checked).toBe(true)
  tocar('Pronto')
  tocar('Começar')
  await waitFor(async () => expect((await guardada()).serie?.preparo.estilo).toBe('passivo'))
})
