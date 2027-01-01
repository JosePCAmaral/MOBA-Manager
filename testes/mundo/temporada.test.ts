import { describe, expect, it } from 'vitest'
import { carregarPack } from '../../scripts/carregarPack'
import { escalarTitulares } from '../../src/motor/escalar'
import { calcularOver } from '../../src/motor/jogador'
import { criarRng, sortear } from '../../src/motor/rng'
import type { ConfigSerie } from '../../src/motor/serie'
import { calcularRanking, pontosDoAno } from '../../src/mundo/ranking'
import { simularSerie } from '../../src/mundo/simularSerie'
import { configDaSerie, criarTemporada, diasDoAno, jogarDia, seriesDoDia, type EnderecoSerie, type Temporada } from '../../src/mundo/temporada'
import { lerPack, type ArquivosPack } from '../../src/pack/lerPack'
import type { Mundo } from '../../src/tipos'
import { comLigaSemJogos, packComTorneio, trocarCelula } from '../pack/packTeste'
import { placar } from './apoio'

const arquivosBase = carregarPack('packs/base')
const base = lerPack(arquivosBase).mundo!
const pequeno = lerPack(packComTorneio()).mundo!

type Escolha = (e: EnderecoSerie, a: string, b: string) => string | undefined
/** Resultados sorteados na hora, sem o motor. `vence` pode decidir uma série. */
const rapido = (vence?: Escolha) => (c: ConfigSerie, e: EnderecoSerie) => {
  const r = criarRng(c.semente)
  const [a, b] = [c.escalacoes.a.timeId, c.escalacoes.b.timeId]
  const ganhou = (vence?.(e, a, b) ?? (sortear(r) < 0.5 ? a : b)) === a ? 'a' : 'b'
  const precisa = (c.melhorDe + 1) / 2
  const outro = Math.floor(sortear(r) * precisa)
  return ganhou === 'a' ? placar(precisa, outro) : placar(outro, precisa)
}
function jogarAno(mundo: Mundo, t: Temporada, vence?: Escolha, cada?: (t: Temporada, dia: number) => Temporada | void): Temporada {
  for (let dia = 0; dia < diasDoAno(mundo); dia++) {
    t = jogarDia(mundo, t, dia, rapido(vence))
    t = cada?.(t, dia) ?? t
  }
  return t
}
const ano = (mundo: Mundo, semente: string, vence?: Escolha, anteriores: Temporada[] = []) =>
  jogarAno(mundo, criarTemporada(mundo, anteriores.length + 1, semente, anteriores), vence)
const comp = (t: Temporada, id: string) => t.competicoes[id]!
const fase = (t: Temporada, c: string, f: string) => comp(t, c).fases.find((x) => x.faseId === f)!
const ligaDe = (mundo: Mundo, time: string) => mundo.times.find((t) => t.id === time)!.ligaId
const LIGAS = ['coreia', 'china', 'europa', 'america_norte', 'brasil', 'pacifico']
/** Faz os times de uma liga ganharem sempre de outras ligas em uma competição; entre eles, vale o sorteio. */
const dominio = (competicao: string, ordem: string[]): Escolha => (e, a, b) => {
  if (e.competicaoId !== competicao) return undefined
  const [x, y] = [a, b].map((t) => (ordem.includes(ligaDe(base, t)) ? ordem.indexOf(ligaDe(base, t)) : ordem.length))
  return x === y ? undefined : x! < y! ? a : b
}
const contar = (times: string[]) => Object.fromEntries(LIGAS.map((l) => [l, times.filter((t) => ligaDe(base, t) === l).length]))

