import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import type { Mundo } from '../src/tipos'
import type { Imagens } from '../src/ui/comum/Imagens'

const TIPOS = ['times', 'jogadores', 'campeoes'] as const
const FORMATOS = ['.webp', '.png', '.jpg', '.jpeg']
const OUTRAS_IMAGENS = ['.gif', '.svg', '.bmp', '.avif', '.tif', '.tiff', '.heic']
const LIMITE = 2 * 1024 * 1024

export interface ArquivoImagem {
  /** Caminho dentro da pasta de imagens, como times/pan.png. */
  caminho: string
  tamanho: number
  /** Muda quando o conteúdo muda, para o celular não mostrar a imagem antiga. */
  marca: string
}

/** Diz qual imagem é de quem. O que não serve vira aviso, e fica o desenho gerado. */
export function mapearImagens(arquivos: ArquivoImagem[], mundo: Mundo): { imagens: Imagens; avisos: string[] } {
  const imagens: Imagens = { times: {}, jogadores: {}, campeoes: {} }
  const avisos: string[] = []
  for (const { caminho, tamanho, marca } of arquivos) {
    const tipo = TIPOS.find((t) => t === dirname(caminho))
    const formato = extname(caminho).toLowerCase()
    if (!tipo || ![...FORMATOS, ...OUTRAS_IMAGENS].includes(formato)) continue
    const id = basename(caminho, extname(caminho))
    // A staff usa a mesma pasta e o mesmo desenho dos jogadores.
    const donos: { id: string }[] = tipo === 'jogadores' ? [...mundo.jogadores, ...mundo.staff] : mundo[tipo]
    if (!donos.some((x) => x.id === id)) avisos.push(`${caminho}: não existe "${id}" em ${tipo}.csv.`)
    else if (!FORMATOS.includes(formato)) avisos.push(`${caminho}: use .webp, .png ou .jpg em vez de ${formato}.`)
    else if (tamanho > LIMITE) avisos.push(`${caminho}: passa de 2 MB.`)
    else if (Object.hasOwn(imagens[tipo], id)) avisos.push(`${caminho}: há mais de uma imagem para "${id}". Esta foi ignorada.`)
    else imagens[tipo][id] = `imagens/${tipo}/${encodeURIComponent(basename(caminho))}?v=${marca}`
  }
  return { imagens, avisos }
}

/** Copia as imagens do pack para onde o app as encontra. */
export function copiarImagens(pasta: string, destino: string, mundo: Mundo) {
  const arquivos = TIPOS.flatMap((tipo) => (existsSync(join(pasta, tipo)) ? readdirSync(join(pasta, tipo)).sort() : []).map((nome) => `${tipo}/${nome}`))
    .filter((c) => statSync(join(pasta, c)).isFile())
    .map((caminho) => {
      const dados = readFileSync(join(pasta, caminho))
      return { caminho, tamanho: dados.length, marca: createHash('sha1').update(dados).digest('hex').slice(0, 8) }
    })
  const resultado = mapearImagens(arquivos, mundo)
  rmSync(destino, { recursive: true, force: true })
  for (const tipo of TIPOS) {
    for (const url of Object.values(resultado.imagens[tipo])) {
      const nome = decodeURIComponent(basename(url.split('?')[0]!))
      mkdirSync(join(destino, tipo), { recursive: true })
      cpSync(join(pasta, tipo, nome), join(destino, tipo, nome))
    }
  }
  return resultado
}
