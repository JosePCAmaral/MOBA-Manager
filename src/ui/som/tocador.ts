import type { Guarda } from '../../dia/save'
import { criarBanda, DURACAO_COMPASSO, tocarEfeito, type Efeito } from './sintetizador'

export const VOLUMES = { desligada: 0, baixa: 0.35, alta: 0.8 } as const
export interface Ajustes { musica: keyof typeof VOLUMES; efeitos: boolean }
const PADRAO: Ajustes = { musica: 'baixa', efeitos: true }

export interface Som {
  ajustes(): Ajustes
  mudar(a: Partial<Ajustes>): void
  efeito(e: Efeito): void
  /** O navegador só libera o som em um toque. Chamar em cada um. */
  acordar(): void
  /** Com o jogo minimizado, nada toca. */
  visivel(sim: boolean): void
}

function ler(g: Guarda): Ajustes {
  try {
    const a = (JSON.parse(g.ler() ?? '{}') ?? {}) as Partial<Ajustes>
    return {
      musica: Object.hasOwn(VOLUMES, a.musica ?? '') ? a.musica! : PADRAO.musica,
      efeitos: typeof a.efeitos === 'boolean' ? a.efeitos : PADRAO.efeitos,
    }
  } catch {
    return PADRAO
  }
}

/** Efeitos e trilha feitos na hora, sem arquivos. Sem suporte no aparelho, o jogo segue mudo. */
export function criarSom(guarda: Guarda, criarContexto = () => new AudioContext()): Som {
  let ajustes = ler(guarda)
  let audio: { ctx: AudioContext; musica: GainNode; efeitos: GainNode; banda: ReturnType<typeof criarBanda> } | null = null
  let falhou = false
  let naTela = true
  let proximo = { n: 0, quando: 0 }

  function agendar() {
    if (!audio || !naTela || ajustes.musica === 'desligada' || audio.ctx.state !== 'running') return
    const { ctx, banda } = audio
    // Depois de uma pausa, a trilha segue do compasso em que estava.
    if (proximo.quando < ctx.currentTime) proximo.quando = ctx.currentTime + 0.05
    while (proximo.quando < ctx.currentTime + 1) {
      banda(proximo.n, proximo.quando)
      proximo = { n: proximo.n + 1, quando: proximo.quando + DURACAO_COMPASSO }
    }
  }
  const volumeDaMusica = () => audio?.musica.gain.setTargetAtTime(VOLUMES[ajustes.musica], audio.ctx.currentTime, 0.15)

  function abrir() {
    if (audio || falhou) return
    try {
      const ctx = criarContexto()
      const limite = ctx.createDynamicsCompressor()
      limite.connect(ctx.destination)
      const [musica, efeitos] = [ctx.createGain(), ctx.createGain()]
      musica.gain.value = VOLUMES[ajustes.musica]
      efeitos.gain.value = 0.6
      musica.connect(limite)
      efeitos.connect(limite)
      audio = { ctx, musica, efeitos, banda: criarBanda(ctx, musica) }
      setInterval(agendar, 250)
    } catch {
      falhou = true
    }
  }

  return {
    ajustes: () => ajustes,
    mudar(a) {
      ajustes = { ...ajustes, ...a }
      volumeDaMusica()
      agendar()
      try {
        guarda.gravar(JSON.stringify(ajustes))
      } catch {
        // Só deixa de lembrar na próxima vez.
      }
    },
    acordar() {
      if (!ajustes.efeitos && ajustes.musica === 'desligada') return
      abrir()
      // No iPhone, uma ligação deixa o contexto em "interrupted".
      if (audio && audio.ctx.state !== 'running') void audio.ctx.resume().then(agendar, () => {})
    },
    efeito(e) {
      if (audio && ajustes.efeitos) tocarEfeito(audio.ctx, audio.efeitos, e, audio.ctx.currentTime)
    },
    visivel(sim) {
      naTela = sim
      if (!audio) return
      if (sim) void audio.ctx.resume().then(agendar, () => {})
      else void audio.ctx.suspend().catch(() => {})
    },
  }
}
