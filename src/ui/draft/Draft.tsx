import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { contextoDraft, meuLado, sugestaoIA, type Acao, type Dia } from '../../dia/dia'
import { distribuirParcial, jogaNaPosicao, opcoesValidas, outroLado } from '../../motor/draft'
import { indexar, obterCampeao } from '../../motor/indice'
import { nivelMaestria } from '../../motor/jogador'
import type { Opiniao } from '../../motor/opinioes'
import { FUNCOES, POSICOES, type Campeao, type Escalacao, type Lado, type Posicao } from '../../tipos'
import { BustoCampeao, RetratoCampeao } from '../comum/Campeao'
import { Escudo } from '../comum/Escudo'
import { Palco } from '../comum/Palco'
import { BustoJogador } from '../comum/Rosto'
import { SetaPatch } from '../comum/SetaPatch'
import { useTelaNova } from '../comum/ToqueSeguro'
import { SetaVoltar } from '../comum/Voltar'
import { useVisivel } from '../comum/useVisivel'
import { COR_NIVEL, NOME_CLASSE, NOME_DANO, NOME_FASE, NOME_FUNCAO, NOME_POSICAO, NOME_TRACO } from '../nomes'
import './draft.css'
import { Posicoes } from './Posicoes'

const RITMO_RIVAL = 600
const SEGUNDOS = 30
type Aba = Posicao | 'todos'
/** Para comparar nomes sem ligar para acento, maiúscula ou espaço nas pontas. */
const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const ABAS: [Aba, string][] = [['todos', 'Todos'], ...POSICOES.map((p): [Aba, string] => [p, NOME_POSICAO[p]])]

