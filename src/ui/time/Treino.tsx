import { useState } from 'react'
import { ENTROSAMENTO, TREINO } from '../../motor/constantes'
import { qualidadeDaStaff } from '../../motor/escalar'
import { nivelMaestria } from '../../motor/jogador'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import type { Carreira } from '../../mundo/carreira'
import { definirFoco, ritmoDeEvolucao } from '../../mundo/evolucao'
import { diasDoAno, seriesDoDia } from '../../mundo/temporada'
import { agendaDeTreinos, campDe, definirTreinos, podeSurgirSerie, periodosDaSemana, previsaoDeEnergia, rendimentoIndividual, rivaisDaSemana, semanaDeTreinos, tipoDoDia } from '../../mundo/treinos'
import { escalarNaCarreira, type DiaDeSessoes, type Foco, type Intensidade, type Sessao, type Vestiario } from '../../mundo/vestiario'
import { ATRIBUTOS, POSICOES, type Jogador, type Mundo } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Grupo } from '../comum/Grupo'
import { Rosto } from '../comum/Rosto'
import { COR_NIVEL, DIAS, DIAS_CURTOS, energiaEmTexto, NOME_ATRIBUTO, NOME_POSICAO, nomeDoDia } from '../nomes'
import type { PropsDoTime } from './Time'

const INTENSIDADE: Record<Intensidade, string> = { leve: 'Leve', normal: 'Normal', forte: 'Forte' }

