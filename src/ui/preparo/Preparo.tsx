import { useMemo, useState } from 'react'
import { escalarTitulares } from '../../motor/escalar'
import { regrasDaLiga } from '../../motor/regras'
import type { Mundo } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Grupo } from '../comum/Grupo'
import { ModosDaSerie } from '../comum/Modos'
import { Palco } from '../comum/Palco'
import { Voltar } from '../comum/Voltar'
import { Cena, Equipe } from './Cena'
import type { Preferencias } from './preferencias'
import './preparo.css'

export function Preparo({ mundo, inicial, jogar, voltar }: { mundo: Mundo; inicial: Preferencias; jogar: (p: Preferencias) => void; voltar: () => void }) {
  const [p, setP] = useState(inicial)
  const [aberta, setAberta] = useState<'meuTime' | 'rival' | null>(null)
  const mudar = (parte: Partial<Preferencias>) => setP((antes) => ({ ...antes, ...parte }))
  const fechar = () => setAberta(null)
  const time = (id: string) => mundo.times.find((t) => t.id === id)!
  const meus = useMemo(() => escalarTitulares(mundo, p.meuTime), [mundo, p.meuTime])
  const deles = useMemo(() => escalarTitulares(mundo, p.rival), [mundo, p.rival])
  const liga = mundo.ligas.find((l) => l.id === time(p.meuTime).ligaId)!
  const { melhorDe, fearless } = regrasDaLiga(mundo, liga.id)
  return (
    <main className="tela preparo">
      <Palco />
      <Cena>
        <Equipe time={time(p.meuTime)} escalacao={meus} lado="azul" trocar={() => setAberta('meuTime')} />
        <Equipe time={time(p.rival)} escalacao={deles} lado="vermelho" trocar={() => setAberta('rival')} />
      </Cena>
      <footer className="doca">
        <Voltar voltar={voltar} />
        <p className="regras" aria-label="Regras da partida"><small>{liga.nome}</small>MD{melhorDe}{fearless && melhorDe > 1 && ', Fearless'}</p>
        <ModosDaSerie modos={p} mudar={mudar} />
        <button className="principal" onClick={() => jogar(p)}>Jogar</button>
      </footer>

      {aberta && (
        <EscolherTime
          mundo={mundo} titulo={aberta === 'rival' ? 'Time rival' : 'Seu time'} atual={p[aberta]}
          ocupado={aberta === 'rival' ? { id: p.meuTime, texto: 'É o seu time' } : { id: p.rival, texto: 'É o rival' }}
          fechar={fechar} escolher={(id) => { mudar({ [aberta]: id }); fechar() }}
        />
      )}
    </main>
  )
}

function EscolherTime({ mundo, titulo, atual, ocupado, fechar, escolher }: {
  mundo: Mundo; titulo: string; atual: string; ocupado: { id: string; texto: string }; fechar: () => void; escolher: (id: string) => void
}) {
  const [liga, setLiga] = useState(mundo.times.find((t) => t.id === atual)!.ligaId)
  const daLiga = (id: string) => mundo.times.filter((t) => t.ligaId === id)
  return (
    <Folha titulo={titulo} fechar={fechar} botao="Fechar">
      <Grupo nome="Liga" valor={liga} opcoes={mundo.ligas.filter((l) => daLiga(l.id).length > 0).map((l) => [l.id, l.nome] as const)} mudar={setLiga} />
      <ul className="times" key={liga} aria-label="Times da liga">
        {daLiga(liga).map((t) => (
          <li key={t.id}>
            <button aria-pressed={t.id === atual} disabled={t.id === ocupado.id} onClick={() => escolher(t.id)}>
              <Escudo time={t} />{t.nome}{t.id === ocupado.id && <small>{ocupado.texto}</small>}
            </button>
          </li>
        ))}
      </ul>
    </Folha>
  )
}
