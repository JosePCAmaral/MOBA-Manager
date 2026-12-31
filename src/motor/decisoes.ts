import { POSICOES, type Lado, type Posicao } from '../tipos'
import { DECISOES, PARTIDA } from './constantes'
import { outroLado } from './draft'
import { campeaoDe, chanceJogada, jogadorDe, rotaMaisAberta, TODOS, type EstadoPartida } from './estado'
import { chanceDisputa } from './rendimento'
import { criarRng, sortearNormal } from './rng'

export type Postura = 'disputar' | 'trocar' | 'ceder'
export type TipoDecisao =
  | 'planoInicial' | 'emboscada' | 'dragao' | 'batedor' | 'mergulho' | 'colosso'
  | 'pressaoLateral' | 'cerco' | 'defesa' | 'lutaDecisiva' | 'aposLuta'
export type Risco = 'alto' | 'medio' | 'baixo'

export interface Opcao {
  id: string
  texto: string
  dica: string
  postura: Postura
  /** Quem participa, se houver disputa. */
  posicoes: readonly Posicao[]
  /** Chance real de dar certo. */
  chance: number
  /** O que o jogador vê: já inclui o erro do analista. */
  risco: Risco
}

export interface Decisao {
  id: number
  tipo: TipoDecisao
  minuto: number
  /** Quem tem a iniciativa. Nas jogadas simétricas, não faz diferença. */
  iniciativa: Lado
  /** Como cada lado enxerga a jogada: no cerco, o outro lado vê a defesa. */
  visao: Record<Lado, TipoDecisao>
  /** Quem está mais bem posicionado agora: vantagem de cada lado, em fração da força. */
  situacao: Record<Lado, number>
  /** Valor do prêmio e da compensação, em ouro, para comparar as opções. */
  valores: Record<Lado, { premio: number; compensacao: number }>
  opcoes: Record<Lado, Opcao[]>
}

interface OpcaoDef {
  id: string
  texto: string
  dica: string
  postura: Postura
  posicoes?: readonly Posicao[]
}

interface Definicao {
  opcoes: OpcaoDef[]
  /** Só nas jogadas em que um lado ataca e o outro responde. */
  resposta?: OpcaoDef[]
  premio: number
  compensacao: number
  bonusDefesa?: number
}

const o = (postura: Postura, id: string, texto: string, dica: string, posicoes?: readonly Posicao[]): OpcaoDef => ({
  id, texto, dica, postura, ...(posicoes && { posicoes }),
})

