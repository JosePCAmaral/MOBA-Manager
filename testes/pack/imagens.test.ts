import { expect, it } from 'vitest'
import { mapearImagens } from '../../scripts/imagens'
import { criarMundoTeste } from '../fabricas'

const mundo = criarMundoTeste()
const [time, jogador, campeao] = [mundo.times[0]!.id, mundo.jogadores[0]!.id, mundo.campeoes[0]!.id]
const arq = (caminho: string, tamanho = 1000) => ({ caminho, tamanho, marca: 'abc' })

it('liga cada arquivo ao time, jogador ou campeão com aquele id', () => {
  const { imagens, avisos } = mapearImagens([arq(`times/${time}.png`), arq(`jogadores/${jogador}.WEBP`), arq(`campeoes/${campeao}.jpg`)], mundo)
  expect(avisos).toEqual([])
  expect(imagens).toEqual({
    times: { [time]: `imagens/times/${time}.png?v=abc` },
    jogadores: { [jogador]: `imagens/jogadores/${jogador}.WEBP?v=abc` },
    campeoes: { [campeao]: `imagens/campeoes/${campeao}.jpg?v=abc` },
  })
})

it('avisa sobre id que não existe, formato errado, arquivo grande e repetido, sem parar', () => {
  const { imagens, avisos } = mapearImagens(
    [arq('times/nao-existe.png'), arq(`times/${time}.gif`), arq(`jogadores/${jogador}.png`, 3_000_000), arq(`campeoes/${campeao}.png`), arq(`campeoes/${campeao}.webp`)],
    mundo,
  )
  expect(avisos).toHaveLength(4)
  expect(avisos.join('\n')).toMatch(/nao-existe[\s\S]*gif[\s\S]*2 MB[\s\S]*mais de uma/)
  expect(imagens.times).toEqual({})
  expect(imagens.jogadores).toEqual({})
  expect(Object.keys(imagens.campeoes)).toEqual([campeao])
})

it('ignora arquivos que não são imagens de nenhuma das pastas', () => {
  const { imagens, avisos } = mapearImagens([arq('LEIA-ME.md'), arq('times/Thumbs.db'), arq('times/.DS_Store')], mundo)
  expect(avisos).toEqual([])
  expect(imagens).toEqual({ times: {}, jogadores: {}, campeoes: {} })
})
