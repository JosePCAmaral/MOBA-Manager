import '@fontsource/saira/latin-400.css'
import '@fontsource/saira/latin-600.css'
import '@fontsource/saira-condensed/latin-600.css'
import '@fontsource/saira-condensed/latin-800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import mundoBase from '../gerado/mundoBase.json'
import type { Mundo } from '../tipos'
import { Confronto } from './Confronto'
import './confronto.css'
import { criarMotorWorker } from './motorWorker'

const mundo = mundoBase as unknown as Mundo
const motor = criarMotorWorker(mundo)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Confronto mundo={mundo} motor={motor} />
  </StrictMode>,
)
