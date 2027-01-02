import { ligaTemJogos } from '../src/mundo/consultas'
import { avancarDia, criarCarreira, type Carreira } from '../src/mundo/carreira'
import { MERCADO } from '../src/motor/constantes'
import { quemSeAposenta } from '../src/mundo/geracoes'
import { gastoAnual } from '../src/mundo/contratos'
import { orcamentoDe } from '../src/mundo/financas'
import { virarAno } from '../src/mundo/viradaDoAno'
import { overDaEscalacao } from '../src/mundo/desempenho'
import { seriesDoDia } from '../src/mundo/temporada'
import { escalarNaCarreira } from '../src/mundo/vestiario'
import { lerPack } from '../src/pack/lerPack'
import { carregarPack } from './carregarPack'
import { jogarMinhaSerie } from './jogarMinhaSerie'

/** Uma carreira inteira sem ninguém mexer em nada: o técnico de cada time, inclusive o meu, decide tudo. Uso: npm run temporadas -- [anos] [semente] */
const anos = Number(process.argv[2] ?? 5)
const semente = process.argv[3] ?? 'temporadas'
if (!Number.isInteger(anos) || anos < 1) throw new Error('A quantidade de anos precisa ser um número inteiro a partir de 1.')

const { mundo, problemas } = lerPack(carregarPack('packs/base'))
if (!mundo) throw new Error(problemas.map((p) => JSON.stringify(p)).join('\n'))

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const pontos = (v: number[]) => (v.length === 0 ? '-' : (100 * media(v)).toFixed(2))
const time = new Map(mundo.times.map((t) => [t.id, t]))
const ligas = mundo.ligas.filter((l) => l.tier === 1 && ligaTemJogos(mundo, l.id))
const timesDa = new Map(ligas.map((l) => [l.id, mundo.times.filter((t) => t.ligaId === l.id).map((t) => t.id)]))
const over = (c: Carreira, timeId: string) => overDaEscalacao(escalarNaCarreira(c, timeId))
const overDaLiga = (c: Carreira, ligaId: string) => media(timesDa.get(ligaId)!.map((t) => over(c, t)))
const melhorDa = (c: Carreira, ligaId: string) => timesDa.get(ligaId)!.map((id) => ({ id, over: over(c, id) })).reduce((m, x) => (x.over > m.over ? x : m)).id

/** As etapas de liga e os torneios vencidos, para o fim do relatório. */
const etapas: { ligaId: string; favorito: string; campeao: string }[] = []
const torneios: { id: string; ligaId: string }[] = []
/** Uma linha por ano, para conferir as metas no fim. */
const medidas: { over: number; energia: number; megabytes: number; distancia: number; idade: number; aposentados: number; formados: number; transferencias: number; quebrados: number }[] = []
const doComeco = new Set(mundo.jogadores.map((j) => j.id))
const tier1 = new Set(mundo.ligas.filter((l) => l.tier === 1).map((l) => l.id))
const estadosDoMelhor = new Map(ligas.map((l): [string, { forma: number[]; moral: number[] }] => [l.id, { forma: [], moral: [] }]))

let c = criarCarreira(mundo, { id: 'temporadas', manager: 'Temporadas', timeId: timesDa.get(ligas[0]!.id)![0]!, semente })
const inicial = media(ligas.map((l) => overDaLiga(c, l.id)))
console.log(`Over médio dos titulares no começo: ${inicial.toFixed(1)} | ${ligas.map((l) => `${l.nome} ${overDaLiga(c, l.id).toFixed(1)}`).join(', ')}`)

