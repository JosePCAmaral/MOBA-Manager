import type { ConfigPartida } from '../src/motor/partida'
import { criarRng, sortear } from '../src/motor/rng'
import {
  ATRIBUTOS,
  CLASSES,
  DANOS,
  FUNCOES,
  POSICOES,
  TRACOS,
  type Atributo,
  type Campeao,
  type Escalacao,
  type Funcao,
  type Jogador,
  type Mundo,
  type PassoDraft,
  type Posicao,
} from '../src/tipos'

export const DRAFT_PADRAO = 'B1 B2 B1 B2 B1 B2 P1 P2 P2 P1 P1 P2 B2 B1 B2 B1 P2 P1 P1 P2'

export function atributosIguais(valor: number): Record<Atributo, number> {
  return Object.fromEntries(ATRIBUTOS.map((a) => [a, valor])) as Record<Atributo, number>
}

export function funcoesIguais(valor: number): Record<Funcao, number> {
  return Object.fromEntries(FUNCOES.map((f) => [f, valor])) as Record<Funcao, number>
}

export function criarJogador(parcial: Partial<Jogador> = {}): Jogador {
  return {
    id: 'j1',
    nick: 'Teste',
    timeId: 't1',
    regiaoId: 'r1',
    posicao: 'meio',
    idade: 21,
    potencial: 90,
    atributos: atributosIguais(75),
    maestrias: {},
    ...parcial,
  }
}

export function criarCampeao(parcial: Partial<Campeao> = {}): Campeao {
  return {
    id: 'c1',
    nome: 'Campeão',
    posicao: 'meio',
    classe: 'mago',
    dano: 'magico',
    forca: { inicio: 5, meio: 6, fim: 6 },
    funcoes: funcoesIguais(5),
    dificuldade: 1,
    traco: 'executor',
    ...parcial,
  }
}

/** 80 campeões variados, 16 por posição, sempre iguais. */
export function criarCampeoesTeste(): Campeao[] {
  const r = criarRng('campeoes-teste')
  const inteiro = (min: number, max: number) => min + Math.floor(sortear(r) * (max - min + 1))
  return Array.from({ length: 80 }, (_, i) => {
    const posicao = POSICOES[i % 5]!
    return criarCampeao({
      id: `c${i + 1}`,
      nome: `Campeão ${i + 1}`,
      posicao,
      posicao2: i % 3 === 0 ? POSICOES[(i + 1) % 5] : undefined,
      classe: CLASSES[inteiro(0, 5)],
      dano: DANOS[inteiro(0, 2)],
      forca: { inicio: inteiro(4, 8), meio: inteiro(4, 8), fim: inteiro(4, 8) },
      funcoes: Object.fromEntries(FUNCOES.map((f) => [f, inteiro(1, 9)])) as Record<Funcao, number>,
      traco: TRACOS[i % TRACOS.length],
    })
  })
}

/** Todos os atributos valem `over`, e a maestria é 95 em todos os campeões. */
export function criarEscalacao(over: number, timeId = 't1', campeoes = criarCampeoesTeste()): Escalacao {
  const maestrias = Object.fromEntries(campeoes.map((c) => [c.id, 95]))
  const jogadores = Object.fromEntries(
    POSICOES.map((posicao) => [
      posicao,
      criarJogador({ id: `${timeId}-${posicao}`, timeId, posicao, atributos: atributosIguais(over), maestrias: { ...maestrias } }),
    ]),
  ) as Record<Posicao, Jogador>
  return { timeId, jogadores, reservas: [], estados: {}, tecnico: 50, analista: 50 }
}

export function criarMundoTeste(): Mundo {
  const campeoes = criarCampeoesTeste()
  const time = (id: string, sigla: string) => ({
    id, nome: `Time ${sigla}`, sigla, ligaId: 'l1', cor1: '#1f7ae0', cor2: '#ffffff', orcamento: 1_000_000,
  })
  return {
    regioes: [{ id: 'r1', nome: 'Região' }],
    ligas: [{ id: 'l1', nome: 'Liga', regiaoId: 'r1', tier: 1 }],
    times: [time('t1', 'AAA'), time('t2', 'BBB')],
    jogadores: ['t1', 't2'].flatMap((id) => Object.values(criarEscalacao(75, id, campeoes).jogadores)),
    staff: [],
    campeoes,
    sinergias: [{ campeaoA: 'c1', campeaoB: 'c2', bonus: 0.01 }],
    regras: {
      melhorDe: 5,
      fearless: true,
      draft: DRAFT_PADRAO.split(' ').map((p): PassoDraft => ({
        tipo: p[0] === 'B' ? 'ban' : 'pick',
        vez: p[1] === '1' ? 1 : 2,
      })),
      estrangeiros: 2,
    },
    regrasDasLigas: {},
    patchSemanas: 4,
    competicoes: [{
      id: 'l1-1', nome: 'Liga', ligaId: 'l1', etapa: 1, pontos: [3, 1],
      fases: [{
        id: 'regular', nome: 'Fase regular', tipo: 'todosContraTodos', grupos: 1, times: 2, avancam: 1,
        semana: 1, semanas: 1, dias: [5], vagas: [{ origem: 'liga', ligaId: 'l1', exceto: [] }],
      }],
    }],
    competicoesDaBase: [],
    nicks: [],
    patrocinadores: [],
    calendario: [{ inicio: 1, fim: 2, nome: 'Temporada', janela: false }],
  }
}

/** Partida entre dois times com atributos iguais aos overs pedidos e a mesma composição. */
export function criarConfig(semente: string, azul = 75, vermelho = 75, mundo = criarMundoTeste()): ConfigPartida {
  const time = (lado: 0 | 1) =>
    Object.fromEntries(
      POSICOES.map((p) => [p, mundo.campeoes.filter((c) => c.posicao === p)[lado]!.id]),
    ) as Record<Posicao, string>
  return {
    semente,
    mundo,
    escalacoes: { azul: criarEscalacao(azul, 't1', mundo.campeoes), vermelho: criarEscalacao(vermelho, 't2', mundo.campeoes) },
    campeoes: { azul: time(0), vermelho: time(1) },
    patch: {},
    decisivo: false,
  }
}
