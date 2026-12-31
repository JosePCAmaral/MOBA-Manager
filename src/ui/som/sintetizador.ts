import { BPM, compasso, TEMPOS, type Nota } from './musica'

/** Forma da onda, volume, ataque (s) e corte do filtro (Hz) de cada voz. */
const VOZES: Record<Exclude<Nota['voz'], 'chimbal' | 'bumbo'>, { onda: OscillatorType; volume: number; ataque: number; corte: number }> = {
  fundo: { onda: 'sawtooth', volume: 0.05, ataque: 0.5, corte: 700 },
  baixo: { onda: 'triangle', volume: 0.24, ataque: 0.01, corte: 500 },
  arpejo: { onda: 'triangle', volume: 0.07, ataque: 0.005, corte: 2600 },
  melodia: { onda: 'square', volume: 0.05, ataque: 0.02, corte: 1500 },
}

export type Efeito = 'toque' | 'principal' | 'voltar' | 'escolha'
/** Notas curtas em sequência: [início em s, Hz inicial, Hz final, duração em s]. */
const EFEITOS: Record<Efeito, { onda: OscillatorType; volume: number; notas: [number, number, number, number][] }> = {
  toque: { onda: 'triangle', volume: 0.35, notas: [[0, 520, 380, 0.06]] },
  escolha: { onda: 'triangle', volume: 0.3, notas: [[0, 660, 760, 0.07]] },
  voltar: { onda: 'triangle', volume: 0.32, notas: [[0, 420, 260, 0.09]] },
  principal: { onda: 'triangle', volume: 0.38, notas: [[0, 523, 523, 0.09], [0.07, 784, 784, 0.18]] },
}

const SILENCIO = 0.0001

function voz(ctx: BaseAudioContext, saida: AudioNode, o: { onda: OscillatorType; de: number; ate: number; inicio: number; dura: number; ataque: number; volume: number }) {
  const osc = ctx.createOscillator()
  const ganho = ctx.createGain()
  osc.type = o.onda
  osc.frequency.setValueAtTime(o.de, o.inicio)
  if (o.ate !== o.de) osc.frequency.exponentialRampToValueAtTime(o.ate, o.inicio + o.dura)
  ganho.gain.setValueAtTime(SILENCIO, o.inicio)
  ganho.gain.exponentialRampToValueAtTime(o.volume, o.inicio + o.ataque)
  ganho.gain.exponentialRampToValueAtTime(SILENCIO, o.inicio + o.dura)
  osc.connect(ganho).connect(saida)
  osc.start(o.inicio)
  osc.stop(o.inicio + o.dura + 0.02)
}

export function tocarEfeito(ctx: BaseAudioContext, saida: AudioNode, efeito: Efeito, quando: number) {
  const { onda, volume, notas } = EFEITOS[efeito]
  for (const [atraso, de, ate, dura] of notas) voz(ctx, saida, { onda, de, ate, inicio: quando + atraso, dura, ataque: 0.004, volume })
}

export const DURACAO_COMPASSO = (60 / BPM) * TEMPOS

/** Agenda um compasso da trilha. Os filtros são criados uma vez por saída. */
export function criarBanda(ctx: BaseAudioContext, saida: AudioNode) {
  const filtro = (tipo: BiquadFilterType, corte: number) => {
    const f = ctx.createBiquadFilter()
    f.type = tipo
    f.frequency.value = corte
    f.connect(saida)
    return f
  }
  const filtros = { fundo: filtro('lowpass', VOZES.fundo.corte), baixo: filtro('lowpass', VOZES.baixo.corte), arpejo: filtro('lowpass', VOZES.arpejo.corte), melodia: filtro('lowpass', VOZES.melodia.corte) }
  return (n: number, inicio: number) => {
    const tempo = 60 / BPM
    for (const x of compasso(n)) {
      const quando = inicio + x.quando * tempo
      const dura = x.dura * tempo
      if (x.voz === 'bumbo') voz(ctx, saida, { onda: 'sine', de: x.hz * 2.4, ate: x.hz * 0.8, inicio: quando, dura, ataque: 0.004, volume: 0.3 })
      else if (x.voz === 'chimbal') voz(ctx, saida, { onda: 'square', de: x.hz, ate: x.hz * 1.3, inicio: quando, dura, ataque: 0.002, volume: 0.012 })
      else {
        const { onda, volume, ataque } = VOZES[x.voz]
        voz(ctx, filtros[x.voz], { onda, de: x.hz, ate: x.hz, inicio: quando, dura, ataque, volume })
      }
    }
  }
}