export function TelaTreino(p: PropsDoTime) {
  const [parte, setParte] = useState<'individual' | 'equipe'>('individual')
  return (
    <div className="treino-clube">
      <Grupo nome="Treino" valor={parte} mudar={setParte} opcoes={[['individual', 'Cada jogador'], ['equipe', 'Semana do time']]} />
      {parte === 'individual' ? <Individual {...p} /> : <SemanaDoTime {...p} />}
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
  semDia: 'Não há mais dias de treino nesta semana.',
  semRival: 'Nenhum time está livre nos dias que restam. Esses períodos viram treino individual.',
  descanso: 'Nenhum treino em equipe marcado até domingo.',
}
const SESSOES: [Sessao, string][] = [['equipe', 'Em equipe'], ['individual', 'Individual'], ['folga', 'Folga']]
const NOME_SESSAO = Object.fromEntries(SESSOES) as Record<Sessao, string>
const PERIODOS = ['manhã', 'tarde']
const horas = (periodos: number) => `${periodos * TREINO.horasDoPeriodo} h`

function efeitoNoIndividual(rendimento: number): string {
  const dif = Math.round((rendimento - 1) * 100)
  return dif === 0 ? 'O treino individual rende o normal.' : `O treino individual rende ${Math.abs(dif)}% ${dif > 0 ? 'a mais' : 'a menos'}.`
}

/** O que o time faz em cada período da semana, e contra quem. */
function SemanaDoTime({ carreira: c, mudar }: PropsDoTime) {
  const [escolhendo, setEscolhendo] = useState(false)
  const { planoTreinos: plano, treinos } = c.vestiario
  const time = (id: string) => c.mundo.times.find((t) => t.id === id)!
  const definir = (x: Partial<Vestiario['planoTreinos']>) => mudar((y) => definirTreinos(y, { ...y.vestiario.planoTreinos, ...x }), false)
  const acabou = c.dia >= diasDoAno(c.mundo)
  const agenda = agendaDeTreinos(c)
  const semana = semanaDeTreinos(c)
  const periodos = periodosDaSemana(c)
  const total = periodos.equipe + periodos.individual + periodos.folga
  const nota = Math.round(c.vestiario.times[c.timeId]!.entrosamento)
  // Ao mexer em um período, o resto da semana continua como o técnico deixou.
  const trocar = (diaDaSemana: number, periodo: number, sessao: Sessao) => mudar((y) => {
    const dias = (y.vestiario.planoTreinos.dias ?? Array.from({ length: DIAS_DA_SEMANA }, () => TREINO.doTecnico.normal)).map((d, i): DiaDeSessoes =>
      (i !== diaDaSemana ? d : periodo === 0 ? [sessao, d[1]] : [d[0], sessao]))
    return definirTreinos(y, { ...y.vestiario.planoTreinos, dias })
  }, false)
  return (
    <>
      <div className="rolar semana-do-time">
        {acabou ? <p>O ano terminou. Os treinos voltam na próxima temporada.</p> : (
          <>
            <div className="quem-planeja">
              <Grupo nome="Quem planeja" valor={plano.dias ? 'eu' : 'tecnico'} opcoes={[['tecnico', 'O técnico decide'], ['eu', 'Eu decido']]}
                mudar={(x) => definir({ dias: x === 'tecnico' ? null : Array.from({ length: DIAS_DA_SEMANA }, () => TREINO.doTecnico.normal) })} />
              <button className="contra-quem" onClick={() => setEscolhendo(true)}><small>Contra quem</small><strong>{plano.rivalId === null ? 'O técnico escolhe' : time(plano.rivalId).nome}</strong></button>
            </div>
            <ol className="dias-de-treino" aria-label="Treinos da semana">
              {semana.map((d, i) => {
                const serie = seriesDoDia(c.temporada, d.dia).find(({ serie: s }) => s.a === c.timeId || s.b === c.timeId)?.serie
                const passou = d.dia < c.dia
                return (
                  <li key={d.dia} className={`${d.dia === c.dia ? 'hoje' : passou ? 'passado' : ''} dia-${d.tipo}`} aria-current={d.dia === c.dia ? 'date' : undefined}>
                    <h3><span aria-hidden="true">{DIAS_CURTOS[i]}</span><span className="oculto">{DIAS[i]}</span></h3>
                    {serie ? <p><Escudo time={time(serie.a === c.timeId ? serie.b : serie.a)} /><b>Jogo</b></p>
                      : d.tipo === 'descanso' ? <p><b>Descanso</b></p>
                      : d.sessoes.length === 0 ? <p>Sem registro</p>
                      : d.sessoes.map((s, periodo) => {
                        const rival = s.rivalId ? time(s.rivalId) : null
                        const dentro = <>{rival && <Escudo time={rival} />}<span>{rival ? <>{rival.sigla}{s.placar && ` ${s.placar[0]}-${s.placar[1]}`}</> : NOME_SESSAO[s.sessao]}</span></>
                        const nome = `${DIAS[i]} de ${PERIODOS[periodo]}: ${NOME_SESSAO[s.sessao].toLowerCase()}${rival ? `, contra ${rival.nome}` : ''}`
                        // O plano, e não o que virou individual por falta de rival.
                        const planejada = plano.dias?.[i]?.[periodo] ?? s.sessao
                        const seguinte = SESSOES[(SESSOES.findIndex(([x]) => x === planejada) + 1) % SESSOES.length]![0]
                        return passou ? <p key={periodo} className={`sessao de-${s.sessao}`} aria-label={`${nome}${s.placar ? `, ${s.placar[0]} a ${s.placar[1]}` : ''}`}>{dentro}</p>
                          : <button key={periodo} className={`sessao de-${s.sessao}`} aria-label={nome} title="Trocar" onClick={() => trocar(i, periodo, seguinte)}>{dentro}</button>
                      })}
                  </li>
                )
              })}
            </ol>
            <p className="como-trocar">Toque em um período para trocar entre treino em equipe, individual e folga. O plano vale para todas as semanas.{agenda.motivo && ` ${SEM_TREINO[agenda.motivo]}`}{plano.rivalId !== null && agenda.treinos.some((t) => t.rivalId !== plano.rivalId) && ` ${time(plano.rivalId).nome} não está livre em todos os dias. Nos outros, o técnico escolhe.`}</p>
          </>
        )}
        <div className="resumo-da-semana">
          {!acabou && total > 0 && (
            <section aria-label="Horas da semana">
              <h3>Horas da semana</h3>
              <div className="barra-de-horas" aria-hidden="true">{SESSOES.map(([s]) => periodos[s] > 0 && <i key={s} className={`de-${s}`} style={{ flexGrow: periodos[s] }} />)}</div>
              <dl>{SESSOES.map(([s, nome]) => <div key={s} className={`de-${s}`}><dt>{nome}</dt><dd>{horas(periodos[s])}</dd></div>)}</dl>
              <p>{efeitoNoIndividual(rendimentoIndividual(periodos))} Cada treino em equipe dá entrosamento e prática nos campeões, mas cansa um pouco.</p>
            </section>
          )}
          <section aria-label="Entrosamento">
            <h3>Entrosamento <b>{nota}</b></h3>
            <div className="medidor" aria-hidden="true"><i style={{ width: `${nota}%` }} /><i className="neutro" style={{ left: `${ENTROSAMENTO.inicial}%` }} /></div>
            <p>{nota > ENTROSAMENTO.inicial ? 'O time rende um pouco mais nas partidas.' : nota < ENTROSAMENTO.inicial ? 'O time rende um pouco menos nas partidas.' : 'Não ajuda nem atrapalha nas partidas.'} Sobe com treinos em equipe e cai ao trocar titulares.</p>
          </section>
          <section aria-label="Últimos treinos">
            <h3>Últimos treinos</h3>
            {treinos.length === 0 ? <p>Nenhum treino nesta temporada.</p> : (
              <ul aria-label="Últimos treinos">{treinos.slice(-ULTIMOS).reverse().map((t) => <li key={`${t.dia} ${t.periodo}`}><Escudo time={time(t.rivalId)} /><span><strong>{time(t.rivalId).nome}</strong><small>{nomeDoDia(t.dia)}</small></span><b>{t.placar[0]} a {t.placar[1]}</b></li>)}</ul>
            )}
          </section>
        </div>
      </div>
      {escolhendo && <Rivais carreira={c} escolher={(rivalId) => { definir({ rivalId }); setEscolhendo(false) }} fechar={() => setEscolhendo(false)} />}
    </>
  )
}
const ULTIMOS = 6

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
  const domingo = c.dia - (c.dia % DIAS_DA_SEMANA) + DIAS_DA_SEMANA
  const acabaram = !Array.from({ length: domingo - c.dia }, (_, i) => c.dia + i).some((d) => tipoDoDia(c, d) === 'treino')
  const rivais = rivaisDaSemana(c).map((id) => c.mundo.times.find((t) => t.id === id)!)
  return (
    <Folha titulo="Contra quem treinar" botao="Fechar" fechar={fechar}>
      <p className="nota-da-ficha">{ondeEstamos(c)}{acabaram && ' Lista da próxima semana.'}</p>
      <ul className="times rivais">
        <li><button aria-pressed={atual === null} onClick={() => escolher(null)}><strong>O técnico escolhe</strong><small>Força parecida, sem repetir</small></button></li>
        {rivais.map((t) => <li key={t.id}><button aria-pressed={atual === t.id} onClick={() => escolher(t.id)}><Escudo time={t} />{t.nome}<small>{liga(t.ligaId)}</small></button></li>)}
      </ul>
      {rivais.length === 0 && <p>Nenhum time livre por enquanto.</p>}
    </Folha>
  )
}
