// Transforma as planilhas de packs/base no arquivo que o app carrega.
import { mkdirSync, writeFileSync } from 'node:fs'
import { lerPack } from '../src/pack/lerPack'
import { carregarPack } from './carregarPack'

const pasta = process.argv[2] ?? 'packs/base'
const { mundo, problemas } = lerPack(carregarPack(pasta))
for (const p of problemas) {
  const lugar = [p.arquivo, p.linha && `linha ${p.linha}`, p.coluna && `coluna ${p.coluna}`].filter(Boolean).join(', ')
  console.log(`${p.nivel === 'erro' ? 'ERRO' : 'Aviso'}: ${lugar}: ${p.mensagem}`)
}
if (!mundo) {
  console.error(`O pack "${pasta}" tem erros e não foi gerado.`)
  process.exit(1)
}
mkdirSync('src/gerado', { recursive: true })
writeFileSync('src/gerado/mundoBase.json', JSON.stringify(mundo))
console.log(`Pack gerado: ${mundo.times.length} times, ${mundo.jogadores.length} jogadores, ${mundo.campeoes.length} campeões.`)