/** Mostra o draft até o passo `visto`, para as ações do rival aparecerem uma a uma. */
export function Draft({ dia, enviar, pausar }: { dia: Dia; enviar: (a: Acao) => void; pausar: () => void }) {
  const draft = dia.draft!
  const { mundo, patch } = dia.serie.config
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

  const [aba, setAba] = useState<Aba | null>(null)
  /** O texto da busca, ou nulo com a busca fechada. */
  const [busca, setBusca] = useState<string | null>(null)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [simulando, setSimulando] = useState(false)
  useEffect(() => {
    // Cada vez sugere uma posição em aberto, menos para quem prefere ver todos.
    setAba((a) => (a === 'todos' ? a : null))
    setBusca(null)
    setSelecionado(null)
    setSimulando(false)
  }, [draft.passo])

  const minhaVez = dia.fase === 'draft' && mostrado === draft.passo
  useTelaNova(`${draft.passo} ${minhaVez} ${simulando}`)

  if (dia.fase === 'posicoes' && mostrado >= draft.passo) return <Posicoes dia={dia} enviar={enviar} pausar={pausar} />

  const vez = vezes[mostrado] ?? vezes.at(-1)!
  const banindo = vez.tipo === 'ban'
  // Num ban, interessa quem do rival joga bem com o campeão.
  const dono: Lado = banindo ? rival : eu
  const abertas = POSICOES.filter((p) => !ocupadas(dono)[p])
  const filtro = busca !== null ? 'todos' : aba ?? abertas[0] ?? 'topo'
  const validos = minhaVez ? new Set(opcoesValidas(draft, ctx)) : new Set<string>()
  // Em Todos, vale a maestria de quem jogaria melhor com o campeão na posição dele.
  const maestria = (c: Campeao) =>
    Math.max(...POSICOES.filter((p) => (filtro === 'todos' ? jogaNaPosicao(c, p) : p === filtro)).map((p) => ctx.escalacoes[dono].jogadores[p].maestrias[c.id] ?? 0))
  const lista = filtro === 'todos'
    ? mundo.campeoes.filter((c) => simples(c.nome).includes(simples(busca ?? ''))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    : mundo.campeoes.filter((c) => jogaNaPosicao(c, filtro)).sort((a, b) => maestria(b) - maestria(a))
  const verAba = (a: Aba) => {
    setAba(a)
    setBusca(null)
    setSelecionado(null)
  }

  /** O que o rival fez desde a minha última vez, com nomes. */
  function novidadeDoRival(): string | null {
    let de = mostrado
    while (de > 0 && vezes[de - 1]!.lado === rival) de--
    const feitas = vezes.slice(de, mostrado)
    if (feitas.length === 0) return null
    const { tipo } = feitas.at(-1)!
    const quantas = feitas.filter((v) => v.tipo === tipo).length
    const nomes = (tipo === 'ban' ? bans(rival) : picks(rival)).slice(-quantas).map((id) => campeao(id).nome)
    return `Rival ${tipo === 'ban' ? 'baniu' : 'pegou'} ${nomes.join(' e ')}`
  }

  function motivo(c: Campeao): string | null {
    const jogo = dia.serie.jogos.findIndex((j) => POSICOES.some((p) => j.campeoes.azul[p] === c.id || j.campeoes.vermelho[p] === c.id))
    if (jogo >= 0 && draft.bloqueados.includes(c.id)) return `Usado no jogo ${jogo + 1}`
    if (bans(eu).includes(c.id)) return 'Seu ban'
    if (bans(rival).includes(c.id)) return 'Ban do rival'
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
      escolhe={minhaVez && dono === lado} filtro={filtro} filtrar={verAba} pausar={pausar} />
  )

  const opiniao = (o: Opiniao) => {
    const autor = o.autor.tipo === 'jogador' ? jogadorDe(ctx.escalacoes[eu], o.autor.jogadorId) : null
    return (
      <button key={o.autor.tipo} onClick={() => {
        const c = campeao(o.campeaoId)
        if (filtro !== 'todos' && !jogaNaPosicao(c, filtro)) setAba(c.posicao)
        setSelecionado(c.id)
      }}>
        <svg viewBox="16 6 68 68" aria-hidden="true">
          <rect x="16" y="6" width="68" height="68" fill={autor ? '#2b6ea8' : '#8a6a1d'} />
          {autor ? <BustoJogador id={autor.id} cor={time(eu).cor1} cor2={time(eu).cor2} /> : <Analista />}
        </svg>
        <span><b>{autor?.nick ?? 'Analista'}:</b> <span>{o.texto}</span></span>
      </button>
    )
  }

  return (
    <main className={`tela draft${banindo ? ' banindo' : ''}`}>
      <Palco luz={vez.lado} invertido={eu === 'vermelho'} />
      {coluna(eu)}
      <section className="centro">
        <header className="vez">
          <Bans lado={eu} ids={bans(eu)} campeao={campeao} teste="bans-meus" />
          <div>
            <h1>{!minhaVez ? 'Vez do rival' : banindo ? `Seu ban, ${numero} de ${total}` : `Sua escolha, ${numero} de ${total}`}</h1>
            <p>{!minhaVez ? (banindo ? 'Está banindo' : 'Está escolhendo') : novidadeDoRival() ?? (banindo ? 'Tire um campeão do rival' : 'Monte o seu time')}</p>
          </div>
          {minhaVez && dia.preparo.relogio && (
            <Relogio key={draft.passo} correndo={visivel} acabar={() => confirmar(selecionado ?? sugestaoIA(dia))} />
          )}
          <Bans lado={rival} ids={bans(rival)} campeao={campeao} teste="bans-rival" />
        </header>
        <div className="abas">
          {busca === null ? (
            <div role="tablist" aria-label="Campeões por posição">
              {ABAS.map(([a, nome]) => <button key={a} role="tab" aria-selected={a === filtro} onClick={() => verAba(a)}>{nome}</button>)}
            </div>
          ) : (
            <input type="search" aria-label="Nome do campeão" placeholder="Nome do campeão" autoFocus autoComplete="off" autoCorrect="off" enterKeyHint="search"
              value={busca} onChange={(ev) => { setBusca(ev.target.value); setSelecionado(null) }}
              onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') setBusca(null) }} />
          )}
          <button className="lupa" aria-label={busca === null ? 'Buscar campeão' : 'Fechar busca'} onClick={() => { setBusca(busca === null ? '' : null); setSelecionado(null) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={busca === null ? 'M10.5 4a6.500 6.500 0 1 0 .1 0ZM15.500 15.500 21 21' : 'M5 5 19 19M19 5 5 19'} fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="grade" role="listbox" aria-label="Campeões" key={filtro + draft.passo}>
          {lista.map((c) => {
            const porque = motivo(c)
            const nivel = nivelMaestria(maestria(c)).nome
            return (
              <button key={c.id} role="option" aria-selected={c.id === selecionado} aria-disabled={porque !== null || !minhaVez}
                className={porque ? 'fora' : ''} style={{ '--nivel': COR_NIVEL[nivel] } as CSSProperties}
                onClick={() => { if (!porque && minhaVez) setSelecionado(c.id === selecionado ? null : c.id) }}>
                <RetratoCampeao campeao={c} forma="hexagono" riscado={porque !== null} />
                <span>{c.nome}</span>{patch[c.id] ? <SetaPatch valor={patch[c.id]!} /> : null}<small>{porque ?? nivel}</small>
              </button>
            )
          })}
          {lista.length === 0 && <p>Nenhum campeão com esse nome.</p>}
        </div>
        <div className={`painel${escolhido ? ' aberto' : ''}`}>
          {escolhido ? (
            <>
              <RetratoCampeao key={escolhido.id} campeao={escolhido} forma="escudo" borda="#f59e0b" />
              <Detalhe c={escolhido} />
              <button className="principal" aria-label={`${banindo ? 'Banir' : 'Escolher'} ${escolhido.nome}`} onClick={() => confirmar(escolhido.id)}>{banindo ? 'Banir' : 'Escolher'}</button>
            </>
          ) : minhaVez && (
            <>
              {simulando ? <p>O resto do draft será feito pela comissão técnica, e a partida começa.</p>
                : opinioes.length === 0 ? <p>Toque em um campeão para {banindo ? 'banir' : 'escolher'}.</p>
                : <div className="opinioes">{opinioes.map(opiniao)}</div>}
              {simulando
                ? <button className="principal" onClick={() => enviar({ tipo: 'simularDraft' })}>Confirmar simulação</button>
                : <button className="simular" onClick={() => setSimulando(true)}>Simular o resto</button>}
            </>
          )}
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

function Bans({ ids, lado, campeao, teste }: { lado: Lado; ids: string[]; campeao: (id: string) => Campeao; teste: string }) {
  return (
    <ul className="bans" data-testid={teste} aria-label={teste === 'bans-meus' ? 'Seus bans' : 'Bans do rival'}>
      {ids.map((id) => <li key={id} title={campeao(id).nome}><RetratoCampeao campeao={campeao(id)} forma="circulo" borda={lado === 'azul' ? '#6db8ff' : '#ff8f99'} riscado /><span className="oculto">{campeao(id).nome}</span></li>)}
    </ul>
  )
}

function Coluna({ dia, lado, voce = false, ocupadas, escalacao, campeao, escolhe, filtro, filtrar, pausar }: {
  dia: Dia; lado: Lado; voce?: boolean; ocupadas: Partial<Record<Posicao, string>>; escalacao: Escalacao
  campeao: (id: string) => Campeao
  /** Se tocar em um jogador desta coluna mostra os campeões da posição dele. */
  escolhe: boolean; filtro: Aba; filtrar: (p: Posicao) => void
  /** O nome do meu time é o caminho para sair da série. */
  pausar: () => void
}) {
  const time = dia.serie.config.mundo.times.find((t) => t.id === escalacao.timeId)!
  return (
    <section className={`time ${lado} ${voce ? 'meu' : 'dele'}`} aria-label={time.nome}>
      {voce
        ? <h2><button aria-label="Sair da série" title="Sair da série" onClick={pausar}><SetaVoltar /><Escudo time={time} /></button><span>{time.nome}</span><span className="voce">Você</span></h2>
        : <h2><Escudo time={time} /><span>{time.nome}</span></h2>}
      <div>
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
          const classe = `vaga${id ? ' cheia' : ''}${escolhe && p === filtro ? ' atual' : ''}`
          return escolhe
            ? <button key={p} aria-pressed={p === filtro} aria-label={`${NOME_POSICAO[p]}, ${j.nick}${id ? `, ${campeao(id).nome}` : ''}`} className={classe} onClick={() => filtrar(p)}>{conteudo}</button>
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
