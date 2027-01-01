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
    'competicoes.csv': 'id,nome,liga,etapa,pontos\nl1-1,Etapa Um,l1,1,3 1\n',
    'fases.csv': 'competicao,id,nome,tipo,semana,semanas,dias\nl1-1,regular,Fase regular,todos_contra_todos,1,2,sab dom\n',
    'vagas.csv': 'competicao,fase,origem,liga\nl1-1,regular,liga,l1\n',
    'calendario.csv': 'inicio,fim,nome,janela\n1,4,Temporada,nao\n',
  }
}

/**
 * Duas ligas de 8 times. Cada uma tem fase regular e playoffs de 6, e as duas alimentam um torneio de 4,
 * com entrada, vaga por pontos e vaga pela liga de um time.
 */
export function packComTorneio(): ArquivosPack {
  const times = Array.from({ length: 16 }, (_, i) => ({ id: `t${i + 1}`, liga: i < 8 ? 'l1' : 'l2' }))
  return {
    ...packValido(),
    'regioes.csv': 'id,nome\nr1,Região Um\nr2,Região Dois\n',
    'ligas.csv': 'id,nome,regiao,tier\nl1,Liga Um,r1,1\nl2,Liga Dois,r2,1\n',
    'times.csv': csv([
      ['id', 'nome', 'sigla', 'liga', 'cor1', 'cor2', 'orcamento'],
      ...times.map((t) => [t.id, `Time ${t.id}`, t.id.toUpperCase(), t.liga, '#1f7ae0', '#ffffff', 1000000]),
    ]),
    'jogadores.csv': csv([
      ['id', 'nick', 'time', 'posicao', 'idade', 'over', 'potencial'],
      ...times.flatMap((t, i) => POSICOES.map((p) => [`${t.id}-${p}`, `Nick ${t.id} ${p}`, t.id, p, 21, 70 + i, 95])),
    ]),
    'competicoes.csv': csv([
      ['id', 'nome', 'liga', 'etapa', 'pontos'],
      ['l1-1', 'Liga Um, etapa 1', 'l1', 1, '10 8 6 5 4 4'].map((x) => (String(x).includes(',') ? `"${x}"` : x)),
      ['l2-1', 'Liga Dois etapa 1', 'l2', 1, '10 8 6 5 4 4'],
      ['copa', 'Copa', '', '', '5 3 1 1'],
      ['final', 'Mundial', '', '', '9 5 3 3'],
    ]),
    // linhas 2 a 9
    'fases.csv': csv([
      ['competicao', 'id', 'nome', 'tipo', 'grupos', 'times', 'recebe', 'piores_ligas', 'avancam', 'melhor_de', 'melhor_de_decisivo', 'fearless', 'semana', 'semanas', 'dias'],
      ['l1-1', 'regular', 'Fase regular', 'todos_contra_todos', '', '', '', '', 6, '', '', '', 1, 4, 'sab dom'],
      ['l1-1', 'playoffs', 'Playoffs', 'eliminacao_dupla', '', '', 'regular', '', '', 5, '', '', 5, 3, 'sab dom'],
      ['l2-1', 'regular', 'Fase regular', 'todos_contra_todos', '', '', '', '', 6, 1, '', 'nao', 1, 4, 'qui sex'],
      ['l2-1', 'playoffs', 'Playoffs', 'eliminacao_dupla', '', '', 'regular', '', '', 5, '', '', 5, 3, 'sab dom'],
      ['copa', 'mata', 'Mata-mata', 'eliminacao', '', 4, '', '', '', 5, '', '', 8, 1, 'sab dom'],
      ['final', 'entrada', 'Entrada', 'eliminacao', '', '', '', 2, 1, 3, '', '', 9, 1, 'sab dom'],
      ['final', 'suica', 'Fase suíça', 'suico', '', '', 'entrada', '', 4, 1, 3, '', 10, 2, 'qui sab dom'],
      ['final', 'mata', 'Mata-mata', 'eliminacao', '', '', 'suica', '', '', 5, '', '', 12, 1, 'sab dom'],
    ]),
    // linhas 2 a 15
    'vagas.csv': csv([
      ['competicao', 'fase', 'origem', 'liga', 'etapa', 'posicao', 'liga_de', 'liga_posicao', 'exceto'],
      ['l1-1', 'regular', 'liga', 'l1', '', '', '', '', ''],
      ['l2-1', 'regular', 'liga', 'l2', '', '', '', '', ''],
      ['copa', 'mata', 'classificacao', 'l1', 1, 1, '', '', ''],
      ['copa', 'mata', 'classificacao', 'l2', 1, 1, '', '', ''],
      ['copa', 'mata', 'classificacao', 'l1', 1, 2, '', '', ''],
      ['copa', 'mata', 'classificacao', 'l2', 1, 2, '', '', ''],
      ['final', 'suica', 'classificacao', 'l1', 1, 1, '', '', ''],
      ['final', 'suica', 'classificacao', 'l2', 1, 1, '', '', ''],
      ['final', 'suica', 'torneio', '', '', '', 'copa', 1, ''],
      ...['l1', 'l2', 'l1', 'l2', 'l1'].map((l) => ['final', 'suica', 'pontos', l, '', '', '', '', '']),
      ['final', 'suica', 'pontos', '', '', '', 'copa', 2, 'l2'],
    ]),
    'calendario.csv': 'inicio,fim,nome,janela\n1,12,Temporada,nao\n13,14,Férias,sim\n',
  }
}

