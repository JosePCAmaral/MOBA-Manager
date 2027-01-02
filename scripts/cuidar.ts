import { avancarDia, criarCarreira } from '../src/mundo/carreira'
import { virarAno } from '../src/mundo/viradaDoAno'
import { lerPack } from '../src/pack/lerPack'
import { carregarPack } from './carregarPack'
import { jogarMinhaSerie } from './jogarMinhaSerie'
import { cuidarDaBase, cuidarDoMercado, over } from './robos'

/** Quanto rende cuidar da base e do mercado, contra deixar tudo no automático. Só usa o que a tela mostra. Uso: tsx scripts/cuidar.ts [anos] [time...] */
const anos = Number(process.argv[2] ?? 5)
const mundo = lerPack(carregarPack('packs/base')).mundo!
const times = process.argv.length > 3 ? process.argv.slice(3) : ['gra', 'gig', 'bri']

const medias: number[] = []
for (const timeId of times) {
  const jogar = (cuidar: boolean) => {
    let c = criarCarreira(mundo, { id: 'cuidar', manager: 'Cuidar', timeId, semente: 'cuidar' })
    const porAno: number[] = [over(c)]
    for (let n = 0; n < anos; n++) {
      for (let semana = -1; ;) {
        if (cuidar && Math.floor(c.dia / 7) !== semana) {
          semana = Math.floor(c.dia / 7)
          c = cuidarDoMercado(cuidarDaBase(c))
        }
        const r = avancarDia(c)
        c = r.parada?.tipo === 'minhaSerie' ? jogarMinhaSerie(r.carreira) : r.carreira
        if (r.parada?.tipo === 'fimDoAno') break
      }
      porAno.push(over(c))
      c = virarAno(c)
    }
    return porAno
  }
  const [auto, cuidado] = [jogar(false), jogar(true)]
  const ganhos = cuidado.slice(1).map((x, i) => x - auto[i + 1]!)
  medias.push(ganhos.at(-1)!)
  console.log(`${timeId}: no automático ${auto.map((x) => x.toFixed(1)).join(' ')} | cuidando ${cuidado.map((x) => x.toFixed(1)).join(' ')} | ganho no fim ${ganhos.at(-1)!.toFixed(1)}`)
}
console.log(`Ganho médio depois de ${anos} anos: ${(medias.reduce((a, b) => a + b, 0) / medias.length).toFixed(1)} (meta: de 2 a 6)`)
