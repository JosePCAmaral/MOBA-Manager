import { useState } from 'react'
import { ENTROSAMENTO } from '../../motor/constantes'
import { qualidadeDaStaff } from '../../motor/escalar'
import { nivelMaestria } from '../../motor/jogador'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import type { Carreira } from '../../mundo/carreira'
import { definirFoco, ritmoDeEvolucao } from '../../mundo/evolucao'
import { diasDoAno } from '../../mundo/temporada'
import { agendaDeTreinos, campDe, definirTreinos, podeSurgirSerie, previsaoDeEnergia, rivaisDaSemana } from '../../mundo/treinos'
import { escalarNaCarreira, type Foco, type Intensidade, type Vestiario } from '../../mundo/vestiario'
import { ATRIBUTOS, POSICOES, type Jogador, type Mundo } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Grupo } from '../comum/Grupo'
import { Rosto } from '../comum/Rosto'
import { COR_NIVEL, energiaEmTexto, NOME_ATRIBUTO, NOME_POSICAO, nomeDoDia } from '../nomes'
import type { PropsDoTime } from './Time'

const INTENSIDADE: Record<Intensidade, string> = { leve: 'Leve', normal: 'Normal', forte: 'Forte' }

export function TelaTreino(p: PropsDoTime) {
  const [parte, setParte] = useState<'individual' | 'equipe'>('individual')
  return (
    <div className="treino-clube">
      <Grupo nome="Treino" valor={parte} mudar={setParte} opcoes={[['individual', 'Individual'], ['equipe', 'Em equipe']]} />
      {parte === 'individual' ? <Individual {...p} /> : <EmEquipe {...p} />}
    </div>
  )
}

export function nomeDoFoco(foco: Foco, mundo: Mundo): string {
  switch (foco.tipo) {
    case 'tecnico': return 'O técnico decide'
    case 'descanso': return 'Descanso'
    case 'atributo': return NOME_ATRIBUTO[foco.atributo]
    case 'campeao': return mundo.campeoes.find((x) => x.id === foco.campeaoId)?.nome ?? 'Campeão'
  }
}

function Individual(p: PropsDoTime) {
  const { carreira: c } = p
  const [aberto, setAberto] = useState<string | null>(null)
  const { jogadores, reservas } = escalarNaCarreira(c, c.timeId)
  const { cor1, cor2 } = c.mundo.times.find((t) => t.id === c.timeId)!
  const todos = [...POSICOES.map((x) => jogadores[x]), ...[...reservas].sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao))]
  return (
    <>
      <ul className="rolar plano-individual" aria-label="Treino de cada jogador">
        {todos.map((j) => {
          const { foco, intensidade, energia } = c.vestiario.jogadores[j.id]!
          return (
            <li key={j.id}>
              <button onClick={() => setAberto(j.id)}>
                <Rosto id={j.id} cor={cor1} cor2={cor2} />
                <span><strong>{j.nick}</strong><small>{NOME_POSICAO[j.posicao]}{jogadores[j.posicao] !== j && ', reserva'}</small></span>
                <span className="foco-atual"><strong>{nomeDoFoco(foco, c.mundo)}</strong>{(foco.tipo === 'atributo' || foco.tipo === 'campeao') && <small>{INTENSIDADE[intensidade]}</small>}</span>
                <span className="carga"><small>Energia {energiaEmTexto(energia)}</small><i aria-hidden="true"><i style={{ width: energiaEmTexto(energia) }} /></i></span>
              </button>
            </li>
          )
        })}
      </ul>
      {aberto && <Plano {...p} jogador={c.mundo.jogadores.find((j) => j.id === aberto)!} fechar={() => setAberto(null)} />}
    </>
  )
}

const PREVISAO = {
  cheia: 'Deve começar a próxima semana com a energia cheia.', sobe: 'Deve recuperar mais energia do que gasta nesta semana.',
  igual: 'Deve manter a energia de hoje.', cai: 'Deve gastar mais energia do que recupera nesta semana.',
}
function efeitoDoFoco(atributo: string, ritmo: ReturnType<typeof ritmoDeEvolucao>): string {
  if (ritmo === 'queda' || ritmo === 'estavel') return `Nesta idade, ${atributo} não sobe mais: o foco só evita que caia, em qualquer intensidade. `
  return `${atributo} ganha prioridade sobre os outros atributos${ritmo === 'lento' ? ', mas o jogador evolui pouco' : ''}. `
}
const APRENDER = { 1: 'fácil de aprender', 2: 'de dificuldade média', 3: 'difícil de aprender' }

