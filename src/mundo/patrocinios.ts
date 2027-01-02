import { FINANCAS } from '../motor/constantes'
import { calcularOver } from '../motor/jogador'
import { criarRng, sortear } from '../motor/rng'
import type { Carreira } from './carreira'
import { DIAS_DA_SEMANA } from './agenda'
import { parcela } from './contratos'
import { comFinancas, lancar } from './financas'
import { temEtapas } from './receitas'
import { embaralhar } from './sorteio'
import { diasDoAno, semanaAbsoluta, semanasDoAno } from './temporada'
import { fasIniciais } from './torcida'

export type Espaco = 0 | 1 | 2
export type Meta = { tipo: 'vitorias'; porcento: number } | { tipo: 'posicao'; ate: number } | { tipo: 'fas'; quantos: number }
export interface Patrocinio {
  id: string
  marca: string
  espaco: Espaco
  /** Por ano. */
  fixo: number
  /** Por temporada em que a meta é cumprida. */
  bonus: number
  meta: Meta
  /** Última temporada. */
  fim: number
  /** A semana da carreira em que foi assinado. Zero nas ofertas. */
  desde: number
  /** A última temporada com o bônus pago. */
  pagoEm?: number
}

const { patrocinios: P } = FINANCAS
export const ESPACOS = [0, 1, 2] as const
const ALFABETO = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const meuTime = (c: Carreira) => c.mundo.times.find((t) => t.id === c.timeId)!

/** O lugar do meu time na liga pela força do elenco: 1 é o mais forte. */
function lugarPelaForca(c: Carreira): { lugar: number; times: number } {
  const { ligaId } = meuTime(c)
  const melhores = new Map(c.mundo.times.filter((t) => t.ligaId === ligaId).map((t): [string, Record<string, number>] => [t.id, {}]))
  for (const j of c.mundo.jogadores) {
    const time = melhores.get(j.timeId)
    if (time) time[j.posicao] = Math.max(time[j.posicao] ?? 0, calcularOver(j))
  }
  const forca = (id: string) => Object.values(melhores.get(id)!).reduce((s, x) => s + x, 0)
  const meu = forca(c.timeId)
  return { lugar: 1 + [...melhores.keys()].filter((id) => id !== c.timeId && forca(id) > meu).length, times: melhores.size }
}

/** As três ofertas para um espaço, da mais segura à mais ousada. Só dependem da temporada, da torcida e da força do time. */
export function ofertasPara(c: Carreira, espaco: Espaco): Patrocinio[] {
  const f = c.financas!
  const time = meuTime(c)
  const { regiaoId } = c.mundo.ligas.find((l) => l.id === time.ligaId)!
  const rng = criarRng(`${c.semente}:patrocinio:${c.temporada.numero}:${espaco}`)
  const usadas = new Set([...f.patrocinios, ...f.ofertas].map((p) => p.marca))
  const doPack = c.mundo.patrocinadores.filter((x) => x.regiaoId === undefined || x.regiaoId === regiaoId).map((x) => x.nome)
  const livres = embaralhar([...new Set(doPack)].filter((x) => !usadas.has(x)), `${c.semente}:marcas:${c.temporada.numero}:${espaco}`)
  const genericas = ALFABETO.map((x) => `Marca ${x}`).filter((x) => !usadas.has(x))
  const nomes = [...livres, ...genericas]

  const { lugar, times } = lugarPelaForca(c)
  const forca = times > 1 ? 1 - (lugar - 1) / (times - 1) : 1
  const todas: Meta[] = [
    { tipo: 'posicao', ate: Math.max(1, Math.min(lugar, Math.floor(P.piorPosicao * times))) },
    { tipo: 'vitorias', porcento: 5 * Math.round((P.vitorias.de + (P.vitorias.ate - P.vitorias.de) * forca) / 5) },
    { tipo: 'fas', quantos: arredondar(f.fas * P.fas[temEtapas(c.mundo, time.ligaId) ? 'normal' : 'semEtapas']) },
  ]
  const metas = temEtapas(c.mundo, time.ligaId) ? embaralhar(['0', '1', '2'], `${c.semente}:metas:${c.temporada.numero}:${espaco}`).map((i) => todas[Number(i)]!) : P.perfis.map(() => todas[2]!)
  const valor = P.espacos[espaco]! * time.orcamento * (f.fas / fasIniciais(time)) ** P.expoenteDosFas * (P.aprovacao.base + (P.aprovacao.ganho * f.aprovacao) / 100)
  return P.perfis.map((perfil, i): Patrocinio => ({
    id: `${c.temporada.numero}:${espaco}:${i}`, marca: nomes[i]!, espaco, fixo: Math.round(valor * perfil.fixo), bonus: Math.round(valor * perfil.bonus),
    meta: metas[i]!, fim: c.temporada.numero + (sortear(rng) < 0.5 ? 0 : 1), desde: 0,
  }))
}
/** Um número de fãs fácil de ler: três algarismos. */
function arredondar(n: number): number {
  const passo = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2)
  return Math.ceil(n / passo) * passo
}

