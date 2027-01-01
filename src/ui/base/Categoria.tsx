import { useMemo, useState, type CSSProperties } from 'react'
import { BASE, MERCADO } from '../../motor/constantes'
import { criarCategoria, encerrarCategoria, jovensDe, motivoParaNao } from '../../mundo/base'
import { numerosDoJovem, visaoDaBase } from '../../mundo/competicoesDaBase'
import { estadoDaFase, minhaFase, tabelaDaFase } from '../../mundo/consultas'
import type { Serie } from '../../mundo/formatos/formato'
import { estimativa } from '../../mundo/soloq'
import { POSICOES, type CategoriaBase } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Rosto } from '../comum/Rosto'
import { useTelaNova } from '../comum/ToqueSeguro'
import { dinheiro, faixaEmTexto, kdaEmTexto, NOME_POSICAO, nomeDoDia, vitoriasEmTexto } from '../nomes'
import type { PropsDoTime } from '../time/Time'
import { FichaJovem } from './FichaJovem'
import { SEM_COMPETICOES } from './TelaBase'

const COM_ARTIGO = { academy: 'a academy', trainee: 'o trainee' }
const NO_RELATORIO = { subiu: 'subiu', saiu: 'saiu', assinou: 'chegou' }
const juntar = (nomes: string[]) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`)

/** Os jovens de uma categoria e o que ela está jogando. */
export function Categoria(p: PropsDoTime & { categoria: CategoriaBase }) {
  const { carreira: c, mudar, categoria } = p
  const [aberto, setAberto] = useState<string | null>(null)
  const [encerrando, setEncerrando] = useState(false)
  const existe = c.base!.times[c.timeId]?.[categoria] ?? false
  useTelaNova(`${existe}`)
  const time = c.mundo.times.find((t) => t.id === c.timeId)!
  const porAno = dinheiro(MERCADO.base[categoria].manter * time.orcamento)
  if (!existe) {
    const motivo = motivoParaNao(c, { tipo: 'criar', categoria })
    return (
      <div className="sem-categoria">
        <h2>Seu time não tem {categoria}</h2>
        <p>Abrir custa {dinheiro(MERCADO.base[categoria].criar * time.orcamento)} agora e {porAno} por ano. A categoria começa vazia e entra na próxima competição.</p>
        <button className="escalar" disabled={motivo !== null} onClick={() => mudar((x) => criarCategoria(x, categoria), false)}>Abrir {COM_ARTIGO[categoria]}</button>
        {motivo && <p>{motivo}</p>}
      </div>
    )
  }
  const jovens = jovensDe(c, c.timeId, categoria).sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || (a.id < b.id ? -1 : 1))
  const vazias = POSICOES.filter((x) => !jovens.some((j) => j.posicao === x))
  const motivo = motivoParaNao(c, { tipo: 'encerrar', categoria })
  return (
    <div className="categoria">
      <ul className="rolar jovens" aria-label="Jovens" style={{ '--cor': time.cor1 } as CSSProperties}>
        {jovens.map((j) => {
          const { over, potencial } = estimativa(c, j)
          const n = numerosDoJovem(c, j.id)
          return (
            <li key={j.id}>
              <button onClick={() => setAberto(j.id)}>
                <span className="oculto">{j.nick}, </span>
                <Rosto id={j.id} cor={time.cor1} cor2={time.cor2} />
                <span><strong aria-hidden="true">{j.nick}</strong><small>{NOME_POSICAO[j.posicao]}, {j.idade} anos</small></span>
                <b><span className="oculto"> over </span>{faixaEmTexto(over)}</b>
                <small className="potencial">Potencial {faixaEmTexto(potencial)}</small>
                <small className="numeros-do-jovem">{n ? `${n.jogos} jogos, ${vitoriasEmTexto(n)}, KDA ${kdaEmTexto(n)}` : 'Ainda não jogou'}</small>
              </button>
            </li>
          )
        })}
        {jovens.length === 0 && <li className="vazio-da-base">Ninguém aqui ainda. Assine talentos na soloQ.</li>}
      </ul>
      <aside className="rolar painel-da-categoria">
        <p><b>{jovens.length} de {BASE.tamanho[categoria]}</b> jovens, até {BASE.idadeMaxima[categoria]} anos</p>
        {vazias.length > 0 && <p className="alerta">Sem ninguém em {juntar(vazias.map((x) => NOME_POSICAO[x]))}: um convidado fraco joga no lugar.</p>}
        <Momento {...p} />
        {c.base!.relatorio.length > 0 && <><h3>Na virada do ano</h3><p>{c.base!.relatorio.map((x) => `${x.nick} ${NO_RELATORIO[x.texto]}`).join(', ')}.</p></>}
        <button disabled={motivo !== null} onClick={() => setEncerrando(true)}>Encerrar</button>
        {motivo && <p>{motivo}</p>}
      </aside>
      {aberto && c.base!.jovens.some((j) => j.id === aberto) && <FichaJovem {...p} jovemId={aberto} fechar={() => setAberto(null)} />}
      {encerrando && (
        <Folha titulo={`Encerrar ${COM_ARTIGO[categoria]}?`} botao="Cancelar" fechar={() => setEncerrando(false)}>
          <p>Seu time economiza {porAno} por ano.{jovens.length > 0 && ' Os jovens desta categoria vão para a soloQ, e outros times podem contratar.'} Para abrir de novo, paga {dinheiro(MERCADO.base[categoria].criar * time.orcamento)}.</p>
          <button className="escalar" onClick={() => { setEncerrando(false); mudar((x) => encerrarCategoria(x, categoria), false) }}>Encerrar</button>
        </Folha>
      )}
    </div>
  )
}

/** O lugar na tabela, a última série e a próxima. */
function Momento({ carreira: c, categoria }: PropsDoTime & { categoria: CategoriaBase }) {
  const visao = useMemo(() => visaoDaBase(c, categoria), [c, categoria])
  if (c.mundo.competicoesDaBase.length === 0) return <p>{SEM_COMPETICOES}</p>
  const minha = minhaFase(visao)
  const grupo = minha && tabelaDaFase(visao.mundo, visao.temporada, minha)?.find((g) => g.some((l) => l.timeId === c.timeId))
  const comecou = grupo?.some((l) => l.vitorias + l.derrotas > 0)
  const series = Object.values(visao.temporada.competicoes).flatMap((x) => x.fases).flatMap((f) => f.series).filter((s) => s.a === c.timeId || s.b === c.timeId).sort((a, b) => a.dia - b.dia)
  const linha = (titulo: string, s: Serie) => {
    const [eu, ele] = s.a === c.timeId ? (['a', 'b'] as const) : (['b', 'a'] as const)
    const rival = c.mundo.times.find((t) => t.id === s[ele])!
    return <><h3>{titulo}</h3><div className="serie-da-base"><Escudo time={rival} /><span><strong>{rival.nome}</strong><small>{nomeDoDia(s.dia)}</small></span>{s.resultado && <b>{s.resultado.placar[eu]} a {s.resultado.placar[ele]}</b>}</div></>
  }
  const ultima = series.findLast((s) => s.resultado)
  const proxima = series.find((s) => !s.resultado)
  const competicao = minha && visao.mundo.competicoes.find((x) => x.id === minha.competicaoId)
  return (
    <>
      {minha && competicao && <><h3>{competicao.nome}</h3><p>{competicao.fases.find((f) => f.id === minha.faseId)!.nome}{grupo && (comecou ? `: ${grupo.findIndex((l) => l.timeId === c.timeId) + 1}º lugar de ${grupo.length}` : ': ainda não começou')}{!grupo && estadoDaFase(visao.temporada, minha)?.classificacao && ': encerrada'}</p></>}
      {ultima && linha('Última série', ultima)}
      {proxima ? linha('Próxima série', proxima) : <p>Nenhuma série marcada.</p>}
    </>
  )
}