/** Acrescenta ao pack uma liga sem competições, com 2 times completos: t91 e t92. */
export function comLigaSemJogos(p: ArquivosPack, tier = 2): ArquivosPack {
  const mais = (arquivo: string, linhas: string[]) => ({ [arquivo]: `${p[arquivo]!.trimEnd()}\n${linhas.join('\n')}\n` })
  return {
    ...p,
    ...mais('ligas.csv', [`acesso,Acesso,r1,${tier}`]),
    ...mais('times.csv', ['t91', 't92'].map((t) => `${t},Time ${t},${t.toUpperCase()},acesso,#1f7ae0,#ffffff,100000`)),
    ...mais('jogadores.csv', ['t91', 't92'].flatMap((t) => POSICOES.map((x) => `${t}-${x},Nick ${t} ${x},${t},${x},19,99,99`))),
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

/** Acrescenta uma liga academy da l1, com mata-mata, nas mesmas semanas do time principal. Fica na última linha de cada planilha. */
export function comBase(p: ArquivosPack, categoria = 'academy'): ArquivosPack {
  const acrescentar = (arquivo: string, linhas: Record<string, string | number>[]) => {
    const [cabecalho, ...resto] = p[arquivo]!.trimEnd().split('\n')
    const faltam = [...new Set(linhas.flatMap((l) => Object.keys(l)))].filter((c) => !cabecalho!.split(',').includes(c))
    const colunas = [...cabecalho!.split(','), ...faltam]
    return {
      [arquivo]: [colunas.join(','), ...resto.map((l) => l + ','.repeat(faltam.length)), ...linhas.map((l) => colunas.map((c) => l[c] ?? '').join(','))].join('\n') + '\n',
    }
  }
  return {
    ...p,
    ...acrescentar('competicoes.csv', [{ id: 'b1', nome: 'Base Um', liga: 'l1', etapa: 1, pontos: '3 1', categoria }]),
    ...acrescentar('fases.csv', [
      { competicao: 'b1', id: 'regular', nome: 'Fase regular', tipo: 'todos_contra_todos', avancam: 4, melhor_de: 1, semana: 1, semanas: 4, dias: 'seg ter' },
      { competicao: 'b1', id: 'mata', nome: 'Mata-mata', tipo: 'eliminacao', recebe: 'regular', melhor_de: 1, semana: 5, semanas: 1, dias: 'seg ter' },
    ]),
    ...acrescentar('vagas.csv', [{ competicao: 'b1', fase: 'regular', origem: 'liga', liga: 'l1' }]),
  }
}
