import { useCallback, useEffect, useState } from 'react'

/** Tempo real de um minuto de jogo em 1x. */
export const MS_POR_MINUTO = 5500
/** Um quadro atrasado não pode virar um salto. */
const QUADRO_MAXIMO = 250

/** O tempo da partida, em minutos, andando até `fim`. Quando `fim` avança, volta a andar. */
export function useReproducao({ inicio, fim, velocidade, pausado }: { inicio: number; fim: number; velocidade: number; pausado: boolean }) {
  const [tempo, setTempo] = useState(inicio)
  const correndo = !pausado && tempo < fim
  useEffect(() => {
    if (!correndo) return
    let antes: number | null = null
    let id = requestAnimationFrame(function quadro(agora) {
      if (antes !== null) {
        const passou = Math.min(agora - antes, QUADRO_MAXIMO)
        setTempo((t) => Math.min(fim, t + (passou * velocidade) / MS_POR_MINUTO))
      }
      antes = agora
      id = requestAnimationFrame(quadro)
    })
    return () => cancelAnimationFrame(id)
  }, [correndo, fim, velocidade])
  const pular = useCallback(() => setTempo(fim), [fim])
  return { tempo, pular }
}
