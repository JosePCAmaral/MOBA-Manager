import { SetaVoltar } from '../comum/Voltar'

/** Barra lateral da carreira. Mostra só as abas que já funcionam. */
export function Menu({ sair }: { sair: () => void }) {
  return (
    <nav className="menu" aria-label="Menu da carreira">
      <button aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.500 12 4l9 7.500V20h-6v-5H9v5H3Z" fill="currentColor" /></svg>Início</button>
      <button className="sair" aria-label="Sair da carreira" onClick={sair}><SetaVoltar />Sair</button>
    </nav>
  )
}
