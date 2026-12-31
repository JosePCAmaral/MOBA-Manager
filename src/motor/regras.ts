import type { Competicao, FaseCompeticao, Mundo, Regras } from '../tipos'

/** As regras gerais do pack com as mudanças da liga. */
export function regrasDaLiga(mundo: Pick<Mundo, 'regras' | 'regrasDasLigas'>, ligaId: string): Regras {
  return { ...mundo.regras, ...(Object.hasOwn(mundo.regrasDasLigas, ligaId) ? mundo.regrasDasLigas[ligaId] : {}) }
}

/** As regras da liga, ou as gerais em torneios, com as mudanças da fase. */
export function regrasDaFase(
  mundo: Pick<Mundo, 'regras' | 'regrasDasLigas'>, competicao: Competicao, fase: FaseCompeticao, decisiva: boolean,
): Regras {
  const regras = competicao.ligaId === undefined ? mundo.regras : regrasDaLiga(mundo, competicao.ligaId)
  return {
    ...regras,
    melhorDe: (decisiva ? fase.melhorDeDecisivo : undefined) ?? fase.melhorDe ?? regras.melhorDe,
    fearless: fase.fearless ?? regras.fearless,
  }
}
