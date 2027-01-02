import { describe, expect, it } from 'vitest'
import { lerPack, type ArquivosPack } from '../../src/pack/lerPack'
import { regrasDaLiga } from '../../src/motor/regras'
import { packValido, trocarCelula } from './packTeste'

const semLinha = (p: ArquivosPack, arquivo: string, linha: number): ArquivosPack => ({
  ...p,
  [arquivo]: p[arquivo]!.split('\n').filter((_, i) => i !== linha - 1).join('\n'),
})

function esperaErro(p: ArquivosPack, parcial: object) {
  const { mundo, problemas } = lerPack(p)
  expect(problemas).toContainEqual(expect.objectContaining({ nivel: 'erro', ...parcial }))
  expect(mundo).toBeUndefined()
}

describe('lerPack', () => {
  it('lê um pack válido sem problemas', () => {
    const { mundo, problemas } = lerPack(packValido())
    expect(problemas).toEqual([])
    expect(mundo!.times).toHaveLength(2)
    expect(mundo!.jogadores).toHaveLength(10)
    expect(mundo!.campeoes).toHaveLength(80)
    expect(mundo!.campeoes[0]!.traco).toBe('bolaDeNeve')
    expect(mundo!.regras.fearless).toBe(true)
    expect(mundo!.regras.melhorDe).toBe(3)
    expect(mundo!.regras.draft).toHaveLength(20)
    expect(mundo!.regras.draft[6]).toEqual({ tipo: 'pick', vez: 1 })
  })

  it('lê CSV do Excel: BOM, ponto e vírgula e CRLF', () => {
    const excel = Object.fromEntries(
      Object.entries(packValido()).map(([nome, texto]) =>
        nome.endsWith('.csv') ? [nome, '\uFEFF' + texto.replaceAll(',', ';').replaceAll('\n', '\r\n')] : [nome, texto],
      ),
    )
    const { mundo, problemas } = lerPack(excel)
    expect(problemas).toEqual([])
    expect(mundo).toEqual(lerPack(packValido()).mundo)
  })

  it('recusa células além da última coluna, como 0,02 sem aspas', () => {
    const p = packValido()
    esperaErro({ ...p, 'sinergias.csv': 'campeao_a,campeao_b,bonus\nc1,c2,0,02\n' }, { arquivo: 'sinergias.csv', linha: 2 })
    // Separadores sobrando no fim da linha não fazem mal.
    expect(lerPack({ ...p, 'sinergias.csv': 'campeao_a,campeao_b,bonus\nc1,c2,0.02,,\n' }).problemas).toEqual([])
  })

  it('recusa planilha que não está em UTF-8', () => {
    const p = packValido()
    const antigo = new TextDecoder('utf-8').decode(Uint8Array.from('id,nome\nr1,Região Um\n', (c) => c.charCodeAt(0)))
    esperaErro({ ...p, 'regioes.csv': antigo }, { arquivo: 'regioes.csv', mensagem: expect.stringContaining('UTF-8') })
  })

  it('aceita 0,02 e 0.02', () => {
    const comVirgula = { ...packValido(), 'sinergias.csv': 'campeao_a;campeao_b;bonus\nc1;c2;0,02\n' }
    expect(lerPack(comVirgula).mundo!.sinergias[0]!.bonus).toBe(0.02)
    expect(lerPack(packValido()).mundo!.sinergias[0]!.bonus).toBe(0.02)
  })

  it('ignora linhas em branco sem errar a numeração', () => {
    const p = packValido()
    p['jogadores.csv'] = p['jogadores.csv']!.replace('\nt1-meio', '\n,,,,,,\n\nt1-meio')
    expect(lerPack(p).problemas).toEqual([])
    esperaErro(trocarCelula(p, 'jogadores.csv', 6, 'posicao', 'mid'), { linha: 6, coluna: 'posicao' })
  })

  it('reúne todos os erros com arquivo, linha e coluna', () => {
    let p = trocarCelula(packValido(), 'jogadores.csv', 3, 'posicao', 'jungle')
    p = trocarCelula(p, 'jogadores.csv', 5, 'id', 't1-topo')
    esperaErro(p, { arquivo: 'jogadores.csv', linha: 3, coluna: 'posicao' })
    esperaErro(p, { arquivo: 'jogadores.csv', linha: 5, coluna: 'id' })
    const msg = lerPack(p).problemas.find((x) => x.linha === 3)!.mensagem
    expect(msg).toBe('Posição "jungle" não existe. Use topo, cacador, meio, atirador ou suporte.')
  })

  it.each([
    ['jogadores.csv', 2, 'time', 't9'],
    ['times.csv', 2, 'liga', 'l9'],
    ['ligas.csv', 2, 'regiao', 'r9'],
    ['maestrias.csv', 2, 'campeao', 'c999'],
    ['maestrias.csv', 2, 'jogador', 'ninguem'],
    ['sinergias.csv', 2, 'campeao_b', 'c999'],
  ])('erro: referência inexistente em %s linha %i, %s', (arquivo, linha, coluna, valor) => {
    esperaErro(trocarCelula(packValido(), arquivo, linha, coluna, valor), { arquivo, linha, coluna })
  })

  it.each([
    ['jogadores.csv', 'over', '120'],
    ['jogadores.csv', 'over', 'oitenta'],
    ['jogadores.csv', 'idade', '7'],
    ['maestrias.csv', 'valor', '101'],
    ['campeoes.csv', 'inicio', '11'],
    ['campeoes.csv', 'iniciacao', '-1'],
    ['times.csv', 'cor1', 'azul'],
    ['times.csv', 'nome', ''],
  ])('erro: valor inválido em %s, %s = "%s"', (arquivo, coluna, valor) => {
    esperaErro(trocarCelula(packValido(), arquivo, 2, coluna, valor), { arquivo, linha: 2, coluna })
  })

  it('erro: planilha ausente', () => {
    const { 'times.csv': _, ...resto } = packValido()
    esperaErro(resto, { arquivo: 'times.csv' })
  })

  it('erro: coluna obrigatória ausente', () => {
    const p = packValido()
    esperaErro({ ...p, 'jogadores.csv': p['jogadores.csv']!.replace('idade', 'anos') }, { arquivo: 'jogadores.csv', coluna: 'idade' })
  })

  it('erro: pack.json inválido ou de formato mais novo', () => {
    esperaErro({ ...packValido(), 'pack.json': '{' }, { arquivo: 'pack.json' })
    esperaErro({ ...packValido(), 'pack.json': '{"id":"x","nome":"x","versaoFormato":2}' }, { arquivo: 'pack.json' })
  })

  it('erro: time sem uma das 5 posições', () => {
    esperaErro(semLinha(packValido(), 'jogadores.csv', 2), { arquivo: 'times.csv', linha: 2 })
  })

  it('erro: 59 campeões com Fearless; aceita 60', () => {
    esperaErro(packValido(59), { arquivo: 'campeoes.csv' })
    expect(lerPack(packValido(60)).problemas).toEqual([])
  })

  it('erro: menos de 12 campeões em uma posição', () => {
    let p = packValido(60)
    p = trocarCelula(p, 'campeoes.csv', 2, 'posicao', 'suporte')
    esperaErro(p, { arquivo: 'campeoes.csv', mensagem: expect.stringContaining('topo') })
  })

  it('erro: sequência de draft sem 5 escolhas por time', () => {
    esperaErro(trocarCelula(packValido(), 'regras.csv', 3, 'valor', 'B1 P1 P2'), { arquivo: 'regras.csv', linha: 3 })
  })

  const comLigas = (linhas: string) => {
    const p = packValido()
    const [, ...gerais] = p['regras.csv']!.trimEnd().split('\n')
    return { ...p, 'regras.csv': `liga,chave,valor\n${gerais.map((l) => `,${l}`).join('\n')}\n${linhas}\n` }
  }

  it('uma liga pode ter as próprias regras; o que ela não diz segue a regra geral', () => {
    const { mundo, problemas } = lerPack(comLigas('l1,melhor_de,5\nl1,fearless,nao'))
    expect(problemas).toEqual([])
    expect(mundo!.regrasDasLigas).toEqual({ l1: { melhorDe: 5, fearless: false } })
    expect(regrasDaLiga(mundo!, 'l1')).toEqual({ melhorDe: 5, fearless: false, draft: mundo!.regras.draft, estrangeiros: 2 })
    expect(regrasDaLiga(mundo!, 'outra')).toEqual(mundo!.regras)
  })

  it.each([
    ['liga que não existe', 'l9,melhor_de,5', 'liga'],
    ['formato que não existe', 'l1,melhor_de,4', 'valor'],
    ['regra repetida na mesma liga', 'l1,melhor_de,3\nl1,melhor_de,5', 'chave'],
    ['regra geral repetida', ',melhor_de,5', 'chave'],
  ])('erro nas regras: %s', (_, linhas, coluna) => {
    esperaErro(comLigas(linhas), { arquivo: 'regras.csv', coluna })
  })

  it('patch_semanas é opcional, vale 4 sem ela, e 0 desliga', () => {
    const semanas = (linha: string) => lerPack(comLigas(linha)).mundo!.patchSemanas
    expect(lerPack(packValido()).mundo!.patchSemanas).toBe(4)
    expect(semanas(',patch_semanas,6')).toBe(6)
    expect(semanas(',patch_semanas,0')).toBe(0)
  })

  it.each([
    ['uma só liga', 'l1,patch_semanas,3', 'liga'],
    ['quebrado', ',patch_semanas,1.5', 'valor'],
    ['negativo', ',patch_semanas,-1', 'valor'],
  ])('erro em patch_semanas: %s', (_, linha, coluna) => {
    esperaErro(comLigas(linha), { arquivo: 'regras.csv', coluna })
  })

  it('a regra geral precisa estar completa mesmo que uma liga tenha a sua', () => {
    const p = comLigas('l1,melhor_de,5')
    esperaErro({ ...p, 'regras.csv': p['regras.csv'].replace(',melhor_de,3\n', '') }, { arquivo: 'regras.csv', mensagem: expect.stringContaining('melhor_de') })
  })

  it('aviso: coluna desconhecida não impede a leitura', () => {
    const p = packValido()
    const { mundo, problemas } = lerPack({ ...p, 'regioes.csv': 'id,nome,clima\nr1,Região Um,frio\n' })
    expect(mundo).toBeDefined()
    expect(problemas).toEqual([expect.objectContaining({ nivel: 'aviso', arquivo: 'regioes.csv', coluna: 'clima' })])
  })
})

