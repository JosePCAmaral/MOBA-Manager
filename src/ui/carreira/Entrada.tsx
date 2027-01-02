import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { VAGAS, type Abertura, type Carreiras, type ResumoCarreira } from '../../save/carreiras'
import type { Time } from '../../tipos'
import { entregar } from '../baixar'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { nomeDoArquivo, nomeDoDia, TAMANHO_DO_NOME } from '../nomes'
import { BotaoSom } from '../som/ComSom'
import './carreira.css'
import './entrada.css'

type Janela =
  | { tipo: 'renomear' | 'excluir'; r: ResumoCarreira }
  | { tipo: 'mensagem'; titulo: string; texto: string }

/** Três credenciais, uma por carreira, penduradas na estrutura do ginásio. */
export function Entrada({ carreiras, abrir, nova, amistoso }: {
  carreiras: Carreiras
  abrir: (vaga: number, a: Extract<Abertura, { ok: true }>) => void
  nova: (vaga: number) => void
  amistoso: () => void
}) {
  const [lista, setLista] = useState<ResumoCarreira[] | 'erro' | null>(null)
  const [janela, setJanela] = useState<Janela | null>(null)
  /** A vaga com o menu dos três pontos aberto. */
  const [menu, setMenu] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const vagaDoArquivo = useRef(1)
  const listar = useCallback(() => carreiras.listar().then(setLista, () => setLista('erro')), [carreiras])
  useEffect(() => { void listar() }, [listar])
  useTelaNova(lista === null ? 'lendo' : String(menu))

  const falhou = (titulo: string, texto = 'O aparelho não respondeu. Tente de novo.') => setJanela({ tipo: 'mensagem', titulo, texto })
  /** Um pedido por vez: um toque duplo não abre nem apaga duas vezes. */
  async function fazer(titulo: string, pedido: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    try {
      await pedido()
    } catch {
      falhou(titulo)
    } finally {
      setOcupado(false)
    }
  }
  const entrar = (vaga: number) => fazer('A carreira não abriu', async () => {
    const r = await carreiras.abrir(vaga)
    if (r.ok) abrir(vaga, r)
    else falhou('A carreira não abriu', r.motivo)
  })
  const importar = (vaga: number, arquivo: Blob) => fazer('A carreira não foi importada', async () => {
    // Vale a vaga que o jogador viu, e não a de agora: outra aba pode ter mexido nela.
    const r = await carreiras.importar(vaga, arquivo, daVaga(vaga)?.revisao ?? null)
    if (!r.ok) {
      falhou('A carreira não foi importada', r.motivo)
      return void listar()
    }
    await listar()
  })
  const mudouEmOutraAba = (titulo: string) => falhou(titulo, 'Ela mudou em outra aba. Confira as carreiras e tente de novo.')
  const exportar = (r: ResumoCarreira) => fazer('A carreira não foi exportada', async () => entregar(await carreiras.exportar(r.vaga), nomeDoArquivo(r.manager, r.temporada)))
  const renomear = (r: ResumoCarreira, nome: string) => fazer('O técnico não foi renomeado', async () => {
    if ((await carreiras.renomear(r.vaga, r.revisao, nome)) === 'ok') setJanela(null)
    else mudouEmOutraAba('O técnico não foi renomeado')
    await listar()
  })
  const excluir = (r: ResumoCarreira) => fazer('A carreira não foi excluída', async () => {
    if ((await carreiras.apagar(r.vaga, r.revisao)) === 'ok') setJanela(null)
    else mudouEmOutraAba('A carreira não foi excluída')
    await listar()
  })
  const pedirArquivo = (vaga: number) => {
    vagaDoArquivo.current = vaga
    campo.current!.click()
  }
  const daVaga = (vaga: number) => (Array.isArray(lista) ? lista.find((r) => r.vaga === vaga) : undefined)

  return (
    <main className="tela entrada">
      <Palco />
      <header>
        <h1>Selecione sua carreira</h1>
        {Array.isArray(lista) && <p>{lista.length} de {VAGAS.length} vagas ocupadas</p>}
      </header>
      {lista === 'erro' && <p className="sem-guarda">Este aparelho não deixa o jogo guardar carreiras. Confira se o navegador não está em modo privado. O amistoso funciona.</p>}
      {Array.isArray(lista) && (
        <ul className="credenciais" aria-label="Carreiras">
          {VAGAS.map((vaga) => {
            const r = daVaga(vaga)
            return (
              <li key={vaga} className={r ? 'ocupada' : 'livre'}>
                <Cordao time={r?.time} />
                {r ? (
                  <>
                    <button className="cartao" disabled={ocupado} aria-label={`Carreira de ${r.manager}, ${r.time.nome}`} onClick={() => void entrar(vaga)}>
                      <span className="numero-da-vaga">Vaga {vaga}</span>
                      <span className="dono-da-vaga">
                        <span className="caixa-do-escudo"><Escudo time={r.time} /></span>
                        <span><span className="clube-da-vaga"><b>{r.time.sigla}</b> <span>{r.time.nome}</span></span><strong>{r.manager}</strong></span>
                      </span>
                      <span className="situacao">
                        <span className="calendario"><small>Calendário</small><b>Temporada {r.temporada}</b><span>{nomeDoDia(r.dia)}</span></span>
                        {r.disputa && (
                          <span className={r.disputa.campanha ? 'disputa com-lugar' : 'disputa'}>
                            <small>{r.disputa.competicao}</small>
                            <b>{r.disputa.campanha ? `${r.disputa.campanha.lugar}º lugar` : r.disputa.fase}</b>
                            {r.disputa.campanha && <span>{r.disputa.campanha.vitorias}V {r.disputa.campanha.derrotas}D</span>}
                          </span>
                        )}
                      </span>
                      <span className="seguir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12-7.500Z" fill="currentColor" /></svg>Continuar carreira</span>
                    </button>
                    <button className="mais" aria-label={`Opções da carreira de ${r.manager}`} aria-expanded={menu === vaga} onClick={() => setMenu(menu === vaga ? null : vaga)}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2.4" /><circle cx="12" cy="12" r="2.4" /><circle cx="19" cy="12" r="2.4" /></g></svg>
                    </button>
                    {menu === vaga && (
                      <MenuDaVaga fechar={() => setMenu(null)}>
                        <button disabled={ocupado} onClick={() => void exportar(r)}>Exportar save</button>
                        <button onClick={() => setJanela({ tipo: 'renomear', r })}>Renomear técnico</button>
                        <button className="excluir" onClick={() => setJanela({ tipo: 'excluir', r })}>Excluir carreira</button>
                      </MenuDaVaga>
                    )}
                  </>
                ) : (
                  <>
                    <button className="cartao" aria-label={`Nova carreira na vaga ${vaga}`} onClick={() => nova(vaga)}>
                      <span className="numero-da-vaga">Vaga {vaga}</span>
                      <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 17v26M17 30h26" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /></svg>
                      <strong>Nova carreira</strong>
                      <span className="convite">Assuma um clube, contrate jogadores e dispute o título</span>
                    </button>
                    <button className="importar" aria-label={`Importar na vaga ${vaga}`} disabled={ocupado} onClick={() => pedirArquivo(vaga)}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 19.500h14" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      Importar save
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <footer>
        <strong>MOBA Manager</strong>
        <BotaoSom />
        <button className="amistoso" onClick={amistoso}>Amistoso</button>
      </footer>
      <input ref={campo} type="file" hidden onChange={(e) => {
        const arquivo = e.target.files?.[0]
        // Sem limpar, escolher o mesmo arquivo outra vez não avisaria.
        e.target.value = ''
        if (arquivo) void importar(vagaDoArquivo.current, arquivo)
      }} />

      {janela?.tipo === 'mensagem' && <Folha titulo={janela.titulo} botao="Fechar" fechar={() => setJanela(null)}><p>{janela.texto}</p></Folha>}
      {janela?.tipo === 'renomear' && (
        <Folha titulo="Renomear técnico" botao="Cancelar" fechar={() => setJanela(null)}>
          <Renomear r={janela.r} ocupado={ocupado} salvar={(nome) => void renomear(janela.r, nome)} />
        </Folha>
      )}
      {janela?.tipo === 'excluir' && (
        <Folha titulo="Excluir carreira" botao="Cancelar" fechar={() => setJanela(null)}>
          <p>A carreira de {janela.r.manager} no {janela.r.time.nome} será apagada deste aparelho. Não dá para desfazer.</p>
          <div className="botoes"><button className="perigo" disabled={ocupado} onClick={() => void excluir(janela.r)}>Excluir para sempre</button></div>
        </Folha>
      )}
    </main>
  )
}

/** As opções de uma carreira, ao lado dos três pontos. Fecha ao escolher, tocando fora ou com Esc. */
function MenuDaVaga({ fechar, children }: { fechar: () => void; children: ReactNode }) {
  const pontos = useRef(document.activeElement).current
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      fechar()
      if (pontos instanceof HTMLElement) pontos.focus()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  })
  return (
    <>
      <div className="fora-do-menu" onClick={fechar} />
      <div className="menu-da-vaga" onClick={fechar}>{children}</div>
    </>
  )
}

function Renomear({ r, ocupado, salvar }: { r: ResumoCarreira; ocupado: boolean; salvar: (nome: string) => void }) {
  const [texto, setTexto] = useState(r.manager)
  const nome = texto.trim()
  const pode = nome !== '' && nome !== r.manager && !ocupado
  return (
    <form className="renomear" onSubmit={(e) => { e.preventDefault(); if (pode) salvar(nome) }}>
      <label>Nome do técnico
        <input value={texto} maxLength={TAMANHO_DO_NOME} autoComplete="off" autoCapitalize="words" enterKeyHint="done" onChange={(e) => setTexto(e.target.value)} />
      </label>
      <button className="salvar" disabled={!pode}>Salvar</button>
    </form>
  )
}

/** O cordão tem as cores do time. Em uma vaga livre, é cinza e sem costura. */
const Cordao = ({ time }: { time: Time | undefined }) => (
  <svg className="cordao" viewBox="0 0 110 74" aria-hidden="true">
    <path d="M10 0 55 56 100 0" fill="none" stroke="#ffffff38" strokeWidth="21" />
    <path d="M10 0 55 56 100 0" fill="none" stroke={time?.cor1 ?? '#222a3d'} strokeWidth="18" />
    {time && <path d="M10 0 55 56 100 0" fill="none" stroke={time.cor2} strokeWidth="1.600" strokeDasharray="4 4" />}
    <rect x="36" y="46" width="38" height="9" rx="2" fill="#434655" stroke="#8d90a0" />
    <rect x="48" y="54" width="14" height="17" rx="3" fill="#2d3449" stroke="#c3c6d7" strokeWidth="1.400" />
  </svg>
)
