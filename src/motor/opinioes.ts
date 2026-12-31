import { POSICOES, type Campeao, type Fase, type Lado, type Posicao } from '../tipos'
import { planoDoTime, VENCE, type Plano } from './composicao'
import { DRAFT, OPINIOES } from './constantes'
import { distribuirParcial, jogaNaPosicao, outroLado, proximaAcao, type ContextoDraft, type EstadoDraft } from './draft'
import { pontuarOpcoes } from './draftIA'
import { indexar, obterCampeao } from './indice'
import { nivelMaestria } from './jogador'
import { criarRng, sortear, type Rng } from './rng'

export interface Opiniao {
  autor: { tipo: 'jogador'; jogadorId: string } | { tipo: 'analista' }
  campeaoId: string
  texto: string
}

const sortearItem = <T,>(r: Rng, itens: T[]): T | undefined => itens[Math.floor(sortear(r) * itens.length)]
const conselhoBom = (r: Rng, nota: number) =>
  sortear(r) < OPINIOES.acertoPior + ((OPINIOES.acertoMelhor - OPINIOES.acertoPior) * (nota - 1)) / 98

const FALAS: Record<string, ((c: string) => string)[]> = {
  Main: [(c) => `${c}! Jogo até de olhos fechados.`, (c) => `Com ${c} eu resolvo.`, (c) => `Quero ${c}. É um dos meus melhores.`],
  Confortável: [(c) => `Jogo bem de ${c}.`, (c) => `Pode confiar, ${c} está em dia.`, (c) => `Topo jogar de ${c}.`],
  Treinado: [(c) => `Venho treinando ${c}. Queria usar.`, (c) => `${c} não é meu forte, mas dou conta.`, (c) => `Se precisar, vou de ${c}.`],
}
const FASES: Record<Fase, string> = { inicio: 'no começo do jogo', meio: 'no meio do jogo', fim: 'no fim do jogo' }
export const NOME_PLANO: Record<Plano, string> = {
  luta: 'luta em grupo', cerco: 'cerco', protecao: 'proteção', captura: 'captura', divisao: 'divisão do mapa',
}

function motivoFase(c: Campeao): string {
  const fase = (['inicio', 'meio', 'fim'] as const).reduce((a, b) => (c.forca[b] > c.forca[a] ? b : a))
  return `${c.nome} rende mais ${FASES[fase]}.`
}

function motivoEscolha(c: Campeao, meus: Campeao[], rivais: Campeao[], ctx: ContextoDraft): string {
  const cobre = (x: Campeao, f: 'resistencia' | 'iniciacao') => x.funcoes[f] >= DRAFT.funcaoCoberta
  if (meus.length >= 2) {
    for (const [dano, nome] of [['magico', 'mágico'], ['fisico', 'físico']] as const) {
      if (c.dano === dano && !meus.some((m) => m.dano === dano || m.dano === 'misto')) return `Falta dano ${nome}. ${c.nome} resolve isso.`
    }
    if (cobre(c, 'resistencia') && !meus.some((m) => cobre(m, 'resistencia'))) return `Falta alguém na linha de frente. ${c.nome} aguenta.`
    if (cobre(c, 'iniciacao') && !meus.some((m) => cobre(m, 'iniciacao'))) return `Ninguém começa as lutas ainda. ${c.nome} começa.`
  }
  for (const m of meus) {
    const par = ctx.mundo.sinergias.some(
      (s) => (s.campeaoA === c.id && s.campeaoB === m.id) || (s.campeaoB === c.id && s.campeaoA === m.id),
    )
    if (par) return `${c.nome} combina com ${m.nome}.`
  }
  if (meus.length >= 2 && rivais.length >= 3) {
    const { referencia } = indexar(ctx.mundo)
    const plano = planoDoTime([...meus, c], referencia)
    if (VENCE[plano] === planoDoTime(rivais, referencia)) return `Com ${c.nome}, nosso plano é ${NOME_PLANO[plano]}, bom contra o deles.`
  }
  return motivoFase(c)
}

function motivoBan(c: Campeao, rival: Lado, ctx: ContextoDraft): string {
  const donos = POSICOES.map((p) => ctx.escalacoes[rival].jogadores[p]).filter((j) => jogaNaPosicao(c, j.posicao))
  const melhor = donos.sort((a, b) => (b.maestrias[c.id] ?? 0) - (a.maestrias[c.id] ?? 0))[0]
  if (!melhor || (melhor.maestrias[c.id] ?? 0) < OPINIOES.maestriaPerigosa) return motivoFase(c)
  return `${melhor.nick} joga muito de ${c.nome}. Melhor tirar.`
}

/** Até dois conselhos para o time da vez: um jogador, que puxa para o que domina, e o analista. */
export function gerarOpinioes(e: EstadoDraft, ctx: ContextoDraft, semente: string): Opiniao[] {
  const acao = proximaAcao(e, ctx.mundo.regras)
  if (!acao) return []
  const r = criarRng(`${semente}:opinioes`)
  const indice = indexar(ctx.mundo)
  const escalacao = ctx.escalacoes[acao.lado]
  const ranking = pontuarOpcoes(e, ctx).map((x) => obterCampeao(indice, x.id))
  const lista = (l: Lado) => e.picks[l].map((id) => obterCampeao(indice, id))
  const meus = lista(acao.lado)
  const opinioes: Opiniao[] = []

  if (acao.tipo === 'pick') {
    const ocupadas = distribuirParcial(meus, escalacao)
    const posicao = sortearItem(r, POSICOES.filter((p: Posicao) => !ocupadas[p]))
    const jogador = posicao && escalacao.jogadores[posicao]
    if (jogador) {
      const maestria = (c: Campeao) => jogador.maestrias[c.id] ?? 0
      const pool = ranking.filter((c) => jogaNaPosicao(c, posicao) && maestria(c) >= OPINIOES.maestriaMinima)
      const bons = pool.slice(0, OPINIOES.bons)
      const fracos = pool.filter((c) => !bons.includes(c) && ranking.indexOf(c) >= OPINIOES.inicioRuins)
      const favorito = fracos.reduce<Campeao | undefined>((a, b) => (!a || maestria(b) > maestria(a) ? b : a), undefined)
      const c = conselhoBom(r, jogador.atributos.macro) ? sortearItem(r, bons) : favorito
      if (c) {
        const texto = sortearItem(r, FALAS[nivelMaestria(maestria(c)).nome]!)!(c.nome)
        opinioes.push({ autor: { tipo: 'jogador', jogadorId: jogador.id }, campeaoId: c.id, texto })
      }
    }
  }

  const candidatos = conselhoBom(r, escalacao.analista)
    ? ranking.slice(0, OPINIOES.bons)
    : ranking.slice(OPINIOES.inicioRuins, OPINIOES.fimRuins)
  const c = sortearItem(r, candidatos)
  if (c) {
    const rival = outroLado(acao.lado)
    const texto = acao.tipo === 'ban' ? motivoBan(c, rival, ctx) : motivoEscolha(c, meus, lista(rival), ctx)
    opinioes.push({ autor: { tipo: 'analista' }, campeaoId: c.id, texto })
  }
  return opinioes
}