for (let n = 1; n <= anos; n++) {
  const inicio = performance.now()
  /** As compras e as chegadas de livres, pela liga de quem contrata. */
  const compras = new Map<string, number>()
  const livres = new Map<string, number>()
  let transferencias = 0
  let piorDia = 0
  /** O estado de quem entra em cada série da fase regular das ligas. */
  const energias = new Map(ligas.map((l): [string, number[]] => [l.id, []]))
  const melhores = new Map(ligas.map((l): [string, { forma: number[]; moral: number[] }] => [l.id, { forma: [], moral: [] }]))
  /** O time de maior over no dia em que cada etapa começou. */
  const favoritos = new Map<string, string>()

  for (let medido = -1; ;) {
    if (c.dia > medido) {
      medido = c.dia
      for (const e of seriesDoDia(c.temporada, c.dia)) {
        const comp = mundo.competicoes.find((x) => x.id === e.competicaoId)!
        if (!comp.ligaId || !energias.has(comp.ligaId)) continue
        if (!favoritos.has(comp.id)) favoritos.set(comp.id, melhorDa(c, comp.ligaId))
        if (comp.fases[0]!.id !== e.faseId) continue
        const melhor = melhorDa(c, comp.ligaId)
        for (const id of [e.serie.a, e.serie.b]) {
          const { jogadores, estados } = escalarNaCarreira(c, id)
          const titulares = Object.values(jogadores).map((j) => estados[j.id]!)
          energias.get(comp.ligaId)!.push(...titulares.map((x) => x.energia))
          if (id !== melhor) continue
          melhores.get(comp.ligaId)!.forma.push(...titulares.map((x) => x.forma))
          melhores.get(comp.ligaId)!.moral.push(...titulares.map((x) => x.moral))
        }
      }
    }
    const antes = performance.now()
    const conhecidos = new Set(c.mercado.movimentos)
    const r = avancarDia(c)
    for (const m of r.carreira.mercado.movimentos) {
      if (conhecidos.has(m) || m.para === '') continue
      const [mapa, ligaId] = [m.de === '' ? livres : compras, time.get(m.para)!.ligaId]
      mapa.set(ligaId, (mapa.get(ligaId) ?? 0) + 1)
      if (m.de !== '' && tier1.has(time.get(m.de)!.ligaId) && tier1.has(ligaId)) transferencias++
    }
    piorDia = Math.max(piorDia, performance.now() - antes)
    c = r.parada?.tipo === 'minhaSerie' ? jogarMinhaSerie(r.carreira) : r.carreira
    if (r.parada?.tipo === 'fimDoAno' || (r.parada?.tipo === 'faseEncerrada' && avancarDia(c).parada?.tipo === 'fimDoAno')) break
  }

  const segundos = (performance.now() - inicio) / 1000
  const campeoes = Object.fromEntries(mundo.competicoes.map((x) => [x.id, c.temporada.competicoes[x.id]!.classificacao![0]!]))
  for (const x of mundo.competicoes) {
    if (!x.ligaId) torneios.push({ id: x.id, ligaId: time.get(campeoes[x.id]!)!.ligaId })
    else if (favoritos.has(x.id)) etapas.push({ ligaId: x.ligaId, favorito: favoritos.get(x.id)!, campeao: campeoes[x.id]! })
  }
  const maestrias = ligas.flatMap((l) => timesDa.get(l.id)!.flatMap((t) => Object.values(escalarNaCarreira(c, t).jogadores)))
    .map((j) => Object.values(j.maestrias).filter((m) => m >= 90).length)
  const geral = media(ligas.map((l) => overDaLiga(c, l.id)))
  const megabytes = JSON.stringify(c).length / 1e6
  for (const [id, m] of melhores) {
    estadosDoMelhor.get(id)!.forma.push(media(m.forma))
    estadosDoMelhor.get(id)!.moral.push(media(m.moral))
  }
  console.log(`\nAno ${n}: over ${geral.toFixed(1)}, energia ${pontos([...energias.values()].flat())}%, ${media(maestrias).toFixed(1)} campeões dominados por titular, `
    + `save ${megabytes.toFixed(2)} MB, ${segundos.toFixed(1)} s, pior dia ${piorDia.toFixed(0)} ms`)
  for (const l of ligas) {
    const m = melhores.get(l.id)!
    console.log(`  ${l.nome.padEnd(20)} over ${overDaLiga(c, l.id).toFixed(1)}, energia ${pontos(energias.get(l.id)!)}%, melhor time: forma ${pontos(m.forma)}%, moral ${pontos(m.moral)}% | `
      + mundo.competicoes.filter((x) => x.ligaId === l.id).map((x) => time.get(campeoes[x.id]!)!.sigla).join(', '))
  }
  console.log(`  ${mundo.competicoes.filter((x) => !x.ligaId).map((x) => `${x.nome}: ${time.get(campeoes[x.id]!)!.nome}`).join(' | ')}`)
  const folhas = mundo.times.map((t) => gastoAnual(c, t.id) / orcamentoDe(c, t.id))
  const semTitular = mundo.times.filter((t) => new Set(c.mundo.jogadores.filter((j) => j.timeId === t.id).map((j) => j.posicao)).size < 5).length
  const overs = ligas.map((l) => overDaLiga(c, l.id))
  const titulares = ligas.flatMap((l) => timesDa.get(l.id)!.flatMap((t) => Object.values(escalarNaCarreira(c, t).jogadores)))
  const quebrados = mundo.times.filter((t, i) => c.mercado.caixa[t.id]! < 0 || folhas[i]! > MERCADO.folhaMaxima + 1e-6).length + semTitular
  const medida = {
    over: geral, energia: media([...energias.values()].flat()), megabytes, distancia: Math.max(...overs) - Math.min(...overs), idade: media(titulares.map((j) => j.idade)),
    aposentados: quemSeAposenta(c).length, formados: titulares.filter((j) => !doComeco.has(j.id)).length / titulares.length, transferencias, quebrados,
  }
  medidas.push(medida)
  console.log(`  Da liga mais forte à mais fraca ${medida.distancia.toFixed(1)}, idade dos titulares ${medida.idade.toFixed(1)}, formados na carreira ${(100 * medida.formados).toFixed(0)}%, aposentadorias ${medida.aposentados}, transferências no tier 1 ${transferencias}, sem time ${c.mundo.jogadores.filter((j) => j.timeId === '').length}`)
  console.log(`  Compras: ${ligas.map((l) => `${l.nome} ${compras.get(l.id) ?? 0}`).join(', ')} | livres: ${ligas.map((l) => `${l.nome} ${livres.get(l.id) ?? 0}`).join(', ')}`)
  console.log(`  Maior folha ${(100 * Math.max(...folhas)).toFixed(0)}%, folha média ${(100 * media(folhas)).toFixed(0)}%, caixas negativos ${mundo.times.filter((t) => c.mercado.caixa[t.id]! < 0).length}, times com posição vazia ${semTitular}`)
  c = virarAno(c)
}

