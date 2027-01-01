import { abrirBase, taparBuracos, virarBase } from './base'
import type { Carreira } from './carreira'
import type { Jogador } from '../tipos'
import { recolherSobra } from './contratos'
import { semEstatisticas } from './estatisticas'
import { aposentar, renovarStaff } from './geracoes'
import { criarTemporada, diasDoAno, sementeDoAno, type Temporada } from './temporada'
import { oversDe } from './vestiario'

/** Fecha a temporada e abre a seguinte. A ordem dos passos importa: quem para abre vaga, e no fim nenhum time tem posição vazia. */
export function virarAno(c: Carreira): Carreira {
  if (c.dia < diasDoAno(c.mundo)) throw new Error('O ano ainda não terminou.')
  const { temporada } = c
  const campeoes = Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, x.classificacao![0]!]))
  // Dos anos passados, o jogo só lê as classificações.
  const encerrada: Temporada = {
    ...temporada,
    competicoes: Object.fromEntries(Object.entries(temporada.competicoes).map(([id, x]) => [id, { ...x, fases: [], estatisticas: semEstatisticas() }])),
  }
  const anteriores = [...c.anteriores, encerrada].slice(-2)
  const numero = temporada.numero + 1

  c = renovarStaff(aposentar(c))
  const aniversario = <T extends Jogador>(lista: T[]) => lista.map((j) => ({ ...j, idade: j.idade + 1 }))
  c = { ...c, mundo: { ...c.mundo, jogadores: aniversario(c.mundo.jogadores) }, base: c.base && { ...c.base, jovens: aniversario(c.base.jovens) } }
  // Daqui em diante já é o ano novo: os contratos de quem chega contam a partir dele.
  const semente = sementeDoAno(c.semente, numero)
  c = { ...c, dia: 0, anteriores, historico: [...c.historico, { temporada: temporada.numero, campeoes }], temporada: { ...temporada, numero, semente } }
  c = virarBase(c)
  for (const t of c.mundo.times) c = taparBuracos(c, t.id)
  return abrirBase({
    ...c,
    temporada: criarTemporada(c.mundo, numero, semente, anteriores),
    // Os dias recomeçam, e um treino antigo pareceria desta semana.
    vestiario: { ...c.vestiario, treinos: [], overNoComeco: oversDe(c.mundo) },
    mercado: {
      ...c.mercado, caixa: recolherSobra(c.mundo, c.mercado.caixa),
      semTime: c.mundo.jogadores.filter((j) => j.timeId === '').map((j) => j.id),
    },
  })
}
