import { avancarDia, criarCarreira, type Carreira } from '../src/mundo/carreira'
import { diasDoAno } from '../src/mundo/temporada'
import { lerPack } from '../src/pack/lerPack'
import { empacotar } from '../src/save/carreiras'
import { carregarPack } from './carregarPack'
import { jogarMinhaSerie } from './jogarMinhaSerie'

/** Arquivos de carreira em momentos que levariam meses de jogo: a véspera do fim da primeira fase do meu time e o fim do ano. */
export async function criarCarreirasDeFotos(): Promise<{ vespera: string; fimDoAno: string }> {
  const { mundo } = lerPack(carregarPack('packs/base'))
  let c: Carreira = criarCarreira(mundo!, { id: 'fotos', manager: 'Wanderley Mendonça', timeId: mundo!.times[0]!.id, semente: 'fotos' })
  let vespera: Carreira | null = null
  while (c.dia < diasDoAno(c.mundo)) {
    const r = avancarDia(c)
    if (r.parada?.tipo === 'faseEncerrada') vespera ??= c
    c = r.parada?.tipo === 'minhaSerie' ? jogarMinhaSerie(r.carreira) : r.carreira
  }
  return { vespera: await empacotar(vespera!, null).text(), fimDoAno: await empacotar(c, null).text() }
}
