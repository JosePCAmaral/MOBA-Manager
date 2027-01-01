import { useMemo, useState, type ReactNode } from 'react'
import { visaoDaBase } from '../../mundo/competicoesDaBase'
import { etapaAtual, etapasDaLiga } from '../../mundo/consultas'
import type { CategoriaBase } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { Palco } from '../comum/Palco'
import { TelaCompeticao } from '../mundo/Competicao'
import '../mundo/mundo.css'
import type { PropsDoTime } from '../time/Time'
import '../time/time.css'
import './base.css'
import { Categoria } from './Categoria'
import { SoloQ } from './SoloQ'

export const SEM_COMPETICOES = 'Esta carreira não tem competições da base. Os jovens só treinam e jogam a soloQ.'
const ABAS = ['SoloQ', 'Academy', 'Trainee', 'Competição'] as const
export type AbaDaBase = (typeof ABAS)[number]

/** Os jovens: a soloQ da região, as minhas categorias e o que elas disputam. */
export function TelaBase({ menu, inicial = 'SoloQ', ...p }: PropsDoTime & { menu: ReactNode; inicial?: AbaDaBase }) {
  const [aba, setAba] = useState<AbaDaBase>(inicial)
  const time = p.carreira.mundo.times.find((t) => t.id === p.carreira.timeId)!
  return (
    <main className="tela clube">
      <Palco />
      {menu}
      <header>
        <Escudo time={time} />
        <h1>Base</h1>
        <div role="tablist" aria-label="Base">
          {ABAS.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}</button>)}
        </div>
      </header>
      <section role="tabpanel" aria-label={aba}>
        {!p.carreira.base ? <p className="vazio-da-base">Seu time não tem categorias de base.</p>
          : aba === 'SoloQ' ? <SoloQ {...p} />
          : aba === 'Competição' ? <CompeticaoDaBase {...p} />
          : <Categoria key={aba} {...p} categoria={aba === 'Academy' ? 'academy' : 'trainee'} />}
      </section>
    </main>
  )
}

/** O que a minha liga disputa em cada categoria, com as telas do Mundo. */
function CompeticaoDaBase({ carreira: c }: PropsDoTime) {
  const { ligaId } = c.mundo.times.find((t) => t.id === c.timeId)!
  const visoes = useMemo(() => ({ academy: visaoDaBase(c, 'academy'), trainee: visaoDaBase(c, 'trainee') }), [c])
  const [categoria, setCategoria] = useState<CategoriaBase>('academy')
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const visao = visoes[categoria]
  const etapas = etapasDaLiga(visao.mundo, ligaId)
  const competicao = etapas.find((x) => x.id === escolhida) ?? (etapas.length > 0 ? etapaAtual(visao.mundo, ligaId, c.dia) : null)
  const categorias = <Grupo nome="Categoria" valor={categoria} opcoes={[['academy', 'Academy'], ['trainee', 'Trainee']]} mudar={(x) => { setCategoria(x); setEscolhida(null) }} />
  if (!competicao) return <div className="sem-competicao">{categorias}<p className="vazio-da-base">{c.mundo.competicoesDaBase.length === 0 ? SEM_COMPETICOES : 'Esta categoria não tem competição neste ano.'}</p></div>
  return (
    <div className="competicao-da-base">
      <TelaCompeticao key={competicao.id} carreira={visao} competicao={competicao} titulo={competicao.nome}>
        {categorias}
        {etapas.length > 1 && (
          <div className="etapas" role="group" aria-label="Etapa">
            {etapas.map((x, i) => <button key={x.id} aria-label={`${i + 1}ª etapa`} aria-pressed={x.id === competicao.id} onClick={() => setEscolhida(x.id)}>{i + 1}ª</button>)}
          </div>
        )}
      </TelaCompeticao>
    </div>
  )
}
