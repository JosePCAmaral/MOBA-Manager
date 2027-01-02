import { useState } from 'react'
import { salarioDaStaff } from '../../mundo/receitas'
import { candidatos, contratar, diferencaDaStaff, motivoDaStaff, podeContratar, proximaJanela } from '../../mundo/staff'
import { noVermelho } from '../../mundo/financas'
import { FUNCOES_STAFF, type FuncaoStaff } from '../../tipos'
import { Folha } from '../comum/Folha'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, NOME_STAFF } from '../nomes'
import { AVISO_DA_SERIE, type PropsDoTime } from './Time'

const O_QUE_FAZ: Record<FuncaoStaff, string> = {
  tecnico: 'Cuida do draft simulado, dos treinos automáticos e do ritmo de evolução dos jogadores.',
  analista: 'Melhora o draft, a leitura de risco nas decisões e o que se aprende nos treinos em equipe.',
  olheiro: 'Estima o potencial dos jogadores. Quanto melhor, mais estreita a faixa.',
}

export function TelaStaff(p: PropsDoTime) {
  const { carreira: c, serieAberta } = p
  const [buscando, setBuscando] = useState<FuncaoStaff | null>(null)
  const { cor1, cor2, ligaId } = c.mundo.times.find((t) => t.id === c.timeId)!
  const janela = proximaJanela(c)
  return (
    <div className="comissao">
      <p>{serieAberta && janela?.aberta ? AVISO_DA_SERIE
        : !janela ? 'O calendário desta carreira não tem janela de contratação.'
        : janela.aberta ? `Janela aberta até o fim da semana ${janela.semana}. Uma troca por função.`
        : `A janela de contratação abre na semana ${janela.semana}${janela.anoQueVem ? ' da próxima temporada' : ''}.`}</p>
      <div className="cracha-lista">
        {FUNCOES_STAFF.map((f) => {
          const membro = c.mundo.staff.find((s) => s.timeId === c.timeId && s.funcao === f)
          const pode = podeContratar(c, f)
          return (
            <section key={f} aria-label={NOME_STAFF[f]}>
              <h2>{NOME_STAFF[f]}</h2>
              {membro ? <><Rosto id={membro.id} cor={cor1} cor2={cor2} /><p className="quem-e"><strong>{membro.nome}</strong><b><span className="oculto">Qualidade </span>{membro.qualidade}</b><small>{dinheiro(salarioDaStaff(c.mundo, membro.qualidade, ligaId))} por ano</small></p></>
                : <p className="quem-e"><strong>Ninguém na função</strong><small>Vale como um profissional mediano.</small></p>}
              <p>{O_QUE_FAZ[f]}</p>
              {pode === 'sim' && <button disabled={serieAberta} aria-label={`Ver candidatos a ${NOME_STAFF[f].toLowerCase()}`} onClick={() => setBuscando(f)}>Ver candidatos</button>}
              {pode === 'jaTrocou' && <small>Você já trocou nesta janela.</small>}
            </section>
          )
        })}
      </div>
      {buscando && <Candidatos {...p} funcao={buscando} fechar={() => setBuscando(null)} />}
    </div>
  )
}

function Candidatos({ carreira: c, mudar, funcao, fechar }: PropsDoTime & { funcao: FuncaoStaff; fechar: () => void }) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  useTelaNova(`${confirmando}`)
  const lista = candidatos(c, funcao)
  const atual = c.mundo.staff.find((s) => s.timeId === c.timeId && s.funcao === funcao)
  const { ligaId } = c.mundo.times.find((t) => t.id === c.timeId)!
  const aMais = (id: string) => { const d = diferencaDaStaff(c, id); return d === 0 ? 'mesmo salário' : `${dinheiro(Math.abs(d))} ${d > 0 ? 'a mais' : 'a menos'} por ano` }
  return (
    <Folha titulo={`Candidatos a ${NOME_STAFF[funcao].toLowerCase()}`} botao="Fechar" fechar={fechar}>
      <p className="nota-da-ficha">{atual ? `Hoje: ${atual.nome}, ${atual.qualidade}. Quem sai fica livre para outros times.` : 'Ninguém na função hoje.'}</p>
      {lista.length === 0 ? <p>Ninguém disponível nesta função.</p> : (
        <ul className="candidatos" aria-label="Candidatos">
          {lista.map(({ membro: m, aceita }) => (
            <li key={m.id} className={aceita ? undefined : 'recusa'}>
              <Rosto id={m.id} cor="#3f7694" />
              <strong>{m.nome}</strong><b><span className="oculto">Qualidade </span>{m.qualidade}</b>
              <small>{confirmando === m.id ? aMais(m.id) : `${dinheiro(salarioDaStaff(c.mundo, m.qualidade, ligaId))} por ano`}</small>
              {!aceita ? <small>Quer um time mais forte</small>
                : motivoDaStaff(c, m.id) !== null ? <small>{noVermelho(c) ? 'Saldo negativo' : 'Acima do limite de salários'}</small>
                : confirmando === m.id ? <button className="confirmar" aria-label={`Confirmar ${m.nome}`} onClick={() => { mudar((x) => contratar(x, m.id), true); fechar() }}>Confirmar</button>
                : <button aria-label={`Contratar ${m.nome}`} onClick={() => setConfirmando(m.id)}>Contratar</button>}
            </li>
          ))}
        </ul>
      )}
    </Folha>
  )
}