describe('o ano inteiro', () => {
  it('toda competição termina com campeão, e toda série tem resultado', () => {
    const t = ano(base, 'ano')
    expect(Object.keys(t.competicoes)).toHaveLength(21)
    for (const c of base.competicoes) {
      const e = comp(t, c.id)
      expect(e.fases.map((f) => f.faseId)).toEqual(c.fases.map((f) => f.id))
      expect(e.fases.map((f) => f.times.length)).toEqual(c.fases.map((f) => f.times))
      expect(e.fases.flatMap((f) => f.series).every((s) => s.resultado)).toBe(true)
      const todos = new Set(e.fases.flatMap((f) => f.times))
      expect(new Set(e.classificacao)).toEqual(todos)
      expect(e.classificacao).toHaveLength(todos.size)
      const final = e.fases.at(-1)!.series.reduce((x, y) => (y.dia >= x.dia ? y : x))
      expect(e.classificacao![0]).toBe(final.resultado!.vencedor === 'a' ? final.a : final.b)
    }
    expect(comp(t, 'mundial').classificacao).toHaveLength(19)
  })

  it('em 20 anos sorteados, ninguém joga duas vezes no mesmo dia, e cada série cai na sua fase', () => {
    for (let i = 0; i < 20; i++) {
      const t = ano(base, `dias${i}`)
      const vistos = new Set<string>()
      for (const c of base.competicoes) for (const f of c.fases) for (const s of fase(t, c.id, f.id).series) {
        expect(Math.floor(s.dia / 7) + 1).toBeGreaterThanOrEqual(f.semana)
        expect(Math.floor(s.dia / 7) + 1).toBeLessThan(f.semana + f.semanas)
        expect(f.dias).toContain(s.dia % 7)
        for (const time of [s.a, s.b]) {
          expect(vistos.has(`${time} ${s.dia}`)).toBe(false)
          vistos.add(`${time} ${s.dia}`)
        }
      }
    }
  }, 30_000)

  it('na fase regular, ninguém joga mais de duas séries por semana', () => {
    const t = ano(base, 'semanas')
    for (const c of base.competicoes.filter((x) => x.ligaId)) {
      const { series, times } = fase(t, c.id, 'regular')
      for (const time of times) {
        const semanas = series.filter((s) => s.a === time || s.b === time).map((s) => Math.floor(s.dia / 7))
        for (const w of semanas) expect(semanas.filter((x) => x === w).length).toBeLessThanOrEqual(2)
      }
    }
  })

  it('a final é a última série da competição e cai no último dia de jogos', () => {
    const t = ano(base, 'final')
    const final = fase(t, 'mundial', 'mata').series.reduce((x, y) => (y.dia > x.dia ? y : x))
    expect(final.dia).toBe(38 * 7 + 6)
  })

  it('sobrevive a JSON a cada dia, e a mesma semente dá o mesmo ano', () => {
    const inteiro = ano(pequeno, 'json')
    const emPartes = jogarAno(pequeno, criarTemporada(pequeno, 1, 'json', []), undefined, (t) => JSON.parse(JSON.stringify(t)))
    expect(emPartes).toEqual(inteiro)
    expect(ano(pequeno, 'outra')).not.toEqual(inteiro)
  })

  it('jogar o dia não muda a temporada recebida, e repetir um dia não muda nada', () => {
    const t = criarTemporada(pequeno, 1, 'x', [])
    const copia = structuredClone(t)
    let depois = t
    for (let d = 0; d < 7; d++) depois = jogarDia(pequeno, depois, d, rapido())
    expect(t).toEqual(copia)
    expect(jogarDia(pequeno, depois, 6, rapido())).toEqual(depois)
  })
})

describe('regras das séries', () => {
  it('o tamanho e o Fearless vêm da fase, e playoffs e torneios são decisivos', () => {
    const t = ano(base, 'regras')
    const config = (c: string, f: string, filtro = (_: { decisiva: boolean }) => true) =>
      configDaSerie(base, t, { competicaoId: c, faseId: f, serieId: fase(t, c, f).series.find(filtro)!.id })
    expect(config('brasil-1', 'regular')).toMatchObject({ melhorDe: 3, decisivo: false, escolheNoPrimeiro: 'a' })
    expect(config('brasil-1', 'playoffs')).toMatchObject({ melhorDe: 5, decisivo: true })
    expect(config('mundial', 'suica', (s) => !s.decisiva)).toMatchObject({ melhorDe: 1, decisivo: true })
    expect(config('mundial', 'suica', (s) => s.decisiva)).toMatchObject({ melhorDe: 3, decisivo: true })
  })

  it('um ano pequeno com o motor de verdade soma as estatísticas', () => {
    let t = criarTemporada(pequeno, 1, 'motor', [])
    for (let d = 0; d < diasDoAno(pequeno); d++) t = jogarDia(pequeno, t, d, simularSerie)
    const c = comp(t, 'final')
    expect(c.classificacao).toHaveLength(9)
    const jogos = c.fases.flatMap((f) => f.series).flatMap((s) => s.resultado!.jogos)
    const jogadores = Object.values(c.estatisticas.jogadores)
    const soma = (k: 'jogos' | 'vitorias' | 'abates' | 'mortes') => jogadores.reduce((n, j) => n + j[k], 0)
    expect(soma('jogos')).toBe(10 * jogos.length)
    expect(soma('vitorias')).toBe(5 * jogos.length)
    expect(soma('abates')).toBe(jogos.reduce((n, j) => n + j.abates.a + j.abates.b, 0))
    expect(soma('mortes')).toBe(soma('abates'))
    const campeoes = Object.values(c.estatisticas.campeoes)
    expect(campeoes.reduce((n, x) => n + x.escolhas, 0)).toBe(10 * jogos.length)
    expect(campeoes.reduce((n, x) => n + x.bans, 0)).toBe(10 * jogos.length)
    // Vitórias de cada jogador batem com as séries do time dele.
    const campeao = c.classificacao![0]!
    const venceu = c.fases.flatMap((f) => f.series).reduce((n, s) => n + (s.a === campeao ? s.resultado!.placar.a : s.b === campeao ? s.resultado!.placar.b : 0), 0)
    expect(c.estatisticas.jogadores[`${campeao}-topo`]!.vitorias).toBe(venceu)
  }, 30_000)
})

