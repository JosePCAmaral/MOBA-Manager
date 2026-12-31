import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import imagens from '../gerado/imagens.json'
import mundoBase from '../gerado/mundoBase.json'
import { criarCarreiras } from '../save/carreiras'
import type { Mundo } from '../tipos'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { App } from './App'
import { guardaLocal } from './armazenamento'
import { Atualizacao } from './comum/Atualizacao'
import { criarAvancador } from './carreiraWorker'
import { ContextoImagens } from './comum/Imagens'
import { Confronto } from './Confronto'
import { criarMotorWorker } from './motorWorker'
import { criarSom } from './som/tocador'

const mundo = mundoBase as unknown as Mundo
const carreiras = criarCarreiras()
const avancador = criarAvancador()
const som = criarSom(guardaLocal('moba:som'))
const semente = () => Math.random().toString(36).slice(2, 10)

/** Guarda o jogo no aparelho e procura versão nova ao abrir e ao voltar para ele. */
function VersaoNova() {
  const { needRefresh: [nova], updateServiceWorker } = useRegisterSW({
    onRegisteredSW: (_url, registro) => {
      document.addEventListener('visibilitychange', () => {
        // Sem internet a procura falha, e o jogo segue com a versão guardada.
        if (document.visibilityState === 'visible') registro?.update().catch(() => {})
      })
    },
  })
  return <Atualizacao nova={nova} atualizar={() => void updateServiceWorker()} />
}

window.addEventListener('hashchange', () => location.reload())
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContextoImagens value={imagens}>
      {location.hash === '#confronto' ? (
        <Confronto mundo={mundo} motor={criarMotorWorker(mundo)} />
      ) : (
        <App mundo={mundo} carreiras={carreiras} avancador={avancador} guarda={guardaLocal('moba:serie')} preferencias={guardaLocal('moba:preferencias')} criarSemente={semente} som={som} faixa={<VersaoNova />} />
      )}
    </ContextoImagens>
  </StrictMode>,
)
