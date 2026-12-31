import { useEffect, useMemo, useState } from 'react'
import { contextoDraft, meuLado, sugestaoIA, type Acao, type Dia } from '../../dia/dia'
import { distribuirParcial, jogaNaPosicao, opcoesValidas, outroLado } from '../../motor/draft'
import { indexar, obterCampeao } from '../../motor/indice'
import { nivelMaestria } from '../../motor/jogador'
import { FUNCOES, POSICOES, type Campeao, type Escalacao, type Lado, type Posicao } from '../../tipos'
import { useVisivel } from '../comum/useVisivel'
import { COR_CLASSE, NOME_CLASSE, NOME_DANO, NOME_FASE, NOME_FUNCAO, NOME_POSICAO, NOME_TRACO } from '../nomes'
import './draft.css'
import { Posicoes } from './Posicoes'

const RITMO_RIVAL = 600
const SEGUNDOS = 30

/** Mostra o draft até o passo `visto`, para as ações do rival aparecerem uma a uma. */
export function Draft({ dia, enviar }: { dia: Dia; enviar: (a: Acao) => void }) {
  const draft = dia.draft!
  const { mundo } = dia.serie.config
  const eu = meuLado(dia)
  const rival = outroLado(eu)
  const ctx = useMemo(() => contextoDraft(dia), [dia])
  const visivel = useVisivel()
  const vezes = useMemo(
    () => mundo.regras.draft.map((p) => ({ tipo: p.tipo, lado: p.vez === 1 ? draft.primeiro : outroLado(draft.primeiro) })),
    [mundo, draft.primeiro],
  )
  // Quem retoma a série já viu tudo; quem acabou de definir os lados ainda não viu nada.
  const [visto, setVisto] = useState(() => (dia.acoes.at(-1)?.tipo === 'lados' ? 0 : draft.passo))
  const proximaMinha = vezes[visto]?.lado === eu
  const mostrado = visto < draft.passo && proximaMinha ? visto + 1 : visto

  useEffect(() => {
    if (mostrado !== visto) return setVisto(mostrado)
    if (visto >= draft.passo || !visivel) return
    const t = setTimeout(() => setVisto((v) => v + 1), RITMO_RIVAL)
    return () => clearTimeout(t)
  }, [mostrado, visto, draft.passo, visivel])

  const contar = (tipo: 'ban' | 'pick', lado: Lado) => vezes.slice(0, mostrado).filter((v) => v.tipo === tipo && v.lado === lado).length
  const picks = (l: Lado) => draft.picks[l].slice(0, contar('pick', l))
  const bans = (l: Lado) => draft.bans[l].slice(0, contar('ban', l))
  const indice = indexar(mundo)
  const campeao = (id: string) => obterCampeao(indice, id)
  const ocupadas = (l: Lado) => distribuirParcial(picks(l).map(campeao), ctx.escalacoes[l])

  const [posicao, setPosicao] = useState<Posicao | null>(null)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [simulando, setSimulando] = useState(false)
  useEffect(() => {
    setPosicao(null)
    setSelecionado(null)
    setSimulando(false)
  }, [draft.passo])

  if (dia.fase === 'posicoes' && mostrado >= draft.passo) return <Posicoes dia={dia} enviar={enviar} />

  const minhaVez = dia.fase === 'draft' && mostrado === draft.passo
  const vez = vezes[mostrado]!
  const banindo = vez.tipo === 'ban'
  // Num ban, interessa quem do rival joga bem com o campeão.
  const dono: Lado = banindo ? rival : eu
  const abertas = POSICOES.filter((p) => !ocupadas(dono)[p])
  const filtro = posicao ?? abertas[0] ?? 'topo'
  const jogador = ctx.escalacoes[dono].jogadores[filtro]
  const validos = minhaVez ? new Set(opcoesValidas(draft, ctx)) : new Set<string>()
  const maestria = (c: Campeao) => jogador.maestrias[c.id] ?? 0
  const lista = mundo.campeoes.filter((c) => jogaNaPosicao(c, filtro)).sort((a, b) => maestria(b) - maestria(a))

  function motivo(c: Campeao): string | null {
    const jogo = dia.serie.jogos.findIndex((j) => POSICOES.some((p) => j.campeoes.azul[p] === c.id || j.campeoes.vermelho[p] === c.id))
    if (jogo >= 0 && draft.bloqueados.includes(c.id)) return `Usado no jogo ${jogo + 1}`
    if ([...bans('azul'), ...bans('vermelho')].includes(c.id)) return 'Banido'
    if ([...picks('azul'), ...picks('vermelho')].includes(c.id)) return 'Escolhido'
    return minhaVez && !validos.has(c.id) ? 'Faltaria posição' : null
  }
  const confirmar = (id: string) => enviar({ tipo: 'campeao', id })
  const numero = contar(vez.tipo, vez.lado) + 1
  const total = vezes.filter((v) => v.tipo === vez.tipo && v.lado === vez.lado).length
  const opinioes = minhaVez ? dia.opinioes : []

  return (
    <main className="tela draft">
      <Coluna dia={dia} lado={eu} voce ocupadas={ocupadas(eu)} escalacao={ctx.escalacoes[eu]} campeao={campeao} atual={minhaVez && !banindo ? filtro : null} />
      <section className="centro">
        <div className="vez">
          <h1>{!minhaVez ? 'Vez do rival' : banindo ? `Seu ban, ${numero} de ${total}` : `Sua escolha, ${numero} de ${total}`}</h1>
          {minhaVez && dia.preparo.relogio && (
            <Relogio key={draft.passo} correndo={visivel} acabar={() => confirmar(selecionado ?? sugestaoIA(dia))} />
          )}
          {minhaVez && (simulando
            ? <button onClick={() => enviar({ tipo: 'simularDraft' })}>Confirmar simulação</button>
            : <button onClick={() => setSimulando(true)}>Simular o resto</button>)}
          {minhaVez && selecionado && (
            <button className="principal" onClick={() => confirmar(selecionado)}>{banindo ? 'Banir' : 'Escolher'} {campeao(selecionado).nome}</button>
          )}
        </div>
        <div className="bans">
          <p data-testid="bans-meus"><b>Bans:</b> {bans(eu).map((id) => campeao(id).nome).join(', ')}</p>
          <p data-testid="bans-rival"><b>Bans:</b> {bans(rival).map((id) => campeao(id).nome).join(', ')}</p>
        </div>
        <div className="filtros" role="tablist" aria-label={banindo ? 'Posição do rival' : 'Posição'}>
          {POSICOES.map((p) => (
            <button key={p} role="tab" aria-selected={p === filtro} onClick={() => setPosicao(p)}>
              {NOME_POSICAO[p]}<small>{ctx.escalacoes[dono].jogadores[p].nick}</small>
            </button>
          ))}
        </div>
        <div className="grade" role="listbox" aria-label="Campeões" key={filtro + draft.passo}>
          {lista.map((c) => {
            const porque = motivo(c)
            return (
              <button key={c.id} role="option" aria-selected={c.id === selecionado} aria-disabled={porque !== null || !minhaVez}
                className={porque ? 'fora' : ''} style={{ background: porque ? undefined : COR_CLASSE[c.classe] }}
                onClick={() => { if (!porque && minhaVez) setSelecionado(c.id) }}>
                <span>{c.nome}</span><small>{porque ?? nivelMaestria(maestria(c)).nome}</small>
              </button>
            )
          })}
        </div>
        {selecionado && <Detalhe c={campeao(selecionado)} />}
        {opinioes.length > 0 && (
          <div className={`opinioes${selecionado ? ' cede' : ''}`}>
            {opinioes.map((o) => (
              <button key={o.autor.tipo} onClick={() => {
                const c = campeao(o.campeaoId)
                if (!jogaNaPosicao(c, filtro)) setPosicao(c.posicao)
                setSelecionado(c.id)
              }}>
                <b>{o.autor.tipo === 'analista' ? 'Analista' : nick(ctx.escalacoes[eu], o.autor.jogadorId)}</b> {o.texto}
              </button>
            ))}
          </div>
        )}
      </section>
      <Coluna dia={dia} lado={rival} ocupadas={ocupadas(rival)} escalacao={ctx.escalacoes[rival]} campeao={campeao} atual={null} />
    </main>
  )
}