/** Os do começo: seguros, e sem nenhum espaço para escolher no primeiro ano. */
export function patrociniosIniciais(c: Carreira): Carreira {
  for (const espaco of ESPACOS) {
    const p = { ...ofertasPara(c, espaco)[0]!, fim: c.temporada.numero + (espaco === 2 ? 0 : 1), desde: semanaAbsoluta(c) }
    c = comFinancas(c, { patrocinios: [...c.financas!.patrocinios, p] })
  }
  return c
}

const porEspaco = (a: Patrocinio, b: Patrocinio) => a.espaco - b.espaco
export function assinarPatrocinio(c: Carreira, ofertaId: string): Carreira {
  const f = c.financas!
  const oferta = f.ofertas.find((o) => o.id === ofertaId)
  if (!oferta) throw new Error('Esta oferta não vale mais.')
  return comFinancas(c, {
    patrocinios: [...f.patrocinios, { ...oferta, desde: semanaAbsoluta(c) }].sort(porEspaco),
    ofertas: f.ofertas.filter((o) => o.espaco !== oferta.espaco),
  })
}

/** Em quantos domingos a direção escolhe por mim. Nulo: o espaço está ocupado. */
export function prazoDoEspaco(c: Carreira, espaco: Espaco): number | null {
  const desde = c.financas!.vagoDesde[espaco]
  return c.financas!.patrocinios.some((p) => p.espaco === espaco) || desde === undefined ? null : Math.max(1, P.prazo - (semanaAbsoluta(c) - desde))
}

/** Como está a meta agora. Nulo: ainda não há o que mostrar. */
export function progressoDaMeta(c: Carreira, p: Patrocinio): { agora: number; alvo: number } | null {
  const { meta } = p
  if (meta.tipo === 'fas') return { agora: c.financas!.fas, alvo: meta.quantos }
  if (meta.tipo === 'vitorias') {
    const minhas = Object.values(c.temporada.competicoes).flatMap((x) => x.fases.flatMap((f) => f.series)).filter((s) => s.resultado && (s.a === c.timeId || s.b === c.timeId))
    const vitorias = minhas.filter((s) => (s.resultado!.vencedor === 'a') === (s.a === c.timeId)).length
    return minhas.length > 0 ? { agora: Math.floor((100 * vitorias) / minhas.length), alvo: meta.porcento } : null
  }
  const comeco = (c.temporada.numero - 1) * semanasDoAno(c.mundo)
  const lugares = c.mundo.competicoes.filter((x) => x.ligaId === meuTime(c).ligaId).flatMap((x) => {
    const estado = c.temporada.competicoes[x.id]!
    const lugar = estado.classificacao?.indexOf(c.timeId) ?? -1
    if (lugar < 0) return []
    const semana = comeco + 1 + Math.floor(Math.max(...estado.fases.flatMap((f) => f.series.map((s) => s.dia))) / DIAS_DA_SEMANA)
    return semana >= p.desde ? [lugar + 1] : []
  })
  return lugares.length > 0 ? { agora: Math.min(...lugares), alvo: meta.ate } : null
}

/** Uma etapa encerrada decide na hora. Vitórias e fãs só valem no fim da temporada: quem pergunta antes vê como está hoje. */
export function metaCumprida(c: Carreira, p: Patrocinio): boolean {
  const x = progressoDaMeta(c, p)
  return x !== null && (p.meta.tipo === 'posicao' ? x.agora <= x.alvo : x.agora >= x.alvo)
}

/** No domingo: o bônus de quem cumpriu, a parte da semana e, se eu demorei, a escolha da direção. */
export function seguirPatrocinios(c: Carreira): Carreira {
  const acabou = c.dia >= diasDoAno(c.mundo)
  const { numero } = c.temporada
  const semanas = semanasDoAno(c.mundo)
  const semana = Math.ceil(c.dia / DIAS_DA_SEMANA)
  for (const p of c.financas!.patrocinios) {
    c = lancar(c, 'patrocinios', parcela(p.fixo, semana, semanas))
    if (p.pagoEm === numero || (p.meta.tipo !== 'posicao' && !acabou) || !metaCumprida(c, p)) continue
    c = lancar(c, 'patrocinios', p.bonus)
    c = comFinancas(c, { patrocinios: c.financas!.patrocinios.map((x) => (x.id === p.id ? { ...x, pagoEm: numero } : x)) })
  }
  const fechada = semanaAbsoluta({ ...c, dia: c.dia - 1 })
  for (const espaco of ESPACOS) {
    const segura = c.financas!.ofertas.filter((o) => o.espaco === espaco).sort((a, b) => b.fixo - a.fixo)[0]
    if (segura && fechada - (c.financas!.vagoDesde[espaco] ?? 0) + 1 >= P.prazo) c = assinarPatrocinio(c, segura.id)
  }
  return c
}

/** Na virada, já no ano novo: sai quem terminou, e cada espaço vazio recebe ofertas. */
export function abrirPatrocinios(c: Carreira): Carreira {
  const patrocinios = c.financas!.patrocinios.filter((p) => p.fim >= c.temporada.numero)
  c = comFinancas(c, { patrocinios, ofertas: [] })
  for (const espaco of ESPACOS) {
    if (patrocinios.some((p) => p.espaco === espaco)) continue
    c = comFinancas(c, { ofertas: [...c.financas!.ofertas, ...ofertasPara(c, espaco)], vagoDesde: { ...c.financas!.vagoDesde, [espaco]: semanaAbsoluta(c) } })
  }
  return c
}