describe('vagas nos torneios', () => {
  const nomesDosVices = (t: Temporada) => Object.fromEntries(LIGAS.map((l) => [l, comp(t, `${l}-2`).classificacao![1]!]))

  it('Copa de Abertura: campeões das seis ligas e vices de Coreia e China, em grupos separados', () => {
    const t = ano(base, 'abertura')
    const { times, series } = fase(t, 'copa_abertura', 'grupos')
    expect(contar(times)).toEqual({ coreia: 2, china: 2, europa: 1, america_norte: 1, brasil: 1, pacifico: 1 })
    for (const s of series) expect(ligaDe(base, s.a)).not.toBe(ligaDe(base, s.b))
  })

  it('Copa do Meio do Ano: o vice da liga campeã da Abertura vai direto à chave', () => {
    for (const l of LIGAS.filter((x) => x !== 'brasil')) {
      const t = ano(base, `meio-${l}`, dominio('copa_abertura', [l]))
      expect(ligaDe(base, comp(t, 'copa_abertura').classificacao![0]!)).toBe(l)
      const vices = nomesDosVices(t)
      const entrada = fase(t, 'copa_meio', 'entrada').times
      expect([...entrada].sort()).toEqual(LIGAS.filter((x) => x !== 'brasil' && x !== l).map((x) => vices[x]!).sort())
      const chave = fase(t, 'copa_meio', 'chave')
      expect(chave.times).toContain(vices[l])
      // Times da mesma liga não se cruzam logo de cara.
      for (const s of chave.series.filter((x) => x.rodada === 1)) expect(ligaDe(base, s.a)).not.toBe(ligaDe(base, s.b))
    }
  })

  it('se o Brasil vence a Abertura, vale a liga do próximo colocado', () => {
    const t = ano(base, 'brasil', dominio('copa_abertura', ['brasil', 'pacifico']))
    const [primeiro, segundo] = comp(t, 'copa_abertura').classificacao!
    expect([ligaDe(base, primeiro!), ligaDe(base, segundo!)]).toEqual(['brasil', 'pacifico'])
    expect(fase(t, 'copa_meio', 'chave').times).toContain(nomesDosVices(t)['pacifico'])
  })

  it('Mundial: 3 por liga e 2 do Brasil, mais a vaga do campeão e a da liga do vice', () => {
    for (let i = 0; i < 10; i++) {
      const t = ano(base, `mundial${i}`, dominio('copa_meio', i % 2 ? ['europa', 'brasil'] : ['pacifico']))
      const [campeao, vice] = comp(t, 'copa_meio').classificacao!.map((x) => ligaDe(base, x))
      const esperado: Record<string, number> = { coreia: 3, china: 3, europa: 3, america_norte: 3, brasil: 2, pacifico: 3 }
      esperado[campeao!]!++
      esperado[vice!]!++
      const times = [...new Set(comp(t, 'mundial').fases.flatMap((f) => f.times))]
      expect(contar(times)).toEqual(esperado)
      for (const l of LIGAS) expect(times).toContain(comp(t, `${l}-3`).classificacao![0])
    }
  })

  it('o campeão do meio do ano entra pela própria vaga, mesmo mal na 3ª etapa, se foi aos playoffs', () => {
    let campeao = ''
    // Na 3ª etapa, ele vence na fase regular e cai nos playoffs; antes disso, perde tudo na 1ª.
    const vence: Escolha = (e, a, b) => {
      if (e.competicaoId === 'europa-1') return [a, b].includes('npv') ? [a, b].find((x) => x !== 'npv') : undefined
      if (e.competicaoId === 'europa-3' && e.faseId === 'playoffs') return [a, b].includes('npv') ? [a, b].find((x) => x !== 'npv') : undefined
      return [a, b].includes('npv') ? 'npv' : undefined
    }
    const t = ano(base, 'npv', vence)
    campeao = comp(t, 'copa_meio').classificacao![0]!
    expect(campeao).toBe('npv')
    expect(comp(t, 'mundial').classificacao).toContain('npv')
  })

  it('campeão do meio do ano fora dos playoffs: entra o próximo da liga em pontos', () => {
    const vence: Escolha = (e, a, b) => {
      if (![a, b].includes('npv')) return undefined
      return e.competicaoId === 'europa-3' ? [a, b].find((x) => x !== 'npv') : e.competicaoId === 'europa-1' ? [a, b].find((x) => x !== 'npv') : 'npv'
    }
    const t = ano(base, 'fora', vence)
    expect(comp(t, 'copa_meio').classificacao![0]).toBe('npv')
    expect(fase(t, 'europa-3', 'playoffs').times).not.toContain('npv')
    const europeus = [...new Set(comp(t, 'mundial').fases.flatMap((f) => f.times))].filter((x) => ligaDe(base, x) === 'europa')
    const vice = ligaDe(base, comp(t, 'copa_meio').classificacao![1]!)
    expect(europeus).toHaveLength(vice === 'europa' ? 5 : 4)
    // As vagas são do campeão da 3ª etapa e dos melhores em pontos.
    const campeao = comp(t, 'europa-3').classificacao![0]!
    const pontos = pontosDoAno(base, t, 'europa').map((x) => x.timeId).filter((x) => x !== campeao)
    expect(new Set(europeus)).toEqual(new Set([campeao, ...pontos.slice(0, europeus.length - 1)]))
  })

  it('a entrada do Mundial tem o último classificado das quatro ligas mais fracas', () => {
    const t = ano(base, 'entrada', (e, a, b) => dominio('copa_abertura', ['brasil', 'europa'])(e, a, b) ?? dominio('copa_meio', ['brasil', 'europa'])(e, a, b))
    const entrada = fase(t, 'mundial', 'entrada').times
    expect(entrada).toHaveLength(4)
    const ligas = entrada.map((x) => ligaDe(base, x))
    expect(new Set(ligas).size).toBe(4)
    expect(ligas).not.toContain('brasil')
    expect(ligas).not.toContain('europa')
    const suica = fase(t, 'mundial', 'suica').times
    for (const l of ligas) expect(suica).toContain(comp(t, `${l}-3`).classificacao![0])
  })
})

