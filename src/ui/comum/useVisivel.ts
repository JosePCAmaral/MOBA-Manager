import { useSyncExternalStore } from 'react'

const ouvir = (avisar: () => void) => {
  document.addEventListener('visibilitychange', avisar)
  return () => document.removeEventListener('visibilitychange', avisar)
}

/** Falso enquanto o jogo está minimizado ou em outra aba: nada deve avançar sozinho. */
export const useVisivel = () => useSyncExternalStore(ouvir, () => document.visibilityState !== 'hidden')
