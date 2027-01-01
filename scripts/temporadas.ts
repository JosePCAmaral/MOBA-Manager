import { gzipSync } from 'node:zlib'
import { escalarTitulares } from '../src/motor/escalar'
import { calcularOver } from '../src/motor/jogador'
import { ligaTemJogos } from '../src/mundo/consultas'
import { simularSerie } from '../src/mundo/simularSerie'
import { criarTemporada, diasDoAno, jogarDia, type Temporada } from '../src/mundo/temporada'
import { lerPack } from '../src/pack/lerPack'
import { carregarPack } from './carregarPack'

/** Uso: npm run temporadas -- [anos] [semente] */
const anos = Number(process.argv[2] ?? 5)
const semente = process.argv[3] ?? 'temporadas'
if (!Number.isInteger(anos) || anos < 1) throw new Error('A quantidade de anos precisa ser um número inteiro a partir de 1.')

const { mundo, problemas } = lerPack(carregarPack('packs/base'))
if (!mundo) throw new Error(problemas.map((p) => JSON.stringify(p)).join('\n'))

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const over = new Map(mundo.times.map((t) => [t.id, media(Object.values(escalarTitulares(mundo, t.id).jogadores).map((j) => calcularOver(j)))]))
const time = new Map(mundo.times.map((t) => [t.id, t]))
const porOver = (liga: string) => mundo.times.filter((t) => t.ligaId === liga).map((t) => t.id).sort((a, b) => over.get(b)! - over.get(a)!)

const feitas: Temporada[] = []
for (let n = 1; n <= anos; n++) {
  const inicio = performance.now()
  let t = criarTemporada(mundo, n, `${semente}:${n}`, feitas.slice(-2))
  for (let dia = 0; dia < diasDoAno(mundo); dia++) t = jogarDia(mundo, t, dia, simularSerie)
  const segundos = (performance.now() - inicio) / 1000
  feitas.push(t)
  const series = Object.values(t.competicoes).flatMap((c) => c.fases.flatMap((f) => f.series))
  const jogos = series.reduce((s, x) => s + x.resultado!.jogos.length, 0)
  const json = JSON.stringify(t)
  console.log(`\nAno ${n}: ${series.length} séries, ${jogos} jogos, ${segundos.toFixed(1)} s, ${(json.length / 1e6).toFixed(2)} MB (${(gzipSync(json).length / 1e6).toFixed(2)} MB comprimido)`)
  for (const c of mundo.competicoes) {
    const [campeao, vice] = t.competicoes[c.id]!.classificacao!
    console.log(`  ${c.nome.padEnd(34)} ${time.get(campeao!)!.nome} (vice: ${time.get(vice!)!.nome})`)
  }
}

console.log('\nEtapas vencidas, na ordem do over de cada time da liga')
const ligasComJogos = mundo.ligas.filter((l) => ligaTemJogos(mundo, l.id))
for (const l of ligasComJogos) {
  const etapas = mundo.competicoes.filter((c) => c.ligaId === l.id)
  const campeoes = feitas.flatMap((t) => etapas.map((c) => t.competicoes[c.id]!.classificacao![0]!))
  const partes = porOver(l.id).map((id) => ({ id, n: campeoes.filter((x) => x === id).length }))
  console.log(`  ${l.nome}: melhor over ${((100 * partes[0]!.n) / campeoes.length).toFixed(0)}% | ${partes.map(({ id, n }) => `${time.get(id)!.sigla} ${over.get(id)!.toFixed(1)}: ${n}`).join(', ')}`)
}
console.log('\nTorneios vencidos por liga')
for (const c of mundo.competicoes.filter((x) => !x.ligaId)) {
  const ligas = feitas.map((t) => time.get(t.competicoes[c.id]!.classificacao![0]!)!.ligaId)
  console.log(`  ${c.nome}: ${ligasComJogos.map((l) => `${l.nome} ${ligas.filter((x) => x === l.id).length}`).join(', ')}`)
}
