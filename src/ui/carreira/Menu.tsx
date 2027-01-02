import { useState, type ReactNode } from 'react'
import { Folha } from '../comum/Folha'
import { SetaVoltar } from '../comum/Voltar'
import { AjustesDeSom } from '../som/ComSom'

const ABAS = {
  'Início': <path d="M3 11.500 12 4l9 7.500V20h-6v-5H9v5H3Z" fill="currentColor" />,
  Time: <path d="M8 11a3.500 3.500 0 1 1 .1 0ZM17 11a3 3 0 1 1 .1 0ZM1.500 20q0-7 6.500-7t6.500 7ZM16 20q0-4-2-6 1.500-1 3-1 5.500 0 5.500 7Z" fill="currentColor" />,
  Base: <path d="M10.500 21v-7Q3 14 3 6q7.500 0 9 5.500Q13 4 21 3q.5 10-7.500 10v8Z" fill="currentColor" />,
  Mercado: <path d="M3 8h12V4l6 6-6 6v-4H3ZM21 20H9v2.500L4 18l5-4.500V16h12Z" fill="currentColor" />,
  'Finanças': <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 4v1.200q2.800.5 3 3.300h-2.400q-.2-1.300-1.700-1.300-1.600 0-1.600 1.100 0 .9 2 1.300 4 .8 4 3.400 0 2.400-3.300 2.900V19h-2v-1.100q-3.100-.5-3.300-3.600h2.400q.2 1.600 2 1.600 1.800 0 1.800-1.200 0-.9-2.100-1.300-3.900-.8-3.900-3.300 0-2.300 3.100-2.900V6Z" fill="currentColor" fillRule="evenodd" />,
  Mundo: <><circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" strokeWidth="2.200" /><path d="M3.500 12h17M12 3.500q-7.500 8.500 0 17 7.500-8.500 0-17" fill="none" stroke="currentColor" strokeWidth="2" /></>,
} satisfies Record<string, ReactNode>
export type AbaDaCarreira = keyof typeof ABAS

/** Barra lateral da carreira. Mostra só as abas que já funcionam. */
export function Menu({ aba, mudar, sair }: { aba: AbaDaCarreira; mudar: (a: AbaDaCarreira) => void; sair: () => void }) {
  const [opcoes, setOpcoes] = useState(false)
  return (
    <nav className="menu" aria-label="Menu da carreira">
      {(Object.keys(ABAS) as AbaDaCarreira[]).map((x) => (
        <button key={x} aria-current={x === aba ? 'page' : undefined} onClick={() => mudar(x)}><svg viewBox="0 0 24 24" aria-hidden="true">{ABAS[x]}</svg>{x}</button>
      ))}
      <button className="opcoes-do-menu" onClick={() => setOpcoes(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /></svg>Opções</button>
      {opcoes && (
        <Folha titulo="Opções" botao="Fechar" fechar={() => setOpcoes(false)}>
          <AjustesDeSom />
          <button className="sair sair-da-carreira" aria-label="Sair da carreira" onClick={sair}><SetaVoltar />Sair da carreira</button>
        </Folha>
      )}
    </nav>
  )
}
