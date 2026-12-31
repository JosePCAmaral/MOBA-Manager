import '@fontsource/saira/latin-400.css'
import '@fontsource/saira/latin-600.css'
import '@fontsource/saira-condensed/latin-600.css'
import '@fontsource/saira-condensed/latin-800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import mundoBase from '../gerado/mundoBase.json'
import type { Mundo } from '../tipos'
import { App } from './App'
import { guardaLocal } from './armazenamento'
import { Confronto } from './Confronto'
import { criarMotorWorker } from './motorWorker'

const mundo = mundoBase as unknown as Mundo
const semente = () => Math.random().toString(36).slice(2, 10)

window.addEventListener('hashchange', () => location.reload())
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.hash === '#confronto' ? (
      <Confronto mundo={mundo} motor={criarMotorWorker(mundo)} />
    ) : (
      <App mundo={mundo} guarda={guardaLocal('moba:serie')} preferencias={guardaLocal('moba:preferencias')} criarSemente={semente} />
    )}
  </StrictMode>,
)
