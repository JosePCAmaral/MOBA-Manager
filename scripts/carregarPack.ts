import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ArquivosPack } from '../src/pack/lerPack'

/** Lê as planilhas e o pack.json de uma pasta. */
export function carregarPack(pasta: string): ArquivosPack {
  return Object.fromEntries(
    readdirSync(pasta)
      .filter((nome) => nome.endsWith('.csv') || nome === 'pack.json')
      .map((nome) => [nome, readFileSync(join(pasta, nome), 'utf8')]),
  )
}