console.log('\nEtapas vencidas pelo time de maior over no dia em que a etapa começou')
for (const l of ligas) {
  const daLiga = etapas.filter((e) => e.ligaId === l.id)
  const siglas = new Map<string, number>()
  for (const e of daLiga) siglas.set(time.get(e.campeao)!.sigla, (siglas.get(time.get(e.campeao)!.sigla) ?? 0) + 1)
  console.log(`  ${l.nome}: ${((100 * daLiga.filter((e) => e.favorito === e.campeao).length) / daLiga.length).toFixed(0)}% | ${[...siglas].sort((a, b) => b[1] - a[1]).map(([s, q]) => `${s} ${q}`).join(', ')}`)
}
console.log('\nTorneios vencidos por liga')
for (const x of mundo.competicoes.filter((y) => !y.ligaId)) {
  console.log(`  ${x.nome}: ${ligas.map((l) => `${l.nome} ${torneios.filter((t) => t.id === x.id && t.ligaId === l.id).length}`).join(', ')}`)
}

const conferir = (nome: string, valor: string, dentro: boolean, meta: string) => console.log(`  ${dentro ? 'ok  ' : 'FORA'} ${nome}: ${valor} (meta: ${meta})`)
console.log('\nMetas')
const mudanca = medidas.map((m) => m.over - medidas[0]!.over).reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m))
conferir('maior mudança do over médio desde o ano 1', mudanca.toFixed(1), Math.abs(mudanca) <= 3, 'até 3 pontos')
const energia = media(medidas.map((m) => m.energia))
conferir('energia média na fase regular', `${pontos([energia])}%`, energia >= -0.03 && energia <= -0.005, 'de -3% a -0,5%')
for (const l of ligas) {
  const { forma, moral } = estadosDoMelhor.get(l.id)!
  conferir(`melhor time da ${l.nome}`, `forma ${pontos(forma)}%, moral ${pontos(moral)}%`, media(forma) < 0.015 && media(moral) < 0.015, 'abaixo de 1,5%')
}
const maiorMudanca = (v: number[]) => v.map((x) => x - v[0]!).reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m))
const entre = (v: number[], de: number, ate: number) => v.every((x) => x >= de && x <= ate)
const extremos = (v: number[], casas = 0) => `${Math.min(...v).toFixed(casas)} a ${Math.max(...v).toFixed(casas)}`
const distancia = maiorMudanca(medidas.map((m) => m.distancia))
conferir('mudança da distância entre a liga mais forte e a mais fraca', distancia.toFixed(1), Math.abs(distancia) <= 3, 'até 3 pontos')
const idades = medidas.map((m) => m.idade)
conferir('idade média dos titulares', extremos(idades, 1), entre(idades, 20, 25), 'de 20 a 25 anos')
// No primeiro ano, ninguém está há um ano sem time.
const aposentadorias = medidas.slice(1).map((m) => m.aposentados)
if (aposentadorias.length > 0) conferir('aposentadorias por ano, do segundo em diante', extremos(aposentadorias), entre(aposentadorias, 20, 70), 'de 20 a 70')
const transferidos = medidas.map((m) => m.transferencias)
conferir('transferências por ano no tier 1', extremos(transferidos), entre(transferidos, 30, 120), 'de 30 a 120')
if (anos >= 20) conferir('titulares formados na carreira', `${(100 * medidas.at(-1)!.formados).toFixed(0)}%`, medidas.at(-1)!.formados > 0.6, 'mais de 60%')
const quebrados = medidas.reduce((s, m) => s + m.quebrados, 0)
conferir('times com caixa negativo, folha acima do limite ou posição vazia', `${quebrados}`, quebrados === 0, 'nenhum')
conferir('save no último ano', `${medidas.at(-1)!.megabytes.toFixed(2)} MB`, medidas.at(-1)!.megabytes <= 5, 'até 5 MB')