/** O treino de um jogador. Cada escolha vale na hora; um tipo que pede outra escolha só vale depois dela. */
function Plano({ carreira: c, mudar, jogador: j, fechar }: PropsDoTime & { jogador: Jogador; fechar: () => void }) {
  const { foco, intensidade } = c.vestiario.jogadores[j.id]!
  const [tipo, setTipo] = useState(foco.tipo)
  const aplicar = (f: Foco, i = intensidade) => mudar((x) => definirFoco(x, j.id, f, i), false)
  const vale = foco.tipo === tipo
  const campeao = foco.tipo === 'campeao' ? c.mundo.campeoes.find((x) => x.id === foco.campeaoId) : undefined
  return (
    <Folha titulo={`Treino de ${j.nick}`} fechar={fechar}>
      <Grupo nome="Foco do treino" valor={tipo} opcoes={[['tecnico', 'O técnico decide'], ['atributo', 'Atributo'], ['campeao', 'Campeão'], ['descanso', 'Descanso']]} mudar={(t) => {
        setTipo(t)
        if (t === 'tecnico' || t === 'descanso') aplicar({ tipo: t })
      }} />
      <div className="plano-do-jogador">
        {tipo === 'tecnico' && <p>O técnico escolhe o foco e a intensidade de cada semana. Quanto melhor ele for, mais acerta.</p>}
        {tipo === 'descanso' && <p>Treina o mínimo: evolui pouco e não se cansa no treino.</p>}
        {tipo === 'atributo' && (
          <div className="focos" role="group" aria-label="Atributo para treinar">
            {ATRIBUTOS.map((a) => <button key={a} aria-pressed={foco.tipo === 'atributo' && foco.atributo === a} onClick={() => aplicar({ tipo, atributo: a })}>{NOME_ATRIBUTO[a]}<b>{j.atributos[a]}</b></button>)}
          </div>
        )}
        {tipo === 'campeao' && <CampeoesParaTreinar mundo={c.mundo} jogador={j} escolhido={campeao?.id} escolher={(campeaoId) => aplicar({ tipo, campeaoId })} />}
      </div>
      {vale && (foco.tipo === 'atributo' || foco.tipo === 'campeao') && (
        <Grupo nome="Intensidade" valor={intensidade} opcoes={[['leve', 'Treino leve'], ['normal', 'Treino normal'], ['forte', 'Treino forte']]} mudar={(i) => aplicar(foco, i)} />
      )}
      <p className="efeito-do-treino" role="status">
        {!vale ? (tipo === 'atributo' ? 'Escolha o atributo. Até lá, vale o treino de antes.' : 'Escolha o campeão. Até lá, vale o treino de antes.') : (
          <>
            {foco.tipo === 'atributo' && efeitoDoFoco(NOME_ATRIBUTO[foco.atributo], ritmoDeEvolucao(j, c.vestiario.jogadores[j.id]!, qualidadeDaStaff(c.mundo, c.timeId, 'tecnico')))}
            {campeao && `${campeao.nome} é ${APRENDER[campeao.dificuldade]}. `}
            {foco.tipo !== 'tecnico' && PREVISAO[previsaoDeEnergia(c, j.id, foco.tipo === 'descanso' ? 'descanso' : intensidade)]}
            {foco.tipo !== 'tecnico' && podeSurgirSerie(c) && ' A conta não inclui séries ainda não marcadas.'}
          </>
        )}
      </p>
    </Folha>
  )
}

/** Os da posição e os que ele já conhece, do mais treinado ao menos. */
export function CampeoesParaTreinar({ mundo, jogador: j, escolhido, escolher }: { mundo: Mundo; jogador: Jogador; escolhido: string | undefined; escolher: (id: string) => void }) {
  const m = (id: string) => j.maestrias[id] ?? 0
  const lista = mundo.campeoes.filter((x) => x.posicao === j.posicao || x.posicao2 === j.posicao || m(x.id) > 0)
    .sort((a, b) => m(b.id) - m(a.id) || (a.nome < b.nome ? -1 : 1))
  return (
    <div className="focos de-campeao" role="group" aria-label="Campeão para treinar">
      {lista.map((x) => {
        const { nome } = nivelMaestria(m(x.id))
        return (
          <button key={x.id} aria-pressed={x.id === escolhido} onClick={() => escolher(x.id)}>
            <RetratoCampeao campeao={x} forma="circulo" borda={COR_NIVEL[nome]!} /><span><strong>{x.nome}</strong><small>{nome}, {Math.floor(m(x.id))}</small></span>
          </button>
        )
      })}
    </div>
  )
}

const SEM_TREINO = {
  semDia: 'Nenhum treino nesta semana: não sobrou dia livre entre terça e quinta, quando o time treina.',
  semRival: 'Nenhum treino nesta semana: nenhum time está livre nos dias de treino.',
  descanso: 'Nenhum treino em equipe nesta semana.',
}

