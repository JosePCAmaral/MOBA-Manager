import { useState } from 'react'
import { SOLOQ } from '../../motor/constantes'
import { qualidadeDaStaff } from '../../motor/escalar'
import { assinar, definirFocoDoJovem, dispensar, motivoParaNao, subir, type AcaoDaBase, type Jovem } from '../../mundo/base'
import { numerosDoJovem } from '../../mundo/competicoesDaBase'
import { estimativa, observar } from '../../mundo/soloq'
import type { Foco } from '../../mundo/vestiario'
import { ATRIBUTOS, CATEGORIAS_BASE } from '../../tipos'
import { RetratoCampeao } from '../comum/Campeao'
import { Folha } from '../comum/Folha'
import { Grupo } from '../comum/Grupo'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { faixaEmTexto, kdaEmTexto, NOME_ATRIBUTO, NOME_POSICAO, vitoriasEmTexto } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { CampeoesParaTreinar, nomeDoFoco } from '../time/Treino'
import { campeoesDaSoloQ } from './SoloQ'

export const SERIE_ABERTA = 'Termine a série de hoje para mexer no time principal.'
const PARA = { academy: 'para a academy', trainee: 'para o trainee' }

/** Um talento da soloQ ou um jovem da minha base por dentro. Dos talentos, só o que o olheiro já viu. */
export function FichaJovem(p: PropsDoTime & { jovemId: string; fechar: () => void }) {
  const { carreira: c, jovemId, fechar } = p
  const [treinando, setTreinando] = useState(false)
  const j = c.base!.jovens.find((x) => x.id === jovemId)!
  if (treinando) return <TreinoDoJovem {...p} jovem={j} fechar={() => setTreinando(false)} />
  const time = c.mundo.times.find((t) => t.id === j.timeId)
  const { over, potencial } = estimativa(c, j)
  const talento = j.categoria === 'soloq'
  const sabeTudo = !talento || j.observado >= 1
  const naBase = numerosDoJovem(c, j.id)
  const campeoes = campeoesDaSoloQ(c, j)
  return (
    <Folha titulo={j.nick} botao="Fechar" fechar={fechar}>
      <div className="ficha-jogador ficha-jovem">
        <section aria-label="Resumo">
          <div className="retrato-da-ficha"><Rosto id={j.id} cor={time?.cor1 ?? '#3f7694'} {...(time && { cor2: time.cor2 })} /><p><b className={over.de === over.ate ? undefined : 'faixa'}>{faixaEmTexto(over)}</b>{NOME_POSICAO[j.posicao]}<small>{j.idade} anos</small></p></div>
          <dl><div><dt>Potencial</dt><dd>{faixaEmTexto(potencial)}</dd></div></dl>
          {talento ? <AcoesDoTalento {...p} jovem={j} /> : <AcoesDoJovem {...p} jovem={j} treinar={() => setTreinando(true)} />}
        </section>
        <section aria-label="Atributos">
          <h3>Atributos</h3>
          {sabeTudo ? (
            <ul className="atributos">{ATRIBUTOS.map((a) => <li key={a}><span>{NOME_ATRIBUTO[a]}</span><i aria-hidden="true"><i style={{ width: `${j.atributos[a]}%` }} /></i><b>{j.atributos[a]}</b></li>)}</ul>
          ) : (
            <>
              <p>{j.observado > 0 ? `O olheiro já viu ${Math.floor(j.observado * 100)}% do que precisa.` : 'O olheiro ainda não observou este jogador.'} Os atributos aparecem quando a observação terminar.</p>
              <p className="nota-da-ficha">A soloQ não mostra Macro nem Comunicação: quem vai bem nela pode ter dificuldade em time.</p>
            </>
          )}
        </section>
        <section aria-label="Números">
          {!talento && (
            <>
              <h3>Competições da base</h3>
              {naBase ? <p>{naBase.jogos} jogos, {vitoriasEmTexto(naBase)} de vitórias, KDA {kdaEmTexto(naBase)}</p> : <p className="nota-da-ficha">Nenhum jogo neste ano.</p>}
            </>
          )}
          <h3>SoloQ</h3>
          {j.soloq.jogos === 0 ? <p className="nota-da-ficha">Nenhum jogo ainda.</p> : (
            <>
              <p>{j.soloq.pontos.toLocaleString('pt-BR')} pontos em {j.soloq.jogos} jogos, {vitoriasEmTexto(j.soloq)} de vitórias, KDA {kdaEmTexto(j.soloq)}</p>
              <ul className="campeoes-da-soloq" aria-label="Campeões na soloQ">
                {campeoes.map((x) => <li key={x.campeao.id}><RetratoCampeao campeao={x.campeao} forma="circulo" /><strong>{x.campeao.nome}</strong><small>{x.jogos} jogos</small><b>{vitoriasEmTexto(x)}</b></li>)}
              </ul>
            </>
          )}
        </section>
      </div>
    </Folha>
  )
}

