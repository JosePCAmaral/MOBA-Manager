import { POSICOES, type Campeao, type Escalacao, type Lado, type Posicao } from '../tipos'
import { efeitoParcial, planoDoTime } from './composicao'
import { DRAFT_IA, FORCA_FASE } from './constantes'
import {
  distribuirParcial, jogaNaPosicao, opcoesValidas, outroLado, proximaAcao, registrarAcao,
  type ContextoDraft, type EstadoDraft,
} from './draft'
import { indexar, obterCampeao } from './indice'
import { multiplicadorMaestria } from './jogador'
import { sortearNormal, type Rng } from './rng'

/** Valor do campeão nas mãos de quem jogaria com ele, nas posições ainda abertas. */
function valorIndividual(c: Campeao, abertas: Posicao[], escalacao: Escalacao, ctx: ContextoDraft): number {
  const naturais = abertas.filter((p) => jogaNaPosicao(c, p))
  const maestria = Math.max(0, ...(naturais.length > 0 ? naturais : abertas).map((p) => escalacao.jogadores[p].maestrias[c.id] ?? 0))
  const media = (c.forca.inicio + c.forca.meio + c.forca.fim) / 3
  const forca = FORCA_FASE.minimo + ((media - 1) / 9) * FORCA_FASE.amplitude
  return multiplicadorMaestria(maestria) * (1 + (ctx.patch[c.id] ?? 0)) * forca + (maestria / 100) * DRAFT_IA.desempateMaestria
}

/** Nota de cada opção válida para o time da vez, sem erro de avaliação. */
function avaliar(e: EstadoDraft, ctx: ContextoDraft): { id: string; nota: number }[] {
  const acao = proximaAcao(e, ctx.mundo.regras)
  if (!acao) throw new Error('O draft já terminou.')
  const indice = indexar(ctx.mundo)

  // Um ban vale o que a escolha renderia para o rival.
  const dono: Lado = acao.tipo === 'pick' ? acao.lado : outroLado(acao.lado)
  const lista = (l: Lado) => e.picks[l].map((id) => obterCampeao(indice, id))
  const meus = lista(dono)
  const rivais = lista(outroLado(dono))
  const ocupadas = distribuirParcial(meus, ctx.escalacoes[dono])
  const abertas = POSICOES.filter((p) => !ocupadas[p])
  const planoRival = rivais.length > 0 ? planoDoTime(rivais, indice.referencia) : null

  return opcoesValidas(e, ctx).map((id) => {
    const c = obterCampeao(indice, id)
    return {
      id,
      nota:
        valorIndividual(c, abertas, ctx.escalacoes[dono], ctx) +
        efeitoParcial([...meus, c], rivais, ctx.mundo.sinergias, indice.referencia, planoRival),
    }
  })
}

/** As opções da melhor para a pior, na visão de um avaliador perfeito. */
export function pontuarOpcoes(e: EstadoDraft, ctx: ContextoDraft): { id: string; nota: number }[] {
  return avaliar(e, ctx).sort((a, b) => b.nota - a.nota)
}

export function escolherIA(e: EstadoDraft, ctx: ContextoDraft, r: Rng): string {
  const opcoes = avaliar(e, ctx)
  const { tecnico, analista } = ctx.escalacoes[proximaAcao(e, ctx.mundo.regras)!.lado]
  const qualidade = (DRAFT_IA.pesoTecnico * tecnico + (1 - DRAFT_IA.pesoTecnico) * analista - 1) / 98
  const erro = DRAFT_IA.erroPior + (DRAFT_IA.erroMelhor - DRAFT_IA.erroPior) * qualidade
  let melhor = { id: '', nota: -Infinity }
  for (const o of opcoes) {
    const nota = o.nota + sortearNormal(r, 0, erro)
    if (nota > melhor.nota) melhor = { id: o.id, nota }
  }
  return melhor.id
}

/** A IA decide todas as ações que faltam, para os dois lados. */
export function completarDraft(e: EstadoDraft, ctx: ContextoDraft, r: Rng): EstadoDraft {
  let atual = e
  // A IA só escolhe entre as opções válidas, então não é preciso conferir de novo.
  while (proximaAcao(atual, ctx.mundo.regras)) atual = registrarAcao(atual, escolherIA(atual, ctx, r), ctx.mundo.regras)
  return atual
}
