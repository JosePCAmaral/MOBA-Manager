import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Folha } from '../comum/Folha'
import { Grupo } from '../comum/Grupo'
import type { Efeito } from './sintetizador'
import type { Ajustes, Som } from './tocador'

const Contexto = createContext<Som | null>(null)

/** O som de cada toque: os botões principais e os de voltar têm o seu. */
function efeitoDe(alvo: Element): Efeito | null {
  if (alvo.matches('input[type=radio], input[type=checkbox]')) return 'escolha'
  const b = alvo.closest('button')
  if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return null
  if (b.matches('.principal')) return 'principal'
  return b.matches('.voltar, .sair') ? 'voltar' : 'toque'
}

/** Dá som aos toques do jogo inteiro. Os toques que o ToqueSeguro ignora não chegam aqui, e ficam mudos. */
export function ComSom({ som, children }: { som: Som | null; children: ReactNode }) {
  useEffect(() => {
    if (!som) return
    const toque = (e: MouseEvent) => {
      som.acordar()
      const efeito = e.target instanceof Element ? efeitoDe(e.target) : null
      if (efeito) som.efeito(efeito)
    }
    const visivel = () => som.visivel(document.visibilityState !== 'hidden')
    document.addEventListener('click', toque)
    document.addEventListener('visibilitychange', visivel)
    return () => {
      document.removeEventListener('click', toque)
      document.removeEventListener('visibilitychange', visivel)
    }
  }, [som])
  return <Contexto value={som}>{children}</Contexto>
}

const AltoFalante = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9Z" fill="currentColor" /><path d="M16 8.500q3 3.500 0 7M18.500 6q5 6 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
const Nota = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h8v4h-5v10.500a3.800 3.800 0 1 1-3-3.700Z" fill="currentColor" /></svg>
const Toque = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 9a5 5 0 1 1 9.500 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M8.700 8a1.600 1.600 0 0 1 3.200 0v5l5.600 1.200q1.500.4 1.300 2l-.8 5.300H10.500L5.500 16.500l1.200-1.200 2 .7Z" fill="currentColor" /></svg>

/** Os ajustes de som. Nada em um aparelho sem som. */
export function AjustesDeSom({ comIcones = false }: { comIcones?: boolean }) {
  const som = useContext(Contexto)
  const [ajustes, setAjustes] = useState<Ajustes | null>(null)
  if (!som) return null
  const a = ajustes ?? som.ajustes()
  const mudar = (x: Partial<Ajustes>) => {
    som.mudar(x)
    setAjustes(som.ajustes())
  }
  return (
    <div className="opcoes">
      <Grupo nome="Música" icone={comIcones && <Nota />} valor={a.musica} opcoes={[['desligada', 'Desligada'], ['baixa', 'Baixa'], ['alta', 'Alta']]} mudar={(musica) => mudar({ musica })} />
      <Grupo nome="Sons dos botões" icone={comIcones && <Toque />} valor={a.efeitos ? 'sim' : 'nao'} opcoes={[['nao', 'Desligados'], ['sim', 'Ligados']]} mudar={(x) => mudar({ efeitos: x === 'sim' })} />
    </div>
  )
}

/** Botão que abre os ajustes de som. */
export function BotaoSom() {
  const som = useContext(Contexto)
  const [aberto, setAberto] = useState(false)
  if (!som) return null
  return (
    <>
      <button className="botao-som" onClick={() => setAberto(true)}>
        <AltoFalante />
        Som
      </button>
      {aberto && (
        <Folha
          titulo="Som" explicacao="Áudio da arena e efeitos de interface" icone={<span className="icone-da-folha"><AltoFalante /></span>} fechar={() => setAberto(false)}
          botao={<><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /></svg>Pronto</>}
        >
          <AjustesDeSom comIcones />
        </Folha>
      )}
    </>
  )
}
