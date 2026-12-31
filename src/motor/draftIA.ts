import { POSICOES, type Campeao, type Escalacao, type Lado, type Posicao } from '../tipos'
import { efeitoParcial } from './composicao'
import { DRAFT_IA, FORCA_FASE } from './constantes'
import {
  aplicarAcao, distribuirParcial, jogaNaPosicao, opcoesValidas, outroLado, proximaAcao,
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

export function escolherIA(e: EstadoDraft, ctx: ContextoDraft, r: Rng): string {
  const acao = proximaAcao(e, ctx.mundo.regras)
  if (!acao) throw new Error('O draft já terminou.')
  const indice = indexar(ctx.mundo)
  const { tecnico, analista } = ctx.escalacoes[acao.lado]
  const qualidade = (DRAFT_IA.pesoTecnico * tecnico + (1 - DRAFT_IA.pesoTecnico) * analista - 1) / 98
  const erro = DRAFT_IA.erroPior + (DRAFT_IA.erroMelhor - DRAFT_IA.erroPior) * qualidade

  // Um ban vale o que a escolha renderia para o rival.
  const dono: Lado = acao.tipo === 'pick' ? acao.lado : outroLado(acao.lado)
  const lista = (l: Lado) => e.picks[l].map((id) => obterCampeao(indice, id))
  const meus = lista(dono)
  const rivais = lista(outroLado(dono))
  const ocupadas = distribuirParcial(meus, ctx.escalacoes[dono])
  const abertas = POSICOES.filter((p) => !ocupadas[p])

  let melhor = { id: '', nota: -Infinity }
  for (const id of opcoesValidas(e, ctx)) {
    const c = obterCampeao(indice, id)
    const nota =
      valorIndividual(c, abertas, ctx.escalacoes[dono], ctx) +
      efeitoParcial([...meus, c], rivais, ctx.mundo.sinergias, indice.referencia) +
      sortearNormal(r, 0, erro)
    if (nota > melhor.nota) melhor = { id, nota }
  }
  return melhor.id
}

/** A IA decide todas as ações que faltam, para os dois lados. */
export function completarDraft(e: EstadoDraft, ctx: ContextoDraft, r: Rng): EstadoDraft {
  let atual = e
  while (proximaAcao(atual, ctx.mundo.regras)) atual = aplicarAcao(atual, escolherIA(atual, ctx, r), ctx)
  return atual
}