function EmEquipe({ carreira: c, mudar }: PropsDoTime) {
  const [escolhendo, setEscolhendo] = useState(false)
  const { planoTreinos: plano, treinos } = c.vestiario
  const time = (id: string) => c.mundo.times.find((t) => t.id === id)!
  const definir = (x: Partial<Vestiario['planoTreinos']>) => mudar((y) => definirTreinos(y, { ...y.vestiario.planoTreinos, ...x }), false)
  const acabou = c.dia >= diasDoAno(c.mundo)
  const agenda = agendaDeTreinos(c)
  const treinouNaSemana = treinos.some((t) => t.dia >= c.dia - (c.dia % DIAS_DA_SEMANA))
  const nota = Math.round(c.vestiario.times[c.timeId]!.entrosamento)
  return (
    <>
      <div className="rolar em-equipe">
        <section aria-label="Plano">
          <Grupo nome="Treinos por semana" valor={plano.quantidade} mudar={(quantidade) => definir({ quantidade })} opcoes={[['tecnico', 'O técnico decide'], [0, 'Nenhum'], [1, '1'], [2, '2']]} />
          <button className="contra-quem" onClick={() => setEscolhendo(true)}><small>Contra quem</small><strong>{plano.rivalId === null ? 'O técnico escolhe' : time(plano.rivalId).nome}</strong></button>
          <h3>Nesta semana</h3>
          {acabou ? <p>O ano terminou. Os treinos voltam na próxima temporada.</p>
            : agenda.treinos.length > 0 ? (
              <ul aria-label="Treinos marcados">{agenda.treinos.map((t) => <li key={t.dia}><Escudo time={time(t.rivalId)} /><span><strong>{time(t.rivalId).nome}</strong><small>{nomeDoDia(t.dia)}</small></span></li>)}</ul>
            ) : <p>{agenda.motivo === 'descanso' && treinouNaSemana ? 'Nenhum outro treino nesta semana.' : agenda.motivo ? SEM_TREINO[agenda.motivo] : 'Os treinos desta semana já foram feitos.'}</p>}
          {!acabou && agenda.treinos.length > 0 && plano.rivalId !== null && agenda.treinos.some((t) => t.rivalId !== plano.rivalId) && <p>{time(plano.rivalId).nome} {agenda.treinos.some((t) => t.rivalId === plano.rivalId) ? 'não está livre em todos os dias. Nos outros, o técnico escolhe.' : 'não está livre nos dias de treino. O técnico escolhe outro.'}</p>}
        </section>
        <section aria-label="Entrosamento">
          <h3>Entrosamento <b>{nota}</b></h3>
          <div className="medidor" aria-hidden="true"><i style={{ width: `${nota}%` }} /><i className="neutro" style={{ left: `${ENTROSAMENTO.inicial}%` }} /></div>
          <p>{nota > ENTROSAMENTO.inicial ? 'O time rende um pouco mais nas partidas.' : nota < ENTROSAMENTO.inicial ? 'O time rende um pouco menos nas partidas.' : 'Não ajuda nem atrapalha nas partidas.'} Sobe com treinos em equipe e cai ao trocar titulares.</p>
          <h3>Últimos treinos</h3>
          {treinos.length === 0 ? <p>Nenhum treino nesta temporada.</p> : (
            <ul aria-label="Últimos treinos">{[...treinos].reverse().map((t) => <li key={t.dia}><Escudo time={time(t.rivalId)} /><span><strong>{time(t.rivalId).nome}</strong><small>{nomeDoDia(t.dia)}</small></span><b>{t.placar[0]} a {t.placar[1]}</b></li>)}</ul>
          )}
        </section>
      </div>
      {escolhendo && <Rivais carreira={c} escolher={(rivalId) => { definir({ rivalId }); setEscolhendo(false) }} fechar={() => setEscolhendo(false)} />}
    </>
  )
}

/** Onde o time está treinando, e por isso com quem. */
function ondeEstamos(c: Carreira): string {
  const camp = campDe(c, c.timeId)
  const regiao = (id: string) => c.mundo.regioes.find((r) => r.id === id)!.nome
  if (!camp) return 'Times da sua região, do mais forte ao mais fraco. Os mais fortes ensinam mais.'
  const nome = c.mundo.competicoes.find((x) => x.id === camp.competicaoId)!.nome
  return `${nome}${camp.sede ? `, sede: ${regiao(camp.sede)}` : ''}. Os treinos são com times do torneio${camp.sede ? ' ou da região' : ''}.`
}

function Rivais({ carreira: c, escolher, fechar }: { carreira: Carreira; escolher: (id: string | null) => void; fechar: () => void }) {
  const atual = c.vestiario.planoTreinos.rivalId
  const liga = (id: string) => c.mundo.ligas.find((l) => l.id === id)!.nome
  const amanha = c.dia % DIAS_DA_SEMANA > 3
  const rivais = rivaisDaSemana(c).map((id) => c.mundo.times.find((t) => t.id === id)!)
  return (
    <Folha titulo="Contra quem treinar" botao="Fechar" fechar={fechar}>
      <p className="nota-da-ficha">{ondeEstamos(c)}{amanha && ' Lista da próxima semana.'}</p>
      <ul className="times rivais">
        <li><button aria-pressed={atual === null} onClick={() => escolher(null)}><strong>O técnico escolhe</strong><small>Força parecida, sem repetir</small></button></li>
        {rivais.map((t) => <li key={t.id}><button aria-pressed={atual === t.id} onClick={() => escolher(t.id)}><Escudo time={t} />{t.nome}<small>{liga(t.ligaId)}</small></button></li>)}
      </ul>
      {rivais.length === 0 && <p>Nenhum time livre por enquanto.</p>}
    </Folha>
  )
}
