import { criarBase, type Base } from './base'
import type { Carreira } from './carreira'
import { completarLivres } from './geracoes'
import { completarSoloQ, comProfissionais, regioesDaSoloQ } from './soloq'
import { criarMercado, type Mercado } from './contratos'
import { criarFinancas } from './financas'

/** O que sai da passagem entre versões do save: o nulo ainda não foi criado. */
export type CarreiraLida = Omit<Carreira, 'mercado' | 'base'> & { mercado: Mercado | null; base: Base | null }

/** Cria o que entrou no jogo depois que a carreira foi guardada. */
export function completarCarreira(c: CarreiraLida): Carreira {
  const pronta = completarBase(c)
  return pronta.financas ? pronta : criarFinancas(pronta)
}

function completarBase(c: CarreiraLida): Carreira {
  const mercado = c.mercado ?? criarMercado(c.mundo, c.semente, c.temporada.numero)
  // Antes de a direção contratar, só eu trazia alguém: quem já negociou continua cuidando disso.
  const pronta = { ...c, mercado: { ...mercado, cuido: mercado.cuido ?? mercado.movimentos.some((m) => m.para === c.timeId) } }
  if (!pronta.base) return criarBase(pronta)
  // Quem começou antes de a soloQ existir ganha os talentos ao abrir.
  const completa: Carreira = { ...pronta, base: { ...pronta.base, completos: pronta.base.completos ?? [] } }
  const comTalentos = completa.base!.jovens.some((j) => j.categoria === 'soloq') ? completa : regioesDaSoloQ(completa).reduce(completarSoloQ, completa)
  // Os profissionais na soloQ e os jogadores sem time entraram juntos.
  return comTalentos.base!.profissionais ? comTalentos : comProfissionais(completarLivres(comTalentos))
}
