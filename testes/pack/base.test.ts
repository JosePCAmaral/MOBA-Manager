import { describe, expect, it } from 'vitest'
import { regrasDaLiga } from '../../src/motor/regras'
import { lerPack, type ArquivosPack } from '../../src/pack/lerPack'
import { comBase, packComTorneio, packValido, trocarCelula } from './packTeste'

const base = comBase(packComTorneio())
const ultima = (p: ArquivosPack, arquivo: string) => p[arquivo]!.trimEnd().split('\n').length
const erros = (p: ArquivosPack) => lerPack(p).problemas

describe('região dos jogadores', () => {
  const comRegiao = (regiao: string, time = 't1') => {
    const p = packComTorneio()
    const linhas = p['jogadores.csv']!.trimEnd().split('\n')
    return { ...p, 'jogadores.csv': [`${linhas[0]},regiao`, ...linhas.slice(1).map((l) => `${l},`), `x,Nick x,${time},topo,20,70,80,${regiao}`].join('\n') }
  }
  const x = (p: ArquivosPack) => lerPack(p).mundo!.jogadores.find((j) => j.id === 'x')!

  it('sem a coluna regiao, o jogador é da região da liga do time', () => {
    const { mundo } = lerPack(packComTorneio())
    expect([mundo!.jogadores[0]!.regiaoId, mundo!.jogadores.at(-1)!.regiaoId]).toEqual(['r1', 'r2'])
  })

  it('a planilha pode dizer a região, e o jogador com região pode não ter time', () => {
    expect(x(comRegiao('r2'))).toMatchObject({ timeId: 't1', regiaoId: 'r2' })
    expect(x(comRegiao(''))).toMatchObject({ timeId: 't1', regiaoId: 'r1' })
    expect(x(comRegiao('r2', ''))).toMatchObject({ timeId: '', regiaoId: 'r2' })
    expect(erros(comRegiao('marte'))).toMatchObject([{ coluna: 'regiao', mensagem: 'A região "marte" não está em regioes.csv.' }])
  })

  it('jogador sem time e sem região mostra arquivo, linha e correção', () => {
    expect(erros(comRegiao('', ''))).toEqual([
      { nivel: 'erro', arquivo: 'jogadores.csv', linha: 82, coluna: 'regiao', mensagem: 'Jogador sem time precisa de uma região de regioes.csv.' },
    ])
  })
})

