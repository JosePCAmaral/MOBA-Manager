import { useSyncExternalStore } from 'react'

/** A mesma condição que mostra o aviso "Vire o celular" em base.css. */
const emPe = () => window.matchMedia?.('(orientation: portrait) and (max-width: 600px)')

const ouvir = (avisar: () => void) => {
  const consulta = emPe()
  document.addEventListener('visibilitychange', avisar)
  consulta?.addEventListener('change', avisar)
  return () => {
    document.removeEventListener('visibilitychange', avisar)
    consulta?.removeEventListener('change', avisar)
  }
}

/** Falso com o jogo minimizado, em outra aba ou coberto pelo aviso de virar o celular: nada deve avançar sozinho. */
export const useVisivel = () => useSyncExternalStore(ouvir, () => document.visibilityState !== 'hidden' && !emPe()?.matches)
