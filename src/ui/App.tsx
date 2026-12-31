import { useMemo, useRef, useState, type ReactNode } from 'react'
import { agir, criarDia, type Acao, type Dia } from '../dia/dia'
import { esquecer, retomar, salvar, type Guarda } from '../dia/save'
import type { Mundo } from '../tipos'
import type { SaidasDaSerie } from './resultado/Resultado'
import './base.css'
import { Escudo } from './comum/Escudo'
import { Palco } from './comum/Palco'
import { ToqueSeguro, useTelaNova } from './comum/ToqueSeguro'
import { VireOCelular } from './comum/VireOCelular'
import { Draft } from './draft/Draft'
import { Lados } from './draft/Lados'
import { Partida } from './partida/Partida'
import { Preparo } from './preparo/Preparo'
import { gravarPreferencias, lerPreferencias } from './preparo/preferencias'

const SEM_GUARDA = 'Este aparelho não está guardando a série. Se fechar o jogo, ela se perde.'

export interface AppProps {
  mundo: Mundo
  /** A série em andamento. */
  guarda: Guarda
  /** As escolhas da última vez. */
  preferencias: Guarda
  criarSemente: () => string
  /** Aviso mostrado só fora da série, para não cobrir o jogo. */
  faixa?: ReactNode
  /** Quanto tempo, em ms, um botão recém-aparecido ignora toques. */
  esperaToque?: number
}

export function App({ mundo, guarda, preferencias, criarSemente, faixa, esperaToque }: AppProps) {
  const inicio = useMemo(() => retomar(guarda), [guarda])
  const [salva, setSalva] = useState(inicio.dia)
  const [aviso, setAviso] = useState(inicio.aviso)
  const [dia, setDia] = useState<Dia | null>(null)
  const atual = useRef<Dia | null>(null)

  function trocar(novo: Dia | null) {
    atual.current = novo
    setDia(novo)
  }
  function guardar(novo: Dia) {
    setAviso(salvar(guarda, novo) ? null : SEM_GUARDA)
    trocar(novo)
  }
  /** Só vale para o dia que está na tela: um segundo toque antes de redesenhar é ignorado. */
  const enviar = (a: Acao) => {
    if (dia && atual.current === dia) guardar(agir(dia, a))
  }

  return (
    <ToqueSeguro espera={esperaToque}>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {dia ? (
        <Tela
          dia={dia} enviar={enviar} concluir={() => esquecer(guarda)}
          sair={() => { setSalva(null); trocar(null) }}
          jogarDeNovo={() => {
            if (atual.current !== dia) return
            // A série usa o mundo em que começou; a próxima, o atual, que pode não ter mais estes times.
            const existe = (id: string) => mundo.times.some((t) => t.id === id)
            if (!existe(dia.preparo.meuTime) || !existe(dia.preparo.rival)) { setSalva(null); return trocar(null) }
            guardar(criarDia(mundo, { ...dia.preparo, semente: criarSemente() }))
          }}
        />
      ) : salva ? (
        <Retomada dia={salva} continuar={() => { trocar(salva) }} apagar={() => { setSalva(null); esquecer(guarda) }} />
      ) : (
        <Preparo
          mundo={mundo}
          inicial={lerPreferencias(preferencias, mundo)}
          jogar={(p) => { gravarPreferencias(preferencias, p); guardar(criarDia(mundo, { ...p, semente: criarSemente() })) }}
        />
      )}
      {!dia && faixa}
      <VireOCelular />
    </ToqueSeguro>
  )
}

function Tela({ dia, enviar, ...saidas }: { dia: Dia; enviar: (a: Acao) => void } & SaidasDaSerie) {
  const chave = dia.serie.config.semente + dia.sementeJogo
  switch (dia.fase) {
    case 'lados':
      return <Lados dia={dia} enviar={enviar} />
    case 'draft':
    case 'posicoes':
      return <Draft key={chave} dia={dia} enviar={enviar} />
    default:
      return <Partida key={chave} dia={dia} enviar={enviar} {...saidas} />
  }
}

function Retomada({ dia, continuar, apagar }: { dia: Dia; continuar: () => void; apagar: () => void }) {
  const [confirmando, setConfirmando] = useState(false)
  useTelaNova(String(confirmando))
  const { mundo, melhorDe } = dia.serie.config
  const time = (id: string) => mundo.times.find((t) => t.id === id)!
  const [meu, rival] = [time(dia.preparo.meuTime), time(dia.preparo.rival)]
  const { a, b } = dia.serie.placar
  const acabou = dia.fase === 'fim'
  return (
    <main className="tela retomada">
      <Palco />
      <h1>
        <span><Escudo time={meu} />{meu.nome}</span>
        <b>{a} a {b}</b>
        <span><Escudo time={rival} />{rival.nome}</span>
      </h1>
      {confirmando ? (
        <>
          <p>A série guardada será apagada.</p>
          <div>
            <button onClick={() => setConfirmando(false)}>Cancelar</button>
            <button className="principal" onClick={apagar}>Apagar e começar outra</button>
          </div>
        </>
      ) : (
        <>
          <p>{acabou ? 'A série terminou. Falta ver o resultado.' : `Série em andamento, MD${melhorDe}, jogo ${a + b + (dia.fase === 'resultado' ? 0 : 1)}.`}</p>
          <div>
            <button onClick={() => setConfirmando(true)}>Começar outra</button>
            <button className="principal" onClick={continuar}>{acabou ? 'Ver resultado' : 'Continuar série'}</button>
          </div>
        </>
      )}
    </main>
  )
}
