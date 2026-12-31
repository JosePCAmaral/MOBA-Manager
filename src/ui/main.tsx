import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import imagens from '../gerado/imagens.json'
import mundoBase from '../gerado/mundoBase.json'
import type { Mundo } from '../tipos'
import { App } from './App'
import { guardaLocal } from './armazenamento'
import { ContextoImagens } from './comum/Imagens'
import { Confronto } from './Confronto'
import { criarMotorWorker } from './motorWorker'

const mundo = mundoBase as unknown as Mundo
const semente = () => Math.random().toString(36).slice(2, 10)

window.addEventListener('hashchange', () => location.reload())
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContextoImagens value={imagens}>
      {location.hash === '#confronto' ? (
        <Confronto mundo={mundo} motor={criarMotorWorker(mundo)} />
      ) : (
        <App mundo={mundo} guarda={guardaLocal('moba:serie')} preferencias={guardaLocal('moba:preferencias')} criarSemente={semente} />
      )}
    </ContextoImagens>
  </StrictMode>,
)
