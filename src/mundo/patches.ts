import { PATCH } from '../motor/constantes'
import type { Patch } from '../motor/draft'
import { criarRng, sortear } from '../motor/rng'
import type { Mundo } from '../tipos'
import type { Carreira } from './carreira'
import { fimDe, inicioDe, semanaAbsoluta, semanasDoAno, type Temporada } from './temporada'

/** Escolhas e bans de cada campeão no ano, em todas as competições. */
export function usosRecentes(t: Temporada): Record<string, number> {
  const usos: Record<string, number> = {}
  for (const { estatisticas } of Object.values(t.competicoes)) {
    for (const [id, n] of Object.entries(estatisticas.campeoes)) usos[id] = (usos[id] ?? 0) + n.escolhas + n.bans
  }
  return usos
}

const emPontos = (fracao: number) => Math.round(fracao * 100)

/** O que muda no próximo patch. Os mais usados tendem a enfraquecer, e os esquecidos, a melhorar. */
export function sortearPatch(mundo: Mundo, atual: Patch, usos: Record<string, number>, semente: string): Patch {
  const rng = criarRng(semente)
  const inteiro = (min: number, max: number) => min + Math.floor(sortear(rng) * (max - min + 1))
  const { campeoes, mudanca, limite, extremos, chanceDeEnfraquecer: chance } = PATCH
  const uso = (id: string) => usos[id] ?? 0
  const todos = mundo.campeoes.map((c) => c.id)
  const corte = todos.length * extremos
  const chanceDe = (id: string) => {
    const maisUsado = todos.filter((x) => uso(x) > uso(id)).length < corte
    const menosUsado = todos.filter((x) => uso(x) < uso(id)).length < corte
    // Com muitos empatados, antes dos jogos, todos caem nos dois grupos.
    return maisUsado === menosUsado ? chance.outros : maisUsado ? chance.maisUsados : chance.menosUsados
  }

  const mudancas: Patch = {}
  const livres = [...todos]
  for (let n = inteiro(campeoes.minimo, campeoes.maximo); n > 0 && livres.length > 0; n--) {
    const [id] = livres.splice(inteiro(0, livres.length - 1), 1) as [string]
    const pontos = emPontos(atual[id] ?? 0)
    const sorteado = sortear(rng) < chanceDe(id) ? -1 : 1
    const sinal = pontos * sorteado >= limite ? -sorteado : sorteado
    const tamanho = Math.min(inteiro(mudanca.minima, mudanca.maxima), limite - pontos * sinal)
    mudancas[id] = (sinal * tamanho) / 100
  }
  return mudancas
}

function aplicar(efeitos: Patch, mudancas: Patch): Patch {
  const novos = { ...efeitos }
  for (const [id, x] of Object.entries(mudancas)) {
    const pontos = emPontos(novos[id] ?? 0) + emPontos(x)
    if (pontos === 0) delete novos[id]
    else novos[id] = pontos / 100
  }
  return novos
}

/** A primeira semana, a partir desta, fora dos torneios. Nula se eles ocupam o ano inteiro. */
function semanaLivre(mundo: Mundo, desde: number): number | null {
  const ano = semanasDoAno(mundo)
  const torneios = mundo.competicoes.filter((c) => c.ligaId === undefined)
  for (let semana = desde; semana < desde + ano; semana++) {
    const noAno = ((semana - 1) % ano) + 1
    if (!torneios.some((c) => noAno >= inicioDe(c) && noAno <= fimDe(c))) return semana
  }
  return null
}

/** No começo da semana: põe em vigor o patch anunciado e, quando falta uma semana, anuncia o próximo. */
export function seguirPatch(c: Carreira): Carreira {
  const { patchSemanas } = c.mundo
  if (patchSemanas === 0) return c
  const semana = semanaAbsoluta(c)
  let { patch } = c.vestiario
  if (patch.proximo && patch.proximo.semana <= semana) {
    patch = { numero: patch.numero + 1, semana, efeitos: aplicar(patch.efeitos, patch.proximo.mudancas), proximo: null }
  }
  // Antes do primeiro, o intervalo conta da primeira semana. Carreiras antigas não recebem os que perderam.
  const entrada = patch.proximo ? null : semanaLivre(c.mundo, Math.max(Math.max(1, patch.semana) + patchSemanas, semana + 1))
  if (entrada === semana + 1) {
    const mudancas = sortearPatch(c.mundo, patch.efeitos, usosRecentes(c.temporada), `${c.semente}:patch:${patch.numero + 1}`)
    patch = { ...patch, proximo: { semana: entrada, mudancas } }
  }
  return { ...c, vestiario: { ...c.vestiario, patch } }
}