const DEFINICOES: Record<Exclude<TipoDecisao, 'defesa'>, Definicao> = {
  planoInicial: {
    premio: 800,
    compensacao: 300,
    opcoes: [
      o('disputar', 'invadir', 'Invadir a selva rival', 'Vale um abate cedo, se vocês vencerem o encontro'),
      o('trocar', 'trocarLados', 'Roubar o outro lado do mapa', 'Ouro extra sem procurar luta'),
      o('ceder', 'farmarSeguro', 'Farmar com calma', 'Começo seguro, sem surpresas'),
    ],
  },
  emboscada: {
    premio: 850,
    compensacao: 400,
    opcoes: [
      o('disputar', 'emboscadaTopo', 'Emboscar no topo', 'Caçador e topo tentam o abate', ['topo', 'cacador']),
      o('disputar', 'emboscadaBaixo', 'Emboscar na rota de baixo', 'Mais gente envolvida, mais em jogo', ['cacador', 'atirador', 'suporte']),
      o('trocar', 'invadirCampos', 'Roubar campos da selva', 'O caçador ganha ouro longe da luta'),
      o('ceder', 'limparSelva', 'Limpar a própria selva', 'Ninguém se arrisca'),
    ],
  },
  dragao: {
    premio: 700,
    compensacao: 550,
    opcoes: [
      o('disputar', 'lutarDragao', 'Lutar pelo dragão', 'Quem vencer a luta fica com o dragão'),
      o('trocar', 'trocarPorTorre', 'Trocar por torre', 'Pressiona o outro lado do mapa'),
      o('ceder', 'cederDragao', 'Ceder e farmar', 'Entrega o dragão e ganha ouro nas rotas'),
    ],
  },
  batedor: {
    premio: 650,
    compensacao: 550,
    opcoes: [
      o('disputar', 'lutarBatedor', 'Lutar pelo Batedor', 'Ele ajuda a derrubar uma torre'),
      o('trocar', 'trocarBatedor', 'Buscar ouro do outro lado', 'Entrega o Batedor e tenta compensar'),
      o('ceder', 'cederBatedor', 'Ceder e farmar', 'Evita a luta'),
    ],
  },
  mergulho: {
    premio: 1100,
    compensacao: 400,
    bonusDefesa: 0.06,
    opcoes: [
      o('disputar', 'mergulhar', 'Mergulhar sob a torre', 'Vale abates e a torre, mas a torre também luta'),
      o('trocar', 'pressionarOutra', 'Pressionar outra rota', 'Menos ganho, menos perigo'),
      o('ceder', 'recuar', 'Recuar e farmar', 'Ouro nas rotas, sem luta'),
    ],
    resposta: [
      o('disputar', 'segurarTorre', 'Segurar a torre', 'A torre ajuda quem defende'),
      o('trocar', 'responderOutro', 'Responder em outra rota', 'Entrega a torre e tenta compensar'),
      o('ceder', 'abandonarTorre', 'Abandonar a torre', 'Perde a torre, mas ninguém morre'),
    ],
  },
  colosso: {
    premio: 1900,
    compensacao: 550,
    opcoes: [
      o('disputar', 'lutarColosso', 'Lutar pelo Colosso', 'Ouro para o time e um cerco muito mais forte'),
      o('trocar', 'trocarColosso', 'Trocar por torre', 'O rival fica com o Colosso, vocês avançam'),
      o('ceder', 'cederColosso', 'Ceder e defender', 'Entrega o Colosso e ganha ouro nas rotas'),
    ],
  },
  pressaoLateral: {
    premio: 550,
    compensacao: 500,
    opcoes: [
      o('disputar', 'pressionarLateral', 'Pressionar a rota lateral', 'Força a torre com o topo e o meio', ['topo', 'meio']),
      o('trocar', 'pegarOuro', 'Tomar a selva rival', 'Ouro sem comprometer o time'),
      o('ceder', 'agrupar', 'Agrupar no meio', 'Todos juntos, sem se expor'),
    ],
    resposta: [
      o('disputar', 'enfrentarLateral', 'Enfrentar quem pressiona', 'Quem vencer controla a rota', ['topo', 'meio']),
      o('trocar', 'avancarMeio', 'Avançar pelo outro lado', 'Entrega a rota e busca compensar'),
      o('ceder', 'defenderDeLonge', 'Defender de longe', 'Perde terreno, mas não se expõe'),
    ],
  },
  cerco: {
    premio: 1500,
    compensacao: 550,
    bonusDefesa: PARTIDA.bonusDefesaBase,
    opcoes: [
      o('disputar', 'invadirBase', 'Invadir a base', 'Uma luta vencida aqui pode acabar o jogo'),
      o('trocar', 'abrirOutraRota', 'Abrir outra rota', 'Mais caminhos para a base depois'),
      o('ceder', 'voltarParaFarmar', 'Voltar e farmar', 'Sem pressa para fechar o jogo'),
    ],
    resposta: [
      o('disputar', 'defenderBase', 'Defender a base', 'Lutar perto do Núcleo ajuda vocês'),
      o('trocar', 'contraAtacar', 'Contra-atacar', 'Arriscado: a base fica quase vazia'),
    ],
  },
  lutaDecisiva: {
    premio: 1500,
    compensacao: 800,
    opcoes: [
      o('disputar', 'forcarLuta', 'Forçar a luta', 'Tudo ou nada: pode abrir o caminho para o Núcleo'),
      o('trocar', 'jogarOMapa', 'Jogar o mapa', 'Ouro e espaço longe da luta'),
      o('ceder', 'esperarErro', 'Esperar o erro deles', 'Ganha tempo e um pouco de ouro'),
    ],
  },
  aposLuta: {
    premio: 1200,
    compensacao: 600,
    bonusDefesa: -0.08,
    opcoes: [
      o('disputar', 'aproveitar', 'Avançar com tudo', 'O rival ainda se recompõe da luta'),
      o('trocar', 'limparMapa', 'Limpar o mapa', 'Ouro garantido nas rotas e na selva'),
      o('ceder', 'voltarBase', 'Voltar e comprar itens', 'Ouro seguro antes da próxima luta'),
    ],
    resposta: [
      o('disputar', 'segurarAvanco', 'Segurar o avanço', 'Difícil logo depois de perder a luta'),
      o('trocar', 'pegarDeVolta', 'Pegar algo do outro lado', 'Diminui o prejuízo'),
      o('ceder', 'reorganizar', 'Reorganizar o time', 'Aceita a perda e evita outra'),
    ],
  },
}

/** Nestas jogadas, trocar busca uma torre do outro lado do mapa. */
export const trocaPorTorre = (tipo: TipoDecisao) => tipo === 'dragao' || tipo === 'colosso' || tipo === 'cerco'

export function classificarRisco(chance: number): Risco {
  if (chance < DECISOES.riscoAlto) return 'alto'
  return chance <= DECISOES.riscoMedio ? 'medio' : 'baixo'
}

