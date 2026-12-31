import { expect, it } from 'vitest'
import { criarCarreira, avancarDia, type Carreira } from '../../src/mundo/carreira'
import { chaveDaFase, colocacao, estadoDaFase, minhaFase, tabelaDaFase } from '../../src/mundo/consultas'
import { lerPack } from '../../src/pack/lerPack'
import { packComTorneio } from '../pack/packTeste'
import { placar } from './apoio'

const mundo = lerPack(packComTorneio()).mundo!
/** O time de número maior vence sempre, com exceção das minhas, que ficam por jogar. */
const jogar = (c: { melhorDe: number; escalacoes: { a: { timeId: string }; b: { timeId: string } } }) => {
  const n = (c.melhorDe + 1) / 2
  const forca = (id: string) => Number(id.slice(1))
  return forca(c.escalacoes.a.timeId) > forca(c.escalacoes.b.timeId) ? placar(n, 0) : placar(0, n)
}
/** Assiste ao ano como um time que não existe nas séries: troca o time só para não parar. */
function ate(c: Carreira, parar: (c: Carreira) => boolean, como: Parameters<typeof avancarDia>[1] = jogar): Carreira {
  while (!parar(c)) c = { ...avancarDia({ ...c, timeId: 'ninguem', mundo: { ...c.mundo, times: [...c.mundo.times, { ...c.mundo.times[0]!, id: 'ninguem' }] } }, como).carreira, timeId: c.timeId, mundo: c.mundo }
  return c
}
const nova = (timeId: string) => criarCarreira(mundo, { id: 'x', manager: 'Zé', timeId, semente: 's' })

it('a tabela de uma fase por pontos soma tudo, e a de uma chave não existe', () => {
  const fim = ate(nova('t8'), (c) => c.dia >= 7 * 7)
  const [grupo] = tabelaDaFase(mundo, fim.temporada, { competicaoId: 'l1-1', faseId: 'regular' })!
  expect(grupo!.map((l) => l.timeId)).toEqual(['t8', 't7', 't6', 't5', 't4', 't3', 't2', 't1'])
  expect(grupo![0]).toMatchObject({ vitorias: 7, derrotas: 0 })
  expect(tabelaDaFase(mundo, fim.temporada, { competicaoId: 'l1-1', faseId: 'playoffs' })).toBeNull()
})

it('a minha fase é a que estou jogando; fora de todas, a última que joguei', () => {
  expect(minhaFase(nova('t8'))).toEqual({ competicaoId: 'l1-1', faseId: 'regular' })
  const nosPlayoffs = (id: string) => minhaFase(ate(nova(id), (c) => c.dia >= 29))
  expect(nosPlayoffs('t8')).toEqual({ competicaoId: 'l1-1', faseId: 'playoffs' })
  expect(nosPlayoffs('t1')).toEqual({ competicaoId: 'l1-1', faseId: 'regular' })
})

it('a colocação sai só da competição encerrada, e nula para quem não jogou', () => {
  const c = ate(nova('t8'), (x) => x.dia >= 84)
  expect(colocacao(c.temporada, 'l1-1', 't8')).toBe(1)
  expect(colocacao(c.temporada, 'l1-1', 't1')).toBe(8)
  expect(colocacao(c.temporada, 'l1-1', 't16')).toBeNull()
  expect(colocacao(nova('t8').temporada, 'l1-1', 't8')).toBeNull()
})

it('a tabela do suíço segue a ordem oficial da fase, com o desempate dela', () => {
  for (const semente of ['a', 'b', 'c', 'd']) {
    // Resultado conforme a semente da série, para ter empates.
    const sorteio = (c: { melhorDe: number; semente: string }) => ((c.semente.length + [...c.semente].reduce((n, x) => n + x.charCodeAt(0), 0)) % 2 ? placar((c.melhorDe + 1) / 2, 0) : placar(0, (c.melhorDe + 1) / 2))
    const c = ate({ ...criarCarreira(mundo, { id: 'x', manager: 'Zé', timeId: 't8', semente }) }, (x) => x.dia >= 84, sorteio)
    const e = { competicaoId: 'final', faseId: 'suica' }
    expect(tabelaDaFase(mundo, c.temporada, e)![0]!.map((l) => l.timeId)).toEqual(estadoDaFase(c.temporada, e)!.classificacao)
  }
})

it('a chave existe antes da fase, sem times, e depois com as séries', () => {
  const e = { competicaoId: 'l1-1', faseId: 'playoffs' }
  const antes = chaveDaFase(mundo, nova('t8').temporada, e)
  expect(antes).toHaveLength(8)
  expect(antes.every((x) => x.a === null && x.b === null && !x.serie)).toBe(true)
  const depois = chaveDaFase(mundo, ate(nova('t8'), (c) => c.dia >= 49).temporada, e)
  expect(depois.every((x) => x.serie?.resultado && x.serie.a === x.a)).toBe(true)
  expect(chaveDaFase(mundo, nova('t8').temporada, { ...e, faseId: 'regular' })).toEqual([])
})
