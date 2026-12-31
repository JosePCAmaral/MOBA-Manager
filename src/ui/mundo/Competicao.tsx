import { useState, type ReactNode } from 'react'
import type { Carreira } from '../../mundo/carreira'
import { comecou, estadoDaFase, faseAtual, temTabela } from '../../mundo/consultas'
import type { Serie } from '../../mundo/formatos/formato'
import { inicioDe } from '../../mundo/temporada'
import type { Competicao, FaseCompeticao, TipoFase } from '../../tipos'
import { Chave } from './Chave'
import { TelaEstatisticas } from './Estatisticas'
import { DetalheSerie, Jogos } from './Jogos'
import { Tabela } from './Tabela'

const NOME_TIPO: Record<TipoFase, string> = {
  todosContraTodos: 'todos contra todos', suico: 'formato suíço', eliminacao: 'eliminação simples', eliminacaoDupla: 'eliminação dupla',
}
type Aba = 'Tabela' | 'Chave' | 'Jogos' | 'Estatísticas'

/** Uma liga ou um torneio do ano: tabela, chave, jogos e estatísticas, conforme o formato. */
export function TelaCompeticao({ carreira: c, competicao, titulo, children }: { carreira: Carreira; competicao: Competicao; titulo: string; children?: ReactNode }) {
  const { mundo, temporada: t } = c
  const estado = t.competicoes[competicao.id]!
  const fase = faseAtual(competicao, t)
  const abas: Aba[] = [
    ...(competicao.fases.some(temTabela) ? ['Tabela' as const] : []), ...(competicao.fases.some((f) => !temTabela(f)) ? ['Chave' as const] : []), 'Jogos', 'Estatísticas',
  ]
  const [aba, setAba] = useState<Aba>(temTabela(fase) ? 'Tabela' : 'Chave')
  const [aberta, setAberta] = useState<Serie | null>(null)
  const campeao = estado.classificacao?.[0]
  const situacao = campeao ? `Campeão: ${mundo.times.find((x) => x.id === campeao)!.nome}`
    : comecou(competicao, c.dia) ? `Em andamento: ${fase.nome}` : `Começa na semana ${inicioDe(competicao)}`
  return (
    <section className="lugar" aria-label={titulo}>
      <header><div><h1>{titulo}</h1><p>{situacao}</p></div>{children}</header>
      {estado.fases.length === 0 ? <Formato fases={competicao.fases} /> : (
        <>
          <div className="abas-mundo" role="tablist" aria-label={titulo}>
            {abas.map((x) => <button key={x} role="tab" aria-selected={x === aba} onClick={() => setAba(x)}>{x}</button>)}
          </div>
          {aba === 'Tabela' && (
            <div className="rolar" role="tabpanel" aria-label={aba}>
              {competicao.fases.filter((f) => temTabela(f) && estadoDaFase(t, { competicaoId: competicao.id, faseId: f.id })).map((f) => <Tabela key={f.id} carreira={c} competicao={competicao} fase={f} />)}
              {!competicao.fases.some((f) => temTabela(f) && estadoDaFase(t, { competicaoId: competicao.id, faseId: f.id })) && <p>A tabela aparece quando a fase anterior terminar.</p>}
            </div>
          )}
          {aba === 'Chave' && <Chave carreira={c} competicao={competicao} abrir={setAberta} />}
          {aba === 'Jogos' && <Jogos carreira={c} competicao={competicao} abrir={setAberta} />}
          {aba === 'Estatísticas' && <TelaEstatisticas carreira={c} numeros={estado.estatisticas} />}
        </>
      )}
      {aberta && <DetalheSerie mundo={mundo} serie={aberta} fechar={() => setAberta(null)} />}
    </section>
  )
}

/** O que se sabe antes de os times estarem definidos. */
function Formato({ fases }: { fases: FaseCompeticao[] }) {
  return (
    <div className="rolar previa">
      <p>Os times saem das competições anteriores.</p>
      <ol>
        {fases.map((f) => (
          <li key={f.id}>
            <b>{f.nome}</b>
            <span>{f.times} times, {f.grupos > 1 && `${f.grupos} grupos, `}{NOME_TIPO[f.tipo]}</span>
            <small>{f.semanas > 1 ? `Semanas ${f.semana} a ${f.semana + f.semanas - 1}` : `Semana ${f.semana}`}</small>
          </li>
        ))}
      </ol>
    </div>
  )
}
