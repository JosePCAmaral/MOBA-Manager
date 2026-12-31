import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { contextoDraft, meuLado, sugestaoIA, type Acao, type Dia } from '../../dia/dia'
import { distribuirParcial, jogaNaPosicao, opcoesValidas, outroLado } from '../../motor/draft'
import { indexar, obterCampeao } from '../../motor/indice'
import { nivelMaestria } from '../../motor/jogador'
import { FUNCOES, POSICOES, type Campeao, type Escalacao, type Lado, type Posicao } from '../../tipos'
import { BustoCampeao, RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { BustoJogador } from '../comum/Rosto'
import { useVisivel } from '../comum/useVisivel'
import { COR_NIVEL, NOME_CLASSE, NOME_DANO, NOME_FASE, NOME_FUNCAO, NOME_POSICAO, NOME_TRACO } from '../nomes'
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
  const vez = vezes[mostrado] ?? vezes.at(-1)!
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
  const time = (l: Lado) => mundo.times.find((x) => x.id === ctx.escalacoes[l].timeId)!
  const confirmar = (id: string) => enviar({ tipo: 'campeao', id })
  const numero = contar(vez.tipo, vez.lado) + 1
  const total = vezes.filter((v) => v.tipo === vez.tipo && v.lado === vez.lado).length
  const opinioes = minhaVez ? dia.opinioes : []

  const escolhido = selecionado ? campeao(selecionado) : null
  const coluna = (lado: Lado) => (
    <Coluna dia={dia} lado={lado} voce={lado === eu} ocupadas={ocupadas(lado)} escalacao={ctx.escalacoes[lado]} campeao={campeao}
      filtro={minhaVez && dono === lado ? filtro : null} filtrar={setPosicao} />
  )

  return (
    <main className={`tela draft${banindo ? ' banindo' : ''}`}>
      <Palco luz={vez.lado} invertido={eu === 'vermelho'} />
      {coluna(eu)}
      <section className="centro">
        <header className="vez">
          <Bans ids={bans(eu)} campeao={campeao} teste="bans-meus" />
          <div>
            <h1>{!minhaVez ? 'Vez do rival' : banindo ? `Seu ban, ${numero} de ${total}` : `Sua escolha, ${numero} de ${total}`}</h1>
            <p>{minhaVez ? `${banindo ? 'Contra' : 'Para'} ${jogador.nick}, ${NOME_POSICAO[filtro].toLowerCase()}` : banindo ? 'Está banindo' : 'Está escolhendo'}</p>
          </div>
          {minhaVez && dia.preparo.relogio && (
            <Relogio key={draft.passo} correndo={visivel} acabar={() => confirmar(selecionado ?? sugestaoIA(dia))} />
          )}
          <Bans ids={bans(rival)} campeao={campeao} teste="bans-rival" />
        </header>
        <div className="grade" role="listbox" aria-label="Campeões" key={filtro + draft.passo}>
          {lista.map((c) => {
            const porque = motivo(c)
            const nivel = nivelMaestria(maestria(c)).nome
            return (
              <button key={c.id} role="option" aria-selected={c.id === selecionado} aria-disabled={porque !== null || !minhaVez}
                className={porque ? 'fora' : ''} style={{ '--nivel': COR_NIVEL[nivel] } as CSSProperties}
                onClick={() => { if (!porque && minhaVez) setSelecionado(c.id === selecionado ? null : c.id) }}>
                <RetratoCampeao campeao={c} forma="hexagono" riscado={porque !== null} />
                <span>{c.nome}</span><small>{porque ?? nivel}</small>
              </button>
            )
          })}
        </div>
        <div className={`painel${escolhido ? ' aberto' : ''}`}>
          {escolhido ? (
            <>
              <RetratoCampeao key={escolhido.id} campeao={escolhido} forma="escudo" borda="#ffc93c" />
              <Detalhe c={escolhido} />
              <button className="principal" aria-label={`${banindo ? 'Banir' : 'Escolher'} ${escolhido.nome}`} onClick={() => confirmar(escolhido.id)}>{banindo ? 'Banir' : 'Escolher'}</button>
            </>
          ) : minhaVez && (
            <>
              <p>{simulando ? 'O resto do draft será feito pela comissão técnica, e a partida começa.' : `Toque em um campeão. Para ver outra posição, toque ${banindo ? 'no jogador do rival' : 'no seu jogador'}.`}</p>
              {simulando
                ? <button className="principal" onClick={() => enviar({ tipo: 'simularDraft' })}>Confirmar simulação</button>
                : <button onClick={() => setSimulando(true)}>Simular o resto</button>}
            </>
          )}
        </div>
        <div className="opinioes">
          {opinioes.map((o) => {
            const autor = o.autor.tipo === 'jogador' ? jogadorDe(ctx.escalacoes[eu], o.autor.jogadorId) : null
            return (
              <button key={o.autor.tipo} onClick={() => {
                const c = campeao(o.campeaoId)
                if (!jogaNaPosicao(c, filtro)) setPosicao(c.posicao)
                setSelecionado(c.id)
              }}>
                <svg viewBox="16 6 68 68" aria-hidden="true">
                  <rect x="16" y="6" width="68" height="68" fill={autor ? '#2b6ea8' : '#8a6a1d'} />
                  {autor ? <BustoJogador id={autor.id} cor={time(eu).cor1} cor2={time(eu).cor2} /> : <Analista />}
                </svg>
                <span><b>{autor?.nick ?? 'Analista'}:</b> <span>{o.texto}</span></span>
              </button>
            )
          })}
        </div>
      </section>
      {coluna(rival)}
    </main>
  )
}