const nick = (e: Escalacao, id: string) => Object.values(e.jogadores).find((j) => j.id === id)!.nick

function Coluna({ dia, lado, voce = false, ocupadas, escalacao, campeao, atual }: {
  dia: Dia; lado: Lado; voce?: boolean; ocupadas: Partial<Record<Posicao, string>>; escalacao: Escalacao
  campeao: (id: string) => Campeao; atual: Posicao | null
}) {
  const time = dia.serie.config.mundo.times.find((t) => t.id === escalacao.timeId)!
  return (
    <section className={`time ${lado} ${voce ? 'meu' : 'dele'}`} aria-label={time.nome}>
      <h2><span>{time.nome}</span>{voce && <span className="voce">Você</span>}</h2>
      {POSICOES.map((p) => {
        const id = ocupadas[p]
        const j = escalacao.jogadores[p]
        return (
          <div key={p} className={`vaga${p === atual && !id ? ' atual' : ''}`}>
            {id ? <strong>{campeao(id).nome}</strong> : p === atual && <strong>Escolhendo</strong>}
            <small>{j.nick}, {id ? nivelMaestria(j.maestrias[id] ?? 0).nome.toLowerCase() : NOME_POSICAO[p].toLowerCase()}</small>
          </div>
        )
      })}
    </section>
  )
}

function Detalhe({ c }: { c: Campeao }) {
  const fase = (['inicio', 'meio', 'fim'] as const).reduce((a, b) => (c.forca[b] > c.forca[a] ? b : a))
  const fortes = [...FUNCOES].sort((a, b) => c.funcoes[b] - c.funcoes[a]).slice(0, 2).map((f) => NOME_FUNCAO[f])
  return (
    <p className="detalhe">
      <b>{NOME_CLASSE[c.classe]}</b>, {NOME_DANO[c.dano]}, {NOME_FASE[fase]}. Bom em {fortes.join(' e ')}. Traço: {NOME_TRACO[c.traco]}.
    </p>
  )
}

function Relogio({ correndo, acabar }: { correndo: boolean; acabar: () => void }) {
  const [resta, setResta] = useState(SEGUNDOS)
  useEffect(() => {
    if (!correndo) return
    if (resta === 0) return acabar()
    const t = setTimeout(() => setResta(resta - 1), 1000)
    return () => clearTimeout(t)
    // `acabar` muda a cada desenho; incluí-la reiniciaria a contagem do segundo.
  }, [correndo, resta])
  return <span className="relogio" role="timer" aria-label={`${resta} segundos`}>{resta}</span>
}
