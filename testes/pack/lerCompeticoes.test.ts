import { describe, expect, it } from 'vitest'
import { regrasDaFase } from '../../src/motor/regras'
import { ligaTemJogos } from '../../src/mundo/consultas'
import { lerPack, type ArquivosPack } from '../../src/pack/lerPack'
import { comLigaSemJogos, packComTorneio, packValido, trocarCelula } from './packTeste'

const base = packComTorneio()
const trocar = (...t: [string, number, string, string][]) => t.reduce((p, [arquivo, linha, coluna, valor]) => trocarCelula(p, arquivo, linha, coluna, valor), base)
const com = (arquivo: string, linha: string): ArquivosPack => ({ ...base, [arquivo]: `${base[arquivo]}${linha}\n` })
const sem = (arquivo: string, linha: number): ArquivosPack => ({ ...base, [arquivo]: base[arquivo]!.split('\n').filter((_, i) => i !== linha - 1).join('\n') })

describe('planilhas de competições', () => {
  it('lê competição, fases, vagas e calendário', () => {
    const { mundo, problemas } = lerPack(base)
    expect(problemas).toEqual([])
    expect(mundo!.competicoes.map((c) => c.id)).toEqual(['l1-1', 'l2-1', 'copa', 'final'])
    expect(mundo!.competicoes[0]).toMatchObject({ nome: 'Liga Um, etapa 1', ligaId: 'l1', etapa: 1, pontos: [10, 8, 6, 5, 4, 4] })
    expect(mundo!.competicoes[2]!.ligaId).toBeUndefined()
    const [regular, playoffs] = mundo!.competicoes[0]!.fases
    expect(regular).toEqual({
      id: 'regular', nome: 'Fase regular', tipo: 'todosContraTodos', grupos: 1, times: 8, avancam: 6,
      semana: 1, semanas: 4, dias: [5, 6], vagas: [{ origem: 'liga', ligaId: 'l1', exceto: [] }],
    })
    expect(playoffs).toMatchObject({ tipo: 'eliminacaoDupla', times: 6, recebe: 'regular', avancam: 1, melhorDe: 5 })
    const [entrada, suica, mata] = mundo!.competicoes[3]!.fases
    expect(entrada).toMatchObject({ times: 2, pioresLigas: 2, avancam: 1 })
    expect(suica).toMatchObject({ times: 8, recebe: 'entrada', avancam: 4, melhorDe: 1, melhorDeDecisivo: 3, dias: [3, 5, 6] })
    expect(suica!.vagas).toHaveLength(9)
    expect(suica!.vagas[2]).toEqual({ origem: 'torneio', ligaDe: { competicaoId: 'copa', posicao: 1 }, exceto: [] })
    expect(suica!.vagas[8]).toEqual({ origem: 'pontos', ligaDe: { competicaoId: 'copa', posicao: 2 }, exceto: ['l2'] })
    expect(mata!.times).toBe(4)
    expect(mundo!.calendario).toEqual([
      { inicio: 1, fim: 12, nome: 'Temporada', janela: false }, { inicio: 13, fim: 14, nome: 'Férias', janela: true },
    ])
  })

  it('liga tier 2 sem competição é aceita; tier 1 sem competição é erro', () => {
    const { mundo, problemas } = lerPack(comLigaSemJogos(base))
    expect(problemas).toEqual([])
    expect(mundo!.ligas.map((l) => ligaTemJogos(mundo!, l.id))).toEqual([true, true, false])
    expect(lerPack(comLigaSemJogos(base, 1)).problemas).toEqual([
      { nivel: 'erro', arquivo: 'ligas.csv', linha: 4, coluna: 'id', mensagem: 'A liga "Acesso" não tem nenhuma competição.' },
    ])
  })

  it('a sede é opcional e pode ter uma região para cada ano', () => {
    const comSede = (copa: string, liga = '') => {
      const linhas = base['competicoes.csv']!.trimEnd().split('\n')
      return lerPack({ ...base, 'competicoes.csv': linhas.map((l, i) => `${l},${i === 0 ? 'sede' : i === 1 ? liga : i === 3 ? copa : ''}`).join('\n') })
    }
    expect(comSede('r2 r1').mundo!.competicoes.map((c) => c.sedes)).toEqual([undefined, undefined, ['r2', 'r1'], undefined])
    expect(comSede('r2 marte').problemas).toEqual([
      { nivel: 'erro', arquivo: 'competicoes.csv', linha: 4, coluna: 'sede', mensagem: 'A região "marte" não está em regioes.csv.' },
    ])
    expect(comSede('', 'r1').problemas).toMatchObject([{ linha: 2, coluna: 'sede', mensagem: 'Só torneios têm sede. Deixe vazia nas etapas de liga.' }])
  })

  it('o pack mais simples tem uma liga com uma fase', () => {
    expect(lerPack(packValido()).problemas).toEqual([])
  })

  it.each([
    ['fase que recebe de uma que não existe', trocar(['fases.csv', 3, 'recebe', 'grupos']),
      'fases.csv', 3, 'recebe', 'A fase "grupos" não existe em "l1-1". Ela precisa estar em uma linha acima desta.'],
    ['fase que começa antes de a anterior acabar', trocar(['fases.csv', 3, 'semana', '4']),
      'fases.csv', 3, 'semana', 'A fase "regular" só termina na semana 4. Comece na semana 5 ou depois.'],
    ['número de times que o formato não aceita', trocar(['fases.csv', 2, 'avancam', '5']),
      'fases.csv', 3, 'tipo', 'A eliminação dupla aceita 4, 6 ou 8 times por grupo, e há 5.'],
    ['passam mais times do que há', trocar(['fases.csv', 2, 'avancam', '9']),
      'fases.csv', 2, 'avancam', 'Passam 9 times, mas a fase tem 8.'],
    ['suíço que não classifica metade', trocar(['fases.csv', 8, 'avancam', '2']),
      'fases.csv', 8, 'avancam', 'Na fase suíça passa metade dos times: use 4.'],
    ['eliminação simples com duas vagas por grupo', trocar(['fases.csv', 6, 'avancam', '2']),
      'fases.csv', 6, 'avancam', 'Na eliminação simples passa 1 time por grupo: use 1.'],
    ['mais ligas cedendo times do que ligas com vaga', trocar(['fases.csv', 7, 'piores_ligas', '4'], ['fases.csv', 7, 'tipo', 'eliminacao_dupla']),
      'fases.csv', 7, 'piores_ligas', 'Cada liga cede um time, e só 2 têm vaga certa em "Mundial" pela coluna "liga". Use no máximo 2.'],
    ['rodadas que não cabem', trocar(['fases.csv', 3, 'semanas', '2']),
      'fases.csv', 3, 'semanas', '5 rodadas não cabem em 4 dias de jogo.'],
    ['mais de duas séries por semana na fase regular', trocar(['fases.csv', 2, 'semanas', '3'], ['fases.csv', 2, 'dias', 'qui sex sab dom']),
      'fases.csv', 2, 'semanas', 'Cada time jogaria 3 séries por semana, e o limite é 2. Use pelo menos 4 semanas.'],
    ['dia que não existe', trocar(['fases.csv', 2, 'dias', 'sab domingo']),
      'fases.csv', 2, 'dias', '"domingo" não é um dia. Use seg, ter, qua, qui, sex, sab ou dom.'],
    ['fase depois do fim do ano', trocar(['fases.csv', 9, 'semana', '15']),
      'fases.csv', 9, 'semana', 'A fase vai até a semana 15, mas o ano termina na 14.'],
    ['dois torneios nas mesmas semanas', trocar(['fases.csv', 6, 'semana', '9']),
      'fases.csv', 7, 'semana', 'Os mesmos times podem estar em "Copa" na semana 9.'],
    ['liga sem competição', { ...sem('competicoes.csv', 3), 'fases.csv': base['fases.csv']!.replace(/^l2-1.*\n/gm, ''), 'vagas.csv': base['vagas.csv']!.replace(/^l2-1.*\n/gm, '') },
      'ligas.csv', 3, 'id', 'A liga "Liga Dois" não tem nenhuma competição.'],
    ['competição sem fases', com('competicoes.csv', 'extra,Extra,,,1'),
      'competicoes.csv', 6, 'id', 'A competição "extra" não tem fases.'],
    ['mesma etapa duas vezes', trocar(['competicoes.csv', 3, 'liga', 'l1']),
      'competicoes.csv', 3, 'etapa', 'A liga "l1" já tem a etapa 1.'],
    ['etapa que ainda não acabou', trocar(['fases.csv', 6, 'semana', '6']),
      'vagas.csv', 4, 'etapa', '"Liga Um, etapa 1" termina na semana 7, e "Copa" começa na 6.'],
    ['etapa que não existe', trocar(['vagas.csv', 4, 'etapa', '2']),
      'vagas.csv', 4, 'etapa', 'A liga "l1" não tem a etapa 2.'],
    ['posição maior que o número de times', trocar(['vagas.csv', 4, 'posicao', '9']),
      'vagas.csv', 4, 'posicao', '"Liga Um, etapa 1" só tem 8 times.'],
    ['posição maior que o torneio', trocar(['vagas.csv', 10, 'liga_posicao', '5']),
      'vagas.csv', 10, 'liga_posicao', '"Copa" só tem 4 times.'],
    ['vaga sem liga', trocar(['vagas.csv', 11, 'liga', '']),
      'vagas.csv', 11, 'liga', 'Preencha a coluna "liga" ou a "liga_de".'],
    ['vaga com liga e liga_de', trocar(['vagas.csv', 11, 'liga_de', 'copa'], ['vagas.csv', 11, 'liga_posicao', '1']),
      'vagas.csv', 11, 'liga', 'Use a coluna "liga" ou a "liga_de", não as duas.'],
    ['liga de um torneio sem a etapa pedida', trocar(['vagas.csv', 16, 'origem', 'classificacao'], ['vagas.csv', 16, 'etapa', '3'], ['vagas.csv', 16, 'posicao', '1']),
      'vagas.csv', 16, 'etapa', 'A liga "l1" não tem a etapa 3.'],
    ['fase que não existe', trocar(['vagas.csv', 4, 'fase', 'grupos']),
      'vagas.csv', 4, 'fase', 'A fase "grupos" não está em fases.csv para "copa".'],
    ['mais vagas do que times na liga', { ...trocar(['fases.csv', 8, 'times', '8']), 'vagas.csv': base['vagas.csv'] + 'final,suica,pontos,l1,,,,,\n'.repeat(4) },
      'vagas.csv', undefined, undefined, 'A liga "Liga Um" pode ter até 10 vagas em "Mundial", mas só tem 8 times.'],
    ['períodos que se cruzam', trocar(['calendario.csv', 3, 'inicio', '12']),
      'calendario.csv', 3, 'inicio', 'Este período começa antes de o anterior terminar.'],
  ] as [string, ArquivosPack, string, number | undefined, string | undefined, string][])('%s: aponta arquivo, linha e correção', (_, pack, arquivo, linha, coluna, mensagem) => {
    const { mundo, problemas } = lerPack(pack)
    expect(problemas).toContainEqual({ nivel: 'erro', arquivo, mensagem, ...(linha && { linha }), ...(coluna && { coluna }) })
    expect(mundo).toBeUndefined()
  })

  it.each(['competicoes.csv', 'fases.csv', 'vagas.csv', 'calendario.csv'])('sem %s, só avisa da planilha que falta', (arquivo) => {
    const p = { ...base }
    delete p[arquivo]
    expect(lerPack(p).problemas).toEqual([{ nivel: 'erro', arquivo, mensagem: 'A planilha não está no pack.' }])
  })
})

