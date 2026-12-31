import type { ArquivosPack } from '../../src/pack/lerPack'
import { ATRIBUTOS, FUNCOES, POSICOES } from '../../src/tipos'
import { criarCampeoesTeste, DRAFT_PADRAO } from '../fabricas'

const snake = (s: string) => s.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)
const csv = (linhas: (string | number)[][]) => linhas.map((l) => l.join(',')).join('\n') + '\n'

/** Pack mínimo e válido: 2 times, 10 jogadores e 80 campeões. */
export function packValido(quantosCampeoes = 80): ArquivosPack {
  const times = ['t1', 't2']
  return {
    'pack.json': JSON.stringify({ id: 'teste', nome: 'Teste', autor: 'Eu', versao: '1', versaoFormato: 1 }),
    'regioes.csv': 'id,nome\nr1,Região Um\n',
    'ligas.csv': 'id,nome,regiao,tier\nl1,Liga Um,r1,1\n',
    'times.csv': csv([
      ['id', 'nome', 'sigla', 'liga', 'cor1', 'cor2', 'orcamento'],
      ['t1', 'Time Um', 'UM', 'l1', '#1f7ae0', '#ffffff', 1000000],
      ['t2', 'Time Dois', 'DOI', 'l1', '#d93a45', '#000000', 900000],
    ]),
    // linhas 2 a 6: t1; linhas 7 a 11: t2
    'jogadores.csv': csv([
      ['id', 'nick', 'time', 'posicao', 'idade', 'over', 'potencial'],
      ...times.flatMap((t) => POSICOES.map((p) => [`${t}-${p}`, `Nick ${t} ${p}`, t, p, 21, 80, 88])),
    ]),
    'maestrias.csv': 'jogador,campeao,valor\nt1-topo,c1,97\n',
    'campeoes.csv': csv([
      ['id', 'nome', 'posicao', 'posicao2', 'classe', 'dano', 'inicio', 'meio', 'fim', ...FUNCOES.map(snake), 'dificuldade', 'traco'],
      ...criarCampeoesTeste().slice(0, quantosCampeoes).map((c) => [
        c.id, c.nome, c.posicao, c.posicao2 ?? '', c.classe, c.dano, c.forca.inicio, c.forca.meio, c.forca.fim,
        ...FUNCOES.map((f) => c.funcoes[f]), c.dificuldade, snake(c.traco),
      ]),
    ]),
    'sinergias.csv': 'campeao_a,campeao_b,bonus\nc1,c2,0.02\n',
    'regras.csv': `chave,valor\nfearless,sim\ndraft,${DRAFT_PADRAO}\nmelhor_de,3\n`,
  }
}

/** Troca o valor de uma célula. A linha segue a numeração da planilha (cabeçalho = 1). */
export function trocarCelula(p: ArquivosPack, arquivo: string, linha: number, coluna: string, valor: string): ArquivosPack {
  const linhas = p[arquivo]!.split('\n')
  const i = linhas[0]!.split(',').indexOf(coluna)
  const celulas = linhas[linha - 1]!.split(',')
  celulas[i] = valor
  linhas[linha - 1] = celulas.join(',')
  return { ...p, [arquivo]: linhas.join('\n') }
}

export const colunasAtributos = ATRIBUTOS.map(snake)