/** Compensar do outro lado do mapa depende de Macro e de campeões com Pressão lateral. */
export function chanceTroca(e: EstadoPartida, lado: Lado): number {
  const forca = (l: Lado) => {
    const media = (f: (p: Posicao) => number) => POSICOES.reduce((s, p) => s + f(p), 0) / POSICOES.length
    return media((p) => jogadorDe(e, l, p).atributos.macro) * (1 + (media((p) => campeaoDe(e, l, p).funcoes.pressaoLateral) - 5) * 0.02)
  }
  return Math.min(0.95, Math.max(0.05, chanceDisputa(forca(lado), forca(outroLado(lado))) + DECISOES.bonusTroca))
}

export function bonusDefesa(tipo: TipoDecisao, lado: Lado, iniciativa: Lado): number {
  if (tipo === 'defesa' || lado === iniciativa) return 0
  return DEFINICOES[tipo].bonusDefesa ?? 0
}

/** Com uma rota já aberta, levar o cerco ou a luta decisiva é destruir o Núcleo. */
export function valeNucleo(e: EstadoPartida, tipo: TipoDecisao, lado: Lado, iniciativa: Lado): boolean {
  const pode = tipo === 'lutaDecisiva' || (tipo === 'cerco' && lado === iniciativa)
  return pode && e.torres[outroLado(lado)][rotaMaisAberta(e, lado)] === 0
}

export function montarDecisao(e: EstadoPartida, tipo: Exclude<TipoDecisao, 'defesa'>, iniciativa: Lado): Decisao {
  const def = DEFINICOES[tipo]
  const id = e.totalDecisoes + 1
  const rival = outroLado(iniciativa)
  const visao = { [iniciativa]: tipo, [rival]: tipo === 'cerco' ? 'defesa' : tipo } as Record<Lado, TipoDecisao>
  const premio = (l: Lado) => (valeNucleo(e, tipo, l, iniciativa) ? DECISOES.premioNucleo : def.premio)
  // Quem só defende uma jogada do rival ganha tempo, não o prêmio.
  const compensacao = trocaPorTorre(tipo)
    ? PARTIDA.ouroTorre + DECISOES.ouroTrocaTorre
    : def.compensacao * DECISOES.escalaCompensacao
  const valores = {
    [iniciativa]: { premio: premio(iniciativa), compensacao },
    [rival]: { premio: def.resposta ? 400 : premio(rival), compensacao },
  } as Decisao['valores']

  const sorteio = sortearNormal(criarRng(`${e.config.semente}:situacao:${id}`), 0, DECISOES.desvioSituacao)
  const situacao = { azul: sorteio, vermelho: -sorteio }

  const opcoesDe = (lado: Lado): Opcao[] => {
    const lista = lado !== iniciativa && def.resposta ? def.resposta : def.opcoes
    const exposto = tipo === 'lutaDecisiva' && valeNucleo(e, tipo, outroLado(lado), iniciativa)
    const { analista } = e.config.escalacoes[lado]
    return lista.map((d) => {
      const posicoes = d.posicoes ?? TODOS
      const chance =
        d.postura === 'ceder'
          ? 0.95
          : d.postura === 'trocar'
            ? chanceTroca(e, lado)
            : chanceJogada(
                e,
                lado,
                { posicoes, tipo: visao[lado], bonus: bonusDefesa(tipo, lado, iniciativa) + situacao[lado] },
                { posicoes, tipo: visao[outroLado(lado)], bonus: bonusDefesa(tipo, outroLado(lado), iniciativa) + situacao[outroLado(lado)] },
              )
      const r = criarRng(`${e.config.semente}:risco:${id}:${lado}:${d.id}`)
      const estimada = chance + sortearNormal(r, 0, DECISOES.erroRisco * (1 - analista / 100))
      return { id: d.id, texto: d.texto, dica: exposto && d.postura !== 'disputar' ? 'Perigoso: sua base está aberta e eles podem encerrar o jogo' : d.dica, postura: d.postura, posicoes, chance, risco: classificarRisco(estimada) }
    })
  }

  return { id, tipo, minuto: e.minuto, iniciativa, visao, situacao, valores, opcoes: { azul: opcoesDe('azul'), vermelho: opcoesDe('vermelho') } }
}

export interface Resolucao {
  luta: boolean
  /** Quem leva o prêmio sem lutar. */
  premio: Lado | null
  /** Quem tenta a compensação. */
  compensa: Lado[]
  /** Quem recebe o ouro de ter cedido. */
  ouro: Lado[]
}

export function resolverPosturas(p: Record<Lado, Postura>): Resolucao {
  const lados: Lado[] = ['azul', 'vermelho']
  const disputam = lados.filter((l) => p[l] === 'disputar')
  return {
    luta: disputam.length === 2,
    premio: disputam.length === 1 ? disputam[0]! : null,
    compensa: lados.filter((l) => p[l] === 'trocar'),
    ouro: lados.filter((l) => p[l] === 'ceder'),
  }
}