describe('regras de cada fase', () => {
  const regras = (p: ArquivosPack, comp: string, fase: string, decisiva = false) => {
    const mundo = lerPack(p).mundo!
    const c = mundo.competicoes.find((x) => x.id === comp)!
    const { melhorDe, fearless } = regrasDaFase(mundo, c, c.fases.find((f) => f.id === fase)!, decisiva)
    return { melhorDe, fearless }
  }
  it('sem valor na fase, vale a regra da liga', () => {
    const p = { ...base, 'regras.csv': 'liga,' + base['regras.csv']!.trimEnd().split('\n').join('\n,') + '\nl1,melhor_de,5\nl2,melhor_de,5\n' }
    expect(regras(base, 'l1-1', 'regular')).toEqual({ melhorDe: 3, fearless: true })
    expect(regras(p, 'l1-1', 'regular')).toEqual({ melhorDe: 5, fearless: true })
    // A fase da l2 tem as suas.
    expect(regras(p, 'l2-1', 'regular')).toEqual({ melhorDe: 1, fearless: false })
  })
  it('no suíço, a série decisiva tem o próprio tamanho', () => {
    expect(regras(base, 'final', 'suica').melhorDe).toBe(1)
    expect(regras(base, 'final', 'suica', true).melhorDe).toBe(3)
    expect(regras(base, 'final', 'mata', true).melhorDe).toBe(5)
  })
})

it('os prêmios são opcionais, e um valor que não é número é erro com a linha', () => {
  const com = (premios: string) => lerPack({ ...packValido(), 'competicoes.csv': `id,nome,liga,etapa,pontos,premios\nl1-1,Etapa Um,l1,1,3 1,${premios}\n` })
  expect(com('').mundo!.competicoes[0]).not.toHaveProperty('premios')
  expect(com('5000 200').mundo!.competicoes[0]!.premios).toEqual([5000, 200])
  for (const x of ['-5 1', 'muito']) expect(com(x).problemas).toEqual([expect.objectContaining({ nivel: 'erro', arquivo: 'competicoes.csv', linha: 2, coluna: 'premios' })])
})
