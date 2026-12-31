// Antes de tudo: os estilos de cada tela mudam o que está nela.
import './base.css'
import { useState, type ReactNode } from 'react'
import type { Guarda } from '../dia/save'
import type { Abertura, Carreiras } from '../save/carreiras'
import type { Mundo } from '../tipos'
import { Amistoso } from './Amistoso'
import { Entrada } from './carreira/Entrada'
import { NovaCarreira } from './carreira/NovaCarreira'
import { TelaCarreira } from './carreira/TelaCarreira'
import type { Avancador } from './carreiraWorker'
import { ToqueSeguro } from './comum/ToqueSeguro'
import { VireOCelular } from './comum/VireOCelular'
import { ComSom } from './som/ComSom'
import type { Som } from './som/tocador'

export interface AppProps {
  mundo: Mundo
  carreiras: Carreiras
  avancador: Avancador
  /** A série do amistoso em andamento. */
  guarda: Guarda
  /** As escolhas da última vez. */
  preferencias: Guarda
  criarSemente: () => string
  /** Nulo deixa o jogo mudo e sem o botão. */
  som?: Som | null
  /** Aviso mostrado só fora do jogo, para não cobri-lo. */
  faixa?: ReactNode
  /** Quanto tempo, em ms, um botão recém-aparecido ignora toques. */
  esperaToque?: number
}

type Tela =
  | { tipo: 'entrada' }
  | { tipo: 'amistoso' }
  | { tipo: 'nova'; vaga: number }
  | { tipo: 'carreira'; vaga: number; aberta: Extract<Abertura, { ok: true }> }

export function App({ mundo, carreiras, avancador, guarda, preferencias, criarSemente, som = null, faixa, esperaToque }: AppProps) {
  const [tela, setTela] = useState<Tela>({ tipo: 'entrada' })
  const voltar = () => setTela({ tipo: 'entrada' })
  return (
    <ComSom som={som}><ToqueSeguro espera={esperaToque}>
      {tela.tipo === 'entrada' && (
        <>
          <Entrada
            carreiras={carreiras} amistoso={() => setTela({ tipo: 'amistoso' })} nova={(vaga) => setTela({ tipo: 'nova', vaga })}
            abrir={(vaga, aberta) => setTela({ tipo: 'carreira', vaga, aberta })}
          />
          {faixa}
        </>
      )}
      {tela.tipo === 'amistoso' && (
        <Amistoso mundo={mundo} guarda={guarda} preferencias={preferencias} criarSemente={criarSemente} faixa={faixa} voltar={voltar} />
      )}
      {tela.tipo === 'nova' && (
        <NovaCarreira
          mundo={mundo} vaga={tela.vaga} carreiras={carreiras} criarSemente={criarSemente} voltar={voltar}
          criada={(carreira) => setTela({ tipo: 'carreira', vaga: tela.vaga, aberta: { ok: true, carreira, serie: null, aviso: null } })}
        />
      )}
      {tela.tipo === 'carreira' && (
        <TelaCarreira vaga={tela.vaga} aberta={tela.aberta} carreiras={carreiras} avancador={avancador} preferencias={preferencias} sair={voltar} />
      )}
      <VireOCelular />
    </ToqueSeguro></ComSom>
  )
}
