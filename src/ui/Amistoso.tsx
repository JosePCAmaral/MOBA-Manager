import { useMemo, useRef, useState, type ReactNode } from 'react'
import { agir, criarDia, type Acao, type Dia } from '../dia/dia'
import { esquecer, retomar, salvar, type Guarda } from '../dia/save'
import type { Mundo } from '../tipos'
import { Escudo } from './comum/Escudo'
import { Palco } from './comum/Palco'
import { useTelaNova } from './comum/ToqueSeguro'
import { Serie } from './Serie'
import { Preparo } from './preparo/Preparo'
import { gravarPreferencias, lerPreferencias } from './preparo/preferencias'

const SEM_GUARDA = 'Este aparelho não está guardando a série. Se fechar o jogo, ela se perde.'

export interface AmistosoProps {
  mundo: Mundo
  /** A série em andamento. */
  guarda: Guarda
  /** As escolhas da última vez. */
  preferencias: Guarda
  criarSemente: () => string
  /** Aviso mostrado só fora da série, para não cobrir o jogo. */
  faixa?: ReactNode
  /** Volta à entrada do jogo. */
  voltar: () => void
}

/** Uma série avulsa entre dois times quaisquer, sem ligação com as carreiras. */
export function Amistoso({ mundo, guarda, preferencias, criarSemente, faixa, voltar }: AmistosoProps) {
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
    <>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {dia ? (
        <Serie
          dia={dia} enviar={enviar} concluir={() => esquecer(guarda)} pausar={voltar}
          sair={() => { setSalva(null); trocar(null) }} textoSair="Voltar ao início"
          jogarDeNovo={() => {
            if (atual.current !== dia) return
            // A série usa o mundo em que começou; a próxima, o atual, que pode não ter mais estes times.
            const existe = (id: string) => mundo.times.some((t) => t.id === id)
            if (!existe(dia.preparo.meuTime) || !existe(dia.preparo.rival)) { setSalva(null); return trocar(null) }
            guardar(criarDia(mundo, { ...dia.preparo, semente: criarSemente() }))
          }}
        />
      ) : salva ? (
        <Retomada dia={salva} continuar={() => { trocar(salva) }} apagar={() => { setSalva(null); esquecer(guarda) }} voltar={voltar} />
      ) : (
        <Preparo
          mundo={mundo} voltar={voltar}
          inicial={lerPreferencias(preferencias, mundo)}
          jogar={(p) => { gravarPreferencias(preferencias, p); guardar(criarDia(mundo, { ...p, semente: criarSemente() })) }}
        />
      )}
      {!dia && faixa}
    </>
  )
}

function Retomada({ dia, continuar, apagar, voltar }: { dia: Dia; continuar: () => void; apagar: () => void; voltar: () => void }) {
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
            <button onClick={voltar}>Voltar</button>
            <button onClick={() => setConfirmando(true)}>Começar outra</button>
            <button className="principal" onClick={continuar}>{acabou ? 'Ver resultado' : 'Continuar série'}</button>
          </div>
        </>
      )}
    </main>
  )
}