describe('pontos e ranking', () => {
  it('os pontos somam as etapas, e o empate segue a mais recente', () => {
    const t = ano(base, 'pontos')
    const lista = pontosDoAno(base, t, 'brasil')
    expect(lista).toHaveLength(8)
    for (const { timeId, pontos } of lista) {
      const soma = [1, 2, 3].reduce((n, e) => {
        const c = base.competicoes.find((x) => x.id === `brasil-${e}`)!
        return n + (c.pontos[comp(t, c.id).classificacao!.indexOf(timeId)] ?? 0)
      }, 0)
      expect(pontos).toBe(soma)
    }
    for (let i = 1; i < lista.length; i++) {
      const [x, y] = [lista[i - 1]!, lista[i]!]
      expect(x.pontos).toBeGreaterThanOrEqual(y.pontos)
      const lugar = (id: string) => comp(t, 'brasil-3').classificacao!.indexOf(id)
      if (x.pontos === y.pontos) expect(lugar(x.timeId)).toBeLessThan(lugar(y.timeId))
    }
  })

  it('sem resultados, o ranking segue o over dos titulares', () => {
    const { ligas, times } = calcularRanking(base, criarTemporada(base, 1, 'x', []))
    const over = (id: string) => Object.values(escalarTitulares(base, id).jogadores).reduce((n, j) => n + calcularOver(j), 0)
    for (let i = 1; i < times.length; i++) expect(over(times[i - 1]!.id)).toBeGreaterThanOrEqual(over(times[i]!.id))
    expect(ligas).toHaveLength(6)
    expect(times).toHaveLength(58)
    expect(ligas.every((l) => l.pontos === 0)).toBe(true)
  })

  it('o ano atual pesa 3, o passado 2 e o retrasado 1; antes disso não conta', () => {
    const anos: Temporada[] = []
    for (const l of ['coreia', 'china', 'europa']) anos.push(ano(base, l, (e, a, b) => dominio('mundial', [l])(e, a, b) ?? dominio('copa_meio', [l])(e, a, b), anos.slice(-2)))
    const pontos = (t: Temporada, liga: string) => base.competicoes.filter((c) => !c.ligaId)
      .reduce((n, c) => n + (comp(t, c.id).classificacao ?? []).reduce((m, time, i) => m + (ligaDe(base, time) === liga ? c.pontos[i] ?? 0 : 0), 0), 0)
    const { ligas } = calcularRanking(base, anos[2]!)
    for (const { id, pontos: p } of ligas) expect(p).toBe(3 * pontos(anos[2]!, id) + 2 * pontos(anos[1]!, id) + pontos(anos[0]!, id))
    const quarto = criarTemporada(base, 4, 'x', anos)
    for (const { id, pontos: p } of calcularRanking(base, quarto).ligas) expect(p).toBe(2 * pontos(anos[2]!, id) + pontos(anos[1]!, id))
  })
})

