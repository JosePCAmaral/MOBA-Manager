import { useState } from 'react'
import { DIAS_DA_SEMANA } from '../../mundo/agenda'
import type { Carreira } from '../../mundo/carreira'
import { CATEGORIAS, limiteDaVirada, previsaoDoAno, type Extrato as Valores } from '../../mundo/financas'
import { semanasDoAno } from '../../mundo/temporada'
import type { Motivo } from '../../mundo/torcida'
import { Grupo } from '../comum/Grupo'
import { dinheiro, dinheiroComSinal, faixaDeDinheiro, NOME_CATEGORIA, quantidade } from '../nomes'
import { AvisoDoSaldo } from './AvisoDoSaldo'

const umaCasa = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}`

export function Resumo({ carreira: c }: { carreira: Carreira }) {
  const { fas, aprovacao, motivos } = c.financas!
  // Quem saiu durante a semana só deixa a lista no domingo.
  const idolos = c.financas!.idolos.flatMap((id) => c.mundo.jogadores.find((j) => j.id === id && j.timeId === c.timeId)?.nick ?? [])
  const previsao = previsaoDoAno(c)
  const limite = limiteDaVirada(c)
  return (
    <div className="resumo-das-financas">
      <div className="rolar">
        <AvisoDoSaldo carreira={c} />
        <section className="painel-fin" aria-label="Caixa">
          <Grafico carreira={c} />
          <p>Fim do ano: <b>{faixaDeDinheiro(previsao)}</b></p>
          <small>Previsão no ritmo de hoje, sem contar prêmios, bônus e novos negócios.</small>
          {previsao.ate > limite && <small className="na-virada">Na virada, o caixa guarda até cerca de {dinheiro(limite)}. O que passar fica com a organização.</small>}
        </section>
        <section className="painel-fin torcida" aria-label="Torcida">
          <p><b>{quantidade(fas)}</b> fãs</p>
          <p>Aprovação <b>{Math.round(aprovacao)}</b> de 100</p>
          <i className="barra-fin" aria-hidden="true"><i style={{ width: `${aprovacao}%` }} /></i>
          {motivos.length > 0 ? <ul aria-label="Última semana">{motivos.map((m, i) => <li key={i}><span>{motivoEmTexto(m)}</span><b>{umaCasa(m.aprovacao)}</b></li>)}</ul> : <small>A aprovação muda a cada domingo, com resultados, títulos e a chegada ou saída de ídolos.</small>}
          {idolos.length > 0 && <small>Ídolos da torcida: {idolos.join(' e ')}</small>}
        </section>
      </div>
      <Extrato carreira={c} />
    </div>
  )
}

function motivoEmTexto({ tipo, nick }: Motivo): string {
  return { vitorias: 'Vitórias', derrotas: 'Derrotas', etapa: 'Título da etapa', torneio: 'Título do torneio', chegada: `Chegada de ${nick}`, saida: `Saída de ${nick}`, evento: 'Evento com a torcida', tempo: 'Volta ao normal' }[tipo]
}

const [LARGURA, ALTURA] = [300, 70]
/** O caixa de cada domingo. O eixo é o ano inteiro. */
function Grafico({ carreira: c }: { carreira: Carreira }) {
  const { saldos, saldoInicial } = c.financas!
  const [escolhida, setEscolhida] = useState<number | null>(null)
  if (saldos.length === 0) return <p className="sem-grafico">O gráfico começa no primeiro domingo.</p>
  const ano = semanasDoAno(c.mundo)
  // Em uma carreira antiga, o primeiro saldo é o da semana em que ela foi aberta.
  const primeira = Math.floor(c.dia / DIAS_DA_SEMANA) - saldos.length + 1
  const i = Math.min(escolhida ?? saldos.length - 1, saldos.length - 1)
  const todos = [saldoInicial, ...saldos]
  const [menor, maior] = [Math.min(0, ...todos), Math.max(1, ...todos)]
  const x = (semana: number) => (LARGURA * semana) / ano
  const y = (v: number) => ALTURA - (ALTURA * (v - menor)) / (maior - menor)
  const pontos = todos.map((v, n) => `${x(primeira - 1 + n).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <div className="grafico-do-caixa">
      <p>Semana {primeira + i}: {dinheiro(saldos[i]!)}</p>
      <div>
        <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" x2={LARGURA} y1={y(0)} y2={y(0)} className="zero" />
          <polyline points={pontos} />
        </svg>
        <i className="marca" style={{ left: `${(100 * x(primeira + i)) / LARGURA}%`, top: `${(100 * y(saldos[i]!)) / ALTURA}%` }} />
        {saldos.length > 1 && <input type="range" aria-label="Semana" min={0} max={saldos.length - 1} value={i} aria-valuetext={`Semana ${primeira + i}: ${dinheiro(saldos[i]!)}`}
          style={{ left: `${(100 * x(primeira)) / LARGURA}%`, width: `${(100 * x(saldos.length - 1)) / LARGURA}%` }} onChange={(e) => setEscolhida(Number(e.target.value))} />}
      </div>
    </div>
  )
}

function Extrato({ carreira: c }: { carreira: Carreira }) {
  const { extrato, anterior } = c.financas!
  const [qual, setQual] = useState<'este' | 'passado'>('este')
  const valores: Valores = qual === 'passado' && anterior ? anterior : extrato
  const comValor = CATEGORIAS.filter((x) => valores[x] !== 0)
  const linhas = [...comValor.filter((x) => valores[x] > 0), ...comValor.filter((x) => valores[x] < 0)]
  const maior = Math.max(1, ...linhas.map((x) => Math.abs(valores[x])))
  return (
    <section className="painel-fin extrato" aria-label="Extrato">
      <header>
        <h2>Extrato</h2>
        {anterior && <Grupo nome="Ano do extrato" valor={qual} opcoes={[['este', 'Este ano'], ['passado', 'Ano passado']]} mudar={setQual} />}
      </header>
      {linhas.length === 0 ? <p>Nada entrou nem saiu ainda. Os pagamentos são aos domingos.</p> : (
        <>
          <ul className="rolar">
            {linhas.map((x) => (
              <li key={x} className={valores[x] > 0 ? 'entra' : 'sai'}>
                <span>{NOME_CATEGORIA[x]}</span><b>{dinheiroComSinal(valores[x])}</b><i aria-hidden="true" style={{ width: `${(100 * Math.abs(valores[x])) / maior}%` }} />
              </li>
            ))}
          </ul>
          <p className="total">Resultado <b>{dinheiroComSinal(linhas.reduce((s, x) => s + valores[x], 0))}</b></p>
        </>
      )}
    </section>
  )
}