describe('competições da base', () => {
  it('pack sem nicks.csv e sem categoria continua válido', () => {
    const { mundo, problemas } = lerPack(packValido())
    expect(problemas).toEqual([])
    expect(mundo).toMatchObject({ nicks: [], competicoesDaBase: [], regras: { estrangeiros: 2 } })
  })

  it('competição com categoria não entra em mundo.competicoes', () => {
    const { mundo, problemas } = lerPack(base)
    expect(problemas).toEqual([])
    expect(mundo!.competicoes.map((c) => c.id)).toEqual(['l1-1', 'l2-1', 'copa', 'final'])
    expect(mundo!.competicoes[0]).not.toHaveProperty('categoria')
    expect(mundo!.competicoesDaBase).toMatchObject([{ id: 'b1', categoria: 'academy', ligaId: 'l1', etapa: 1, fases: [{ times: 8 }, { times: 4 }] }])
  })

  it('academy e time principal podem jogar na mesma semana', () => {
    // A fase regular da l1 e a da base começam na semana 1, com os mesmos times.
    const { mundo } = lerPack(base)
    expect(mundo!.competicoesDaBase[0]!.fases[0]!.semana).toBe(mundo!.competicoes[0]!.fases[0]!.semana)
    // Duas academies da mesma liga na mesma semana continuam sendo erro.
    const duas = comBase({ ...base, ...Object.fromEntries(['competicoes.csv', 'fases.csv', 'vagas.csv'].map((a) => [a, base[a]!.replaceAll('b1', 'b0')])) })
    expect(erros(duas)).toContainEqual(expect.objectContaining({ arquivo: 'competicoes.csv', coluna: 'etapa' }))
    expect(erros(trocarCelula(duas, 'competicoes.csv', ultima(duas, 'competicoes.csv'), 'etapa', '2')))
      .toContainEqual(expect.objectContaining({ arquivo: 'fases.csv', coluna: 'semana', mensagem: 'Os mesmos times podem estar em "Base Um" na semana 1.' }))
  })

  it('só a base não basta para uma liga tier 1', () => {
    const p = comBase({ ...packValido(), 'competicoes.csv': 'id,nome,liga,etapa,pontos\n', 'fases.csv': 'competicao,id,nome,tipo,semana,semanas,dias\n', 'vagas.csv': 'competicao,fase,origem,liga\n' })
    expect(erros(p)).toContainEqual(expect.objectContaining({ arquivo: 'ligas.csv', mensagem: 'A liga "Liga Um" não tem nenhuma competição.' }))
  })

  it('competição da base que não funciona com um time a menos é erro', () => {
    const fase = ultima(base, 'fases.csv') - 1
    const com = (coluna: string, valor: string) => erros(trocarCelula(base, 'fases.csv', fase, coluna, valor))
    expect(com('avancam', '8')).toContainEqual(expect.objectContaining({
      arquivo: 'fases.csv', linha: fase, coluna: 'avancam', mensagem: 'Um time pode fechar a base, e sobrariam 7. Use no máximo 7.',
    }))
    // Com 4 grupos de 2, um grupo ficaria com um time só.
    expect(com('grupos', '4')).toEqual([expect.objectContaining({ linha: fase, coluna: 'grupos' })])
    // Com 2 grupos, o menor teria 3 times: passam no máximo 3 de cada.
    expect(erros(trocarCelula(trocarCelula(base, 'fases.csv', fase, 'grupos', '2'), 'fases.csv', fase, 'avancam', '8')))
      .toContainEqual(expect.objectContaining({ linha: fase, coluna: 'avancam', mensagem: 'Um time pode fechar a base, e sobrariam 7. Use no máximo 6.' }))
    expect(com('grupos', '2')).toEqual([])
    expect(com('tipo', 'suico')).toEqual([expect.objectContaining({ linha: fase, coluna: 'tipo', mensagem: 'A primeira fase de uma competição da base precisa ser todos_contra_todos.' })])
  })

  it('competição principal não aceita vaga vinda da base', () => {
    const vaga = { ...base, 'vagas.csv': `${base['vagas.csv']!}copa,mata,torneio,,,,b1,1,\n` }
    expect(erros(vaga)).toEqual([expect.objectContaining({
      arquivo: 'vagas.csv', linha: ultima(vaga, 'vagas.csv'), coluna: 'liga_de', mensagem: '"Base Um" é da base e não dá vaga a outras competições.',
    })])
  })

  it('a base exige liga, categoria conhecida e vagas da própria liga', () => {
    const c = ultima(base, 'competicoes.csv')
    expect(erros(trocarCelula(base, 'competicoes.csv', c, 'categoria', 'sub20'))).toContainEqual(
      expect.objectContaining({ coluna: 'categoria', mensagem: 'Categoria "sub20" não existe. Use academy ou trainee.' }))
    expect(erros(trocarCelula(trocarCelula(base, 'competicoes.csv', c, 'liga', ''), 'competicoes.csv', c, 'etapa', ''))).toContainEqual(
      expect.objectContaining({ linha: c, coluna: 'liga', mensagem: 'Competições da base precisam de uma liga.' }))
    expect(erros(trocarCelula(base, 'vagas.csv', ultima(base, 'vagas.csv'), 'liga', 'l2'))).toEqual([
      expect.objectContaining({ linha: ultima(base, 'vagas.csv'), coluna: 'origem', mensagem: 'Na base entram todos os times da liga: use a origem "liga" com "l1".' }),
    ])
  })
})

describe('nicks e estrangeiros', () => {
  it('lê nicks.csv e recusa repetidos', () => {
    expect(lerPack({ ...packValido(), 'nicks.csv': 'nick\nPipoca\nZíper\n' }).mundo!.nicks).toEqual(['Pipoca', 'Zíper'])
    expect(erros({ ...packValido(), 'nicks.csv': 'nick\nPipoca\nPipoca\n' })).toEqual([
      { nivel: 'erro', arquivo: 'nicks.csv', linha: 3, coluna: 'nick', mensagem: 'O nick "Pipoca" está repetido.' },
    ])
    expect(erros({ ...packValido(), 'nicks.csv': 'nick\nNick t1 topo\n' })).toMatchObject([{ linha: 2, mensagem: 'O nick "Nick t1 topo" já é de um jogador.' }])
  })

  it('o limite de estrangeiros vale no geral ou por liga', () => {
    const p = packValido()
    const regras = p['regras.csv']!.trimEnd().split('\n')
    const com = (linhas: string[]) => lerPack({ ...p, 'regras.csv': [`${regras[0]},liga`, ...regras.slice(1).map((l) => `${l},`), ...linhas].join('\n') })
    const { mundo } = com(['estrangeiros,3,', 'estrangeiros,0,l1'])
    expect([mundo!.regras.estrangeiros, regrasDaLiga(mundo!, 'l1').estrangeiros]).toEqual([3, 0])
    expect(com(['estrangeiros,muitos,']).problemas).toMatchObject([{ coluna: 'valor' }])
  })
})