describe('data pack', () => {
  it('uma liga nova de 8 times, só nas planilhas, joga o ano sem mudar o código', () => {
    const mais = (arquivo: string, linhas: string[]) => ({ [arquivo]: `${arquivosBase[arquivo]!.trimEnd()}\n${linhas.join('\n')}\n` })
    const times = Array.from({ length: 8 }, (_, i) => `novo${i}`)
    const p: ArquivosPack = {
      ...arquivosBase,
      ...mais('regioes.csv', ['nova,Nova']),
      ...mais('ligas.csv', ['nova,Liga Nova,nova,2']),
      ...mais('times.csv', times.map((t) => `${t},Time ${t},${t.toUpperCase()},nova,#1f7ae0,#ffffff,100000`)),
      ...mais('jogadores.csv', times.flatMap((t) => ['topo', 'cacador', 'meio', 'atirador', 'suporte'].map((x) => `${t}-${x},Nick,${t},${x},20,60,70`))),
      ...mais('competicoes.csv', ['nova-1,Liga Nova,nova,1,10 5']),
      ...mais('fases.csv', ['nova-1,suica,Suíça,suico,,,,,4,1,3,nao,3,4,seg', 'nova-1,mata,Mata-mata,eliminacao,,,suica,,,5,,,10,2,dom']),
      ...mais('vagas.csv', ['nova-1,suica,liga,nova,,,,,']),
    }
    const { mundo, problemas } = lerPack(p)
    expect(problemas).toEqual([])
    const t = ano(mundo!, 'nova')
    expect(comp(t, 'nova-1').classificacao).toHaveLength(8)
    expect(comp(t, 'mundial').classificacao).toHaveLength(19)
  })

  it('se uma vaga se repete e sobra lugar, entra o melhor do ranking das mesmas ligas', () => {
    // O vice da l1 passa a repetir o campeão, e a copa ficaria com 3 times.
    const m = lerPack(trocarCelula(packComTorneio(), 'vagas.csv', 6, 'posicao', '1')).mundo!
    const t = ano(m, 'repete')
    const { times } = fase(t, 'copa', 'mata')
    expect(new Set(times).size).toBe(4)
  })

  it('a ordem do ranking antes dos jogos não muda com os reservas nem com ligas sem jogos', () => {
    const p = packComTorneio()
    const ranking = (x: ArquivosPack) => { const m = lerPack(x).mundo!; return calcularRanking(m, criarTemporada(m, 1, 'x', [])) }
    const comReservas = { ...p, 'jogadores.csv': `${p['jogadores.csv']!.trimEnd()}\nr1,Nick,t16,topo,18,40,90\nr2,Nick,t16,meio,18,40,90\n` }
    expect(ranking(comLigaSemJogos(comReservas))).toEqual(ranking(p))
  })

  it('antes de uma competição abrir, ela existe sem fases', () => {
    const t = criarTemporada(pequeno, 1, 'x', [])
    expect(comp(t, 'final')).toMatchObject({ fases: [], classificacao: null })
    expect(comp(t, 'l1-1').fases.map((f) => f.faseId)).toEqual(['regular'])
    expect(seriesDoDia(t, 5).length).toBeGreaterThan(0)
  })
})