function AcoesDoTalento({ carreira: c, mudar, jovem: j, fechar }: PropsDoTime & { jovem: Jovem; fechar: () => void }) {
  const { observando } = c.base!
  const sendo = observando.includes(j.id)
  const cheio = !sendo && observando.length >= SOLOQ.observar.maximo
  useTelaNova(`${sendo}`)
  const motivos = CATEGORIAS_BASE.map((cat) => motivoParaNao(c, { tipo: 'assinar', id: j.id, para: cat }))
  return (
    <div className="acoes-da-ficha">
      {j.observado < 1 && (
        <>
          <button disabled={cheio} onClick={() => mudar((x) => observar(x, j.id, !sendo), false)}>{sendo ? 'Parar de observar' : 'Observar'}</button>
          {cheio && <p className="nota-da-ficha">O olheiro já acompanha {SOLOQ.observar.maximo} talentos. Pare de observar um deles antes.</p>}
        </>
      )}
      {CATEGORIAS_BASE.map((cat, i) => (
        <button key={cat} className="escalar" disabled={motivos[i] !== null} onClick={() => { mudar((x) => assinar(x, j.id, cat), false); fechar() }}>Assinar {PARA[cat]}</button>
      ))}
      {[...new Set(motivos)].map((m) => m && <p key={m} className="nota-da-ficha">{m}</p>)}
    </div>
  )
}

function AcoesDoJovem({ carreira: c, mudar, serieAberta, jovem: j, treinar, fechar }: PropsDoTime & { jovem: Jovem; treinar: () => void; fechar: () => void }) {
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(`${confirmando}`)
  const motivo = (acao: AcaoDaBase) => motivoParaNao(c, acao)
  const aoPrincipal = serieAberta ? SERIE_ABERTA : motivo({ tipo: 'subir', id: j.id, para: 'principal' })
  const aAcademy = j.categoria === 'trainee' ? motivo({ tipo: 'subir', id: j.id, para: 'academy' }) : null
  const aSair = motivo({ tipo: 'dispensar', id: j.id })
  return (
    <div className="acoes-da-ficha">
      <button onClick={treinar}>Treino: {nomeDoFoco(j.foco, c.mundo)}</button>
      <button className="escalar" disabled={aoPrincipal !== null} onClick={() => { mudar((x) => subir(x, j.id, 'principal'), true); fechar() }}>Subir ao time principal</button>
      {aoPrincipal && <p className="nota-da-ficha">{aoPrincipal}</p>}
      {j.categoria === 'trainee' && (
        <>
          <button disabled={aAcademy !== null} onClick={() => { mudar((x) => subir(x, j.id, 'academy'), false); fechar() }}>Subir para a academy</button>
          {aAcademy && <p className="nota-da-ficha">{aAcademy}</p>}
        </>
      )}
      {confirmando ? (
        <>
          <p className="nota-da-ficha">{j.nick} volta para a soloQ, e outro time pode contratar.</p>
          <button className="escalar" onClick={() => { mudar((x) => dispensar(x, j.id), false); fechar() }}>Confirmar</button>
          <button onClick={() => setConfirmando(false)}>Cancelar</button>
        </>
      ) : <button disabled={aSair !== null} onClick={() => setConfirmando(true)}>Dispensar</button>}
      {aSair && <p className="nota-da-ficha">{aSair}</p>}
    </div>
  )
}

/** O foco do treino. Na base não há cansaço, então não há intensidade nem descanso. */
function TreinoDoJovem({ carreira: c, mudar, jovem: j, fechar }: PropsDoTime & { jovem: Jovem; fechar: () => void }) {
  const { foco } = j
  const [tipo, setTipo] = useState<'tecnico' | 'atributo' | 'campeao'>(foco.tipo === 'descanso' ? 'tecnico' : foco.tipo)
  const aplicar = (f: Foco) => mudar((x) => definirFocoDoJovem(x, j.id, f), false)
  const tecnico = qualidadeDaStaff(c.mundo, c.timeId, 'tecnico')
  return (
    <Folha titulo={`Treino de ${j.nick}`} fechar={fechar}>
      <Grupo nome="Foco do treino" valor={tipo} opcoes={[['tecnico', 'O técnico decide'], ['atributo', 'Atributo'], ['campeao', 'Campeão']]} mudar={(t) => {
        setTipo(t)
        if (t === 'tecnico') aplicar({ tipo: t })
      }} />
      <div className="plano-do-jogador">
        {tipo === 'tecnico' && <p>O técnico escolhe o foco de cada semana. Quanto melhor ele for, mais acerta. Hoje a qualidade dele é {tecnico}.</p>}
        {tipo === 'atributo' && (
          <div className="focos" role="group" aria-label="Atributo para treinar">
            {ATRIBUTOS.map((a) => <button key={a} aria-pressed={foco.tipo === 'atributo' && foco.atributo === a} onClick={() => aplicar({ tipo, atributo: a })}>{NOME_ATRIBUTO[a]}<b>{j.atributos[a]}</b></button>)}
          </div>
        )}
        {tipo === 'campeao' && <CampeoesParaTreinar mundo={c.mundo} jogador={j} escolhido={foco.tipo === 'campeao' ? foco.campeaoId : undefined} escolher={(campeaoId) => aplicar({ tipo, campeaoId })} />}
      </div>
      {foco.tipo !== tipo && tipo !== 'tecnico' && <p className="efeito-do-treino" role="status">{tipo === 'atributo' ? 'Escolha o atributo.' : 'Escolha o campeão.'} Até lá, vale o treino de antes.</p>}
    </Folha>
  )
}
