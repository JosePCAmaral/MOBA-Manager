import { useState } from 'react'
import { escalarTitulares } from '../../motor/escalar'
import { calcularOver } from '../../motor/jogador'
import { criarCarreira, type Carreira } from '../../mundo/carreira'
import type { Carreiras } from '../../save/carreiras'
import type { Mundo } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Grupo } from '../comum/Grupo'
import { Palco } from '../comum/Palco'
import { Voltar } from '../comum/Voltar'
import { dinheiro } from '../nomes'
import './carreira.css'

const TAMANHO_DO_NOME = 18

function overMedio(mundo: Mundo, timeId: string): number {
  const overs = Object.values(escalarTitulares(mundo, timeId).jogadores).map((j) => calcularOver(j))
  return Math.round(overs.reduce((s, x) => s + x, 0) / overs.length)
}

export function NovaCarreira({ mundo, vaga, carreiras, criarSemente, criada, voltar }: {
  mundo: Mundo; vaga: number; carreiras: Carreiras; criarSemente: () => string; criada: (c: Carreira) => void; voltar: () => void
}) {
  const [manager, setManager] = useState('')
  const [timeId, setTimeId] = useState<string | null>(null)
  const ligas = mundo.ligas.filter((l) => mundo.times.some((t) => t.ligaId === l.id))
  const [liga, setLiga] = useState(ligas[0]!.id)
  const [estado, setEstado] = useState<'editando' | 'criando' | 'ocupada' | 'cheio' | 'falha'>('editando')
  const time = mundo.times.find((t) => t.id === timeId)
  const nome = manager.trim()
  const falta = !nome && !time ? 'Escreva o seu nome e escolha um time.' : !nome ? 'Falta o seu nome.' : !time ? 'Falta escolher um time.' : null

  async function comecar() {
    if (falta || estado === 'criando') return
    setEstado('criando')
    const c = criarCarreira(mundo, { id: criarSemente(), manager: nome, timeId: time!.id, semente: criarSemente() })
    const r = await carreiras.guardar(vaga, c).catch(() => 'falha' as const)
    if (r === 'ok') criada(c)
    else setEstado(r === 'outraAba' ? 'ocupada' : r)
  }
  return (
    <main className="tela nova-carreira">
      <Palco />
      <form className="contrato" onSubmit={(e) => { e.preventDefault(); void comecar() }}>
        <header><Voltar voltar={voltar} /><h1>Nova carreira</h1></header>
        <label>Nome do manager
          <input value={manager} maxLength={TAMANHO_DO_NOME} autoComplete="off" autoCapitalize="words" enterKeyHint="done" onChange={(e) => setManager(e.target.value)} />
        </label>
        <section aria-label="Seu time" className={time ? 'escolhido' : ''}>
          {time ? (
            <>
              <Escudo time={time} />
              <div>
                <strong>{time.nome}</strong>
                <span>Over médio <b>{overMedio(mundo, time.id)}</b></span>
                <span>Orçamento <b>{dinheiro(time.orcamento)}</b></span>
              </div>
            </>
          ) : <p>Escolha um time ao lado.</p>}
        </section>
        <p role="status">{
          estado === 'cheio' ? 'Não há espaço no aparelho para a carreira.'
          : estado === 'ocupada' ? 'Esta vaga foi ocupada em outra aba. Volte e escolha outra.'
          : estado === 'falha' ? 'O aparelho não conseguiu guardar a carreira. Tente de novo.'
          : falta
        }</p>
        <button className="principal" disabled={falta !== null || estado === 'criando'}>Começar carreira</button>
      </form>
      <section className="mural" aria-label="Times">
        <Grupo nome="Liga" valor={liga} opcoes={ligas.map((l) => [l.id, l.nome] as const)} mudar={setLiga} />
        <ul className="times" key={liga} aria-label="Times da liga">
          {mundo.times.filter((t) => t.ligaId === liga).map((t) => (
            <li key={t.id}><button type="button" aria-pressed={t.id === timeId} onClick={() => setTimeId(t.id)}><Escudo time={t} />{t.nome}</button></li>
          ))}
        </ul>
      </section>
    </main>
  )
}