describe('patrocinadores e fãs', () => {
  const ler = (texto: string) => lerPack({ ...packValido(), 'patrocinadores.csv': texto })

  it('a planilha é opcional, e a região também', () => {
    expect(lerPack(packValido()).mundo!.patrocinadores).toEqual([])
    expect(ler('id,nome,regiao\na,Marca Boa,r1\nb,Outra,\n').mundo!.patrocinadores).toEqual([{ id: 'a', nome: 'Marca Boa', regiaoId: 'r1' }, { id: 'b', nome: 'Outra' }])
  })

  it('região inexistente e id repetido são erros com a linha', () => {
    expect(ler('id,nome,regiao\na,Boa,lua\n').problemas).toEqual([expect.objectContaining({ nivel: 'erro', arquivo: 'patrocinadores.csv', linha: 2, coluna: 'regiao' })])
    expect(ler('id,nome\na,Boa\na,Ruim\n').problemas).toEqual([expect.objectContaining({ nivel: 'erro', linha: 3, coluna: 'id' })])
  })

  it('times.csv pode dizer quantos fãs o time tem', () => {
    const texto = packValido()['times.csv']!.trim().split('\n').map((l, i) => `${l},${['fas', '5000', ''][i]}`).join('\n')
    expect(lerPack({ ...packValido(), 'times.csv': texto }).mundo!.times.map((t) => t.fas)).toEqual([5000, undefined])
  })
})
