import type { ReactNode } from 'react'
import { ESTADO } from '../../motor/constantes'
import type { Carreira } from '../../mundo/carreira'
import { podeContratar, proximaJanela } from '../../mundo/staff'
import { semanaAbsoluta } from '../../mundo/temporada'
import { FUNCOES_STAFF } from '../../tipos'
import { energiaEmTexto, NOME_ATRIBUTO, semanaPorExtenso } from '../nomes'

/** Para onde um aviso leva. */
export type Destino = 'treino' | 'elenco' | 'staff' | 'patch'
interface Aviso { destino: Destino; titulo: string; texto: string }

const MAXIMO = 3
/** Abaixo desta parte da energia, o jogador está cansado. */
const CANSADO = 0.4

const ICONES: Record<Destino, ReactNode> = {
  treino: <path d="M14 1 4 14h6l-1 9L20 9h-7Z" fill="currentColor" />,
  patch: <path d="M4 12 12 4l8 8M4 20l8-8 8 8" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />,
  staff: <path d="M12 12a5 5 0 1 1 .1 0ZM2.500 22q0-9 9.500-9t9.500 9Z" fill="currentColor" />,
  elenco: <path d="M12 3 21 13H15v8H9v-8H3Z" fill="currentColor" />,
}

/** O que merece atenção hoje, do mais importante ao menos. */
function avisosDaSemana(c: Carreira): Aviso[] {
  const { jogadores, patch, relatorio } = c.vestiario
  const avisos: Aviso[] = []

  const cansados = c.mundo.jogadores.filter((j) => j.timeId === c.timeId && 1 - jogadores[j.id]!.energia / ESTADO.energiaMinima < CANSADO)
    .sort((a, b) => jogadores[a.id]!.energia - jogadores[b.id]!.energia)
  if (cansados.length > 0) {
    avisos.push({ destino: 'treino', titulo: cansados.length === 1 ? cansados[0]!.nick : `${cansados.length} cansados`, texto: cansados.length === 1 ? `Energia ${energiaEmTexto(jogadores[cansados[0]!.id]!.energia)}` : 'Energia baixa' })
  }

  if (patch.proximo) avisos.push({ destino: 'patch', titulo: 'Novo patch', texto: semanaPorExtenso(c, patch.proximo.semana, true) })
  else if (patch.numero > 0 && patch.semana === semanaAbsoluta(c)) avisos.push({ destino: 'patch', titulo: `Patch ${patch.numero}`, texto: 'Já está valendo' })

  const janela = proximaJanela(c)
  const podeTrocar = FUNCOES_STAFF.some((f) => podeContratar(c, f) === 'sim' && c.mundo.staff.some((s) => s.timeId === '' && s.funcao === f))
  if (janela?.aberta && podeTrocar) avisos.push({ destino: 'staff', titulo: 'Janela da staff', texto: `Até a semana ${janela.semana}` })

  const subiram = relatorio.filter((x) => x.para > x.de)
  const quem = [...new Set(subiram.map((x) => x.jogadorId))]
  if (subiram.length > 0) {
    const nick = c.mundo.jogadores.find((j) => j.id === quem[0])!.nick
    avisos.push({ destino: 'elenco', titulo: quem.length === 1 ? nick : `${quem.length} evoluíram`, texto: subiram.length === 1 ? `Subiu ${NOME_ATRIBUTO[subiram[0]!.atributo]}` : `Subiram ${subiram.length} atributos` })
  }
  return avisos.slice(0, MAXIMO)
}

export function Avisos({ carreira, ir }: { carreira: Carreira; ir: (d: Destino) => void }) {
  const avisos = avisosDaSemana(carreira)
  if (avisos.length === 0) return null
  return (
    <ul className="avisos-da-semana" aria-label="Avisos">
      {avisos.map((a) => (
        <li key={a.destino}>
          <button onClick={() => ir(a.destino)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONES[a.destino]}</svg>
            <span><strong>{a.titulo}</strong> <small>{a.texto}</small></span>
          </button>
        </li>
      ))}
    </ul>
  )
}
