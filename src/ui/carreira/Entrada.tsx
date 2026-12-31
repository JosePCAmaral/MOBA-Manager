import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { VAGAS, type Abertura, type Carreiras, type ResumoCarreira } from '../../save/carreiras'
import { entregar } from '../baixar'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { Palco } from '../comum/Palco'
import { useTelaNova } from '../comum/ToqueSeguro'
import { nomeDoArquivo, nomeDoDia } from '../nomes'
import { BotaoSom } from '../som/ComSom'
import './carreira.css'

type Janela =
  | { tipo: 'opcoes'; r: ResumoCarreira; confirmando: boolean }
  | { tipo: 'substituir'; r: ResumoCarreira; arquivo: Blob }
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
  const [ocupado, setOcupado] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const vagaDoArquivo = useRef(1)
  const listar = useCallback(() => carreiras.listar().then(setLista, () => setLista('erro')), [carreiras])
  useEffect(() => { void listar() }, [listar])
  useTelaNova(lista === null ? 'lendo' : '')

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
    setJanela(null)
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
      <header><h1>MOBA Manager</h1></header>
      {lista === 'erro' && <p className="sem-guarda">Este aparelho não deixa o jogo guardar carreiras. Confira se o navegador não está em modo privado. O amistoso funciona.</p>}
      {Array.isArray(lista) && (
        <ul className="credenciais" aria-label="Carreiras">
          {VAGAS.map((vaga) => {
            const r = daVaga(vaga)
            return (
              <li key={vaga} className={r ? 'ocupada' : 'livre'}>
                <Cordao cor={r?.time.cor1 ?? '#3f7694'} />
                {r ? (
                  <>
                    <button className="cartao" disabled={ocupado} aria-label={`Carreira de ${r.manager}, ${r.time.nome}`} onClick={() => void entrar(vaga)}>
                      <Escudo time={r.time} />
                      <strong>{r.manager}</strong>
                      <span>{r.time.nome}</span>
                      <small>Temporada {r.temporada}<br />{nomeDoDia(r.dia)}</small>
                    </button>
                    <button className="mais" aria-label={`Opções da carreira de ${r.manager}`} onClick={() => setJanela({ tipo: 'opcoes', r, confirmando: false })}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2.4" /><circle cx="12" cy="12" r="2.4" /><circle cx="19" cy="12" r="2.4" /></g></svg>
                    </button>
                  </>
                ) : (
                  <>
                    <button className="cartao" aria-label={`Nova carreira na vaga ${vaga}`} onClick={() => nova(vaga)}>
                      <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 12v36M12 30h36" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /></svg>
                      <strong>Nova carreira</strong>
                    </button>
                    <button className="importar" aria-label={`Importar na vaga ${vaga}`} disabled={ocupado} onClick={() => pedirArquivo(vaga)}>Importar</button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <footer><BotaoSom /><button onClick={amistoso}>Amistoso</button></footer>
      <input ref={campo} type="file" hidden onChange={(e) => {
        const arquivo = e.target.files?.[0]
        // Sem limpar, escolher o mesmo arquivo outra vez não avisaria.
        e.target.value = ''
        if (!arquivo) return
        const r = daVaga(vagaDoArquivo.current)
        if (r) setJanela({ tipo: 'substituir', r, arquivo })
        else void importar(vagaDoArquivo.current, arquivo)
      }} />

      {janela?.tipo === 'mensagem' && <Folha titulo={janela.titulo} botao="Fechar" fechar={() => setJanela(null)}><p>{janela.texto}</p></Folha>}
      {janela?.tipo === 'substituir' && (
        <Folha titulo="Substituir a carreira" botao="Cancelar" fechar={() => setJanela(null)}>
          <p>A carreira de {janela.r.manager} no {janela.r.time.nome} será substituída pela do arquivo. Não dá para desfazer.</p>
          <Botoes><button className="perigo" disabled={ocupado} onClick={() => void importar(janela.r.vaga, janela.arquivo)}>Substituir</button></Botoes>
        </Folha>
      )}
      {janela?.tipo === 'opcoes' && (
        <Folha titulo={janela.r.manager} botao="Fechar" fechar={() => setJanela(null)}>
          <Opcoes
            r={janela.r} confirmando={janela.confirmando} ocupado={ocupado} confirmar={(confirmando) => setJanela({ ...janela, confirmando })}
            exportar={() => void fazer('A carreira não foi exportada', async () => entregar(await carreiras.exportar(janela.r.vaga), nomeDoArquivo(janela.r.manager, janela.r.temporada)))}
            importar={() => pedirArquivo(janela.r.vaga)}
            apagar={() => void fazer('A carreira não foi apagada', async () => {
              if ((await carreiras.apagar(janela.r.vaga, janela.r.revisao)) === 'ok') setJanela(null)
              else falhou('A carreira não foi apagada', 'Ela mudou em outra aba. Confira as carreiras e tente de novo.')
              await listar()
            })}
          />
        </Folha>
      )}
    </main>
  )
}

const Botoes = ({ children }: { children: ReactNode }) => <div className="botoes">{children}</div>

function Opcoes({ r, confirmando, ocupado, confirmar, exportar, importar, apagar }: {
  r: ResumoCarreira; confirmando: boolean; ocupado: boolean; confirmar: (sim: boolean) => void
  exportar: () => void; importar: () => void; apagar: () => void
}) {
  useTelaNova(String(confirmando))
  if (confirmando) {
    return (
      <>
        <p>A carreira de {r.manager} no {r.time.nome} será apagada deste aparelho. Não dá para desfazer.</p>
        <Botoes>
          <button onClick={() => confirmar(false)}>Cancelar</button>
          <button className="perigo" disabled={ocupado} onClick={apagar}>Apagar para sempre</button>
        </Botoes>
      </>
    )
  }
  return (
    <>
      <p>Exportar cria um arquivo com a carreira, para guardar uma cópia ou abrir em outro aparelho.</p>
      <Botoes>
        <button disabled={ocupado} onClick={exportar}>Exportar</button>
        <button disabled={ocupado} onClick={importar}>Importar</button>
        <button onClick={() => confirmar(true)}>Apagar</button>
      </Botoes>
    </>
  )
}

const Cordao = ({ cor }: { cor: string }) => (
  <svg className="cordao" viewBox="0 0 80 90" preserveAspectRatio="none" aria-hidden="true">
    <path d="M14 0 40 78 66 0" fill="none" stroke="#07131c" strokeWidth="13" /><path d="M14 0 40 78 66 0" fill="none" stroke={cor} strokeWidth="9" />
    <rect x="31" y="70" width="18" height="18" rx="4" fill="#d7e3ea" stroke="#07131c" strokeWidth="2" />
  </svg>
)
