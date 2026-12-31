import type { Guarda } from '../dia/save'

/** Um texto guardado no aparelho. Se o navegador bloquear, os métodos lançam, e quem chama decide o que fazer. */
export const guardaLocal = (chave: string): Guarda => ({
  ler: () => localStorage.getItem(chave),
  gravar: (texto) => localStorage.setItem(chave, texto),
  apagar: () => localStorage.removeItem(chave),
})
