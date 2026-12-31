import type { Mundo, Regras } from '../tipos'

/** As regras gerais do pack com as mudanças da liga. */
export function regrasDaLiga(mundo: Pick<Mundo, 'regras' | 'regrasDasLigas'>, ligaId: string): Regras {
  return { ...mundo.regras, ...(Object.hasOwn(mundo.regrasDasLigas, ligaId) ? mundo.regrasDasLigas[ligaId] : {}) }
}
