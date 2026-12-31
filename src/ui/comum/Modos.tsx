import { useState, type ReactNode } from 'react'
import type { ModoDraft, ModoPartida } from '../../dia/dia'
import { Folha } from './Folha'
import { Grupo } from './Grupo'

const DRAFTS: [ModoDraft, string, string][] = [['jogado', 'Escolher', 'Eu escolho'], ['simulado', 'Simular', 'Simulado']]
const PARTIDAS: [ModoPartida, string, string][] = [['jogada', 'Decidir', 'Eu decido'], ['assistida', 'Assistir', 'Só assisto'], ['direta', 'Resultado', 'Só o resultado']]
const texto = <T,>(opcoes: [T, string, string][], v: T) => opcoes.find((o) => o[0] === v)![2]

export interface ModosDoJogo { modoDraft: ModoDraft; modoPartida: ModoPartida }

/** Botão que resume como o jogo será jogado e abre a janela para mudar. */
export function Modos({ modos, mudar, children }: { modos: ModosDoJogo; mudar: (m: Partial<ModosDoJogo>) => void; children?: ReactNode }) {
  const [aberta, setAberta] = useState(false)
  return (
    <>
      <button className="resumo" aria-label="Mudar como jogar" onClick={() => setAberta(true)}>
        <span><small>Draft</small>{texto(DRAFTS, modos.modoDraft)}</span>
        <span><small>Partida</small>{texto(PARTIDAS, modos.modoPartida)}</span>
      </button>
      {aberta && (
        <Folha titulo="Como jogar" fechar={() => setAberta(false)}>
          <div className="opcoes">
            <Grupo nome="Draft" valor={modos.modoDraft} opcoes={DRAFTS} mudar={(modoDraft) => mudar({ modoDraft })} />
            <Grupo nome="Partida" valor={modos.modoPartida} opcoes={PARTIDAS} mudar={(modoPartida) => mudar({ modoPartida })} />
            {children}
          </div>
        </Folha>
      )}
    </>
  )
}