const jogadorDe = (e: Escalacao, id: string) => Object.values(e.jogadores).find((j) => j.id === id)!

/** Prancheta da comissão técnica. */
const Analista = () => (
  <><rect x="31" y="19" width="38" height="46" rx="5" fill="#f4ead2" /><rect x="41" y="14" width="18" height="10" rx="4" fill="#5b4310" />
    <path d="M38 35h10M38 44h10M38 53h10" stroke="#8a6a1d" strokeWidth="3" /><path d="M53 54l4-9 4 4 4-13" stroke="#c22c38" strokeWidth="3.5" fill="none" /></>
)

function Bans({ ids, campeao, teste }: { ids: string[]; campeao: (id: string) => Campeao; teste: string }) {
  return (
    <ul className="bans" data-testid={teste} aria-label={teste === 'bans-meus' ? 'Seus bans' : 'Bans do rival'}>
      {ids.map((id) => <li key={id} title={campeao(id).nome}><RetratoCampeao campeao={campeao(id)} forma="circulo" borda="#c9d6de" riscado /><span className="oculto">{campeao(id).nome}</span></li>)}
    </ul>
  )
}

function Coluna({ dia, lado, voce = false, ocupadas, escalacao, campeao, filtro, filtrar }: {
  dia: Dia; lado: Lado; voce?: boolean; ocupadas: Partial<Record<Posicao, string>>; escalacao: Escalacao
  campeao: (id: string) => Campeao
  /** A posição mostrada na grade, quando é nesta coluna que se escolhe a posição. */
  filtro: Posicao | null; filtrar: (p: Posicao) => void
}) {
  const time = dia.serie.config.mundo.times.find((t) => t.id === escalacao.timeId)!
  return (
    <section className={`time ${lado} ${voce ? 'meu' : 'dele'}`} aria-label={time.nome}>
      <h2><Escudo time={time} /><span>{time.nome}</span>{voce && <span className="voce">Você</span>}</h2>
      <div role={filtro ? 'tablist' : undefined} aria-label={filtro ? (voce ? 'Posição' : 'Posição do rival') : undefined}>
        {POSICOES.map((p) => {
          const id = ocupadas[p]
          const j = escalacao.jogadores[p]
          const conteudo = (
            <>
              <svg className="faixa" viewBox="0 0 190 70" preserveAspectRatio="none" aria-hidden="true"><path d="M-9 1H176Q190 1 187 13L175 58Q172 69 160 69H-9Z" vectorEffect="non-scaling-stroke" /></svg>
              <svg className="figura" key={id ?? j.id} viewBox={id ? '4 4 92 80' : '6 0 88 92'} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
                {id ? <BustoCampeao campeao={campeao(id)} /> : <BustoJogador id={j.id} cor={time.cor1} cor2={time.cor2} />}
              </svg>
              <span className="nomes">
                <strong>{id ? campeao(id).nome : j.nick}</strong>
                <small>{id ? j.nick : NOME_POSICAO[p]}</small>
                {id && <small>{nivelMaestria(j.maestrias[id] ?? 0).nome}</small>}
              </span>
            </>
          )
          const classe = `vaga${id ? ' cheia' : ''}${p === filtro ? ' atual' : ''}`
          return filtro
            ? <button key={p} role="tab" aria-selected={p === filtro} aria-label={`${NOME_POSICAO[p]}, ${j.nick}${id ? `, ${campeao(id).nome}` : ''}`} className={classe} onClick={() => filtrar(p)}>{conteudo}</button>
            : <div key={p} className={classe}>{conteudo}</div>
        })}
      </div>
    </section>
  )
}

function Detalhe({ c }: { c: Campeao }) {
  const fase = (['inicio', 'meio', 'fim'] as const).reduce((a, b) => (c.forca[b] > c.forca[a] ? b : a))
  const fortes = [...FUNCOES].sort((a, b) => c.funcoes[b] - c.funcoes[a]).slice(0, 2).map((f) => NOME_FUNCAO[f])
  return (
    <div className="detalhe">
      <h2>{c.nome}<span className="oculto">, traço: </span><span className="etiqueta">{NOME_TRACO[c.traco]}</span></h2>
      <p>{NOME_CLASSE[c.classe]} {NOME_DANO[c.dano]}, {NOME_FASE[fase]}</p>
      <p><span className="oculto">Bom em </span>{fortes.map((f) => <span key={f} className="etiqueta">{f}</span>)}</p>
    </div>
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
