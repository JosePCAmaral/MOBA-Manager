import { useEffect, useReducer, useRef } from 'react'
import { agir, type Acao, type Dia } from '../../dia/dia'
import { criarMinhaSerie, minhaSerieDeHoje, registrarMinhaSerie, virarAno, type Carreira, type EnderecoFase } from '../../mundo/carreira'
import type { Carreiras, Gravacao } from '../../save/carreiras'
import type { Avancador } from '../carreiraWorker'
import type { ModosDaSerie } from '../comum/Modos'
import { aplicarPasso } from './avancarDias'

const DIAS_ENTRE_GRAVACOES = 7

interface Estado {
  carreira: Carreira
  /** A minha série de hoje, em andamento ou com o resultado ainda na tela. */
  serie: Dia | null
  /** Se as telas da série estão abertas. */
  jogando: boolean
  /** Nulo se os dias não estão passando. `dia` é o último concluído. */
  avancando: { dia: number | null; parando: boolean } | null
  /** As fases que acabaram no último dia, até o jogador ler. */
  novidades: EnderecoFase[]
  gravacao: Gravacao | 'falha'
  /** O avanço parou por um erro. */
  erro: boolean
}

/** Uma carreira aberta: o que está na tela, o que muda e o que fica guardado. */
export function useCarreira({ carreiras, vaga, inicial, avancador }: {
  carreiras: Carreiras; vaga: number; inicial: { carreira: Carreira; serie: Dia | null }; avancador: Avancador
}) {
  // O estado vive em uma referência: os dias chegam mais rápido do que a tela redesenha.
  const atual = useRef<Estado>({ ...inicial, jogando: false, avancando: null, novidades: [], gravacao: 'ok', erro: false })
  const [, redesenhar] = useReducer((n: number) => n + 1, 0)
  const mudar = (parte: Partial<Estado>) => {
    atual.current = { ...atual.current, ...parte }
    redesenhar()
  }
  useEffect(() => () => avancador.parar(), [avancador])

  const guardada = useRef(inicial.carreira)
  const anotar = (r: Estado['gravacao']) => {
    // Depois de outra aba assumir, nada mais daqui é guardado.
    if (atual.current.gravacao !== 'outraAba') mudar({ gravacao: r })
  }
  async function gravarCarreira(): Promise<boolean> {
    const { carreira } = atual.current
    const r = await carreiras.guardar(vaga, carreira).catch(() => 'falha' as const)
    if (r === 'ok') guardada.current = carreira
    // Uma gravação mais nova pode já ter falhado ou estar a caminho: ela é que diz como estamos.
    if (r !== 'ok' || atual.current.carreira === carreira) anotar(r)
    return r === 'ok'
  }
  async function gravarSerie(d: Dia) {
    // Uma série só vale junto da carreira do dia dela.
    if (guardada.current !== atual.current.carreira && !(await gravarCarreira())) return
    const r = await carreiras.guardarSerie(vaga, d).catch(() => 'falha' as const)
    anotar(r)
  }

  const { carreira, serie, ...resto } = atual.current
  return {
    ...resto, carreira, serie,

    async avancar() {
      if (atual.current.avancando || minhaSerieDeHoje(atual.current.carreira)) return
      const inicio = atual.current.carreira
      mudar({ avancando: { dia: null, parando: false }, novidades: [], erro: false })
      try {
        await avancador.avancar(inicio, (p) => {
          const { avancando } = atual.current
          mudar({
            carreira: aplicarPasso(atual.current.carreira, p),
            avancando: { dia: p.dia - 1, parando: avancando?.parando ?? false },
            novidades: p.parada?.tipo === 'faseEncerrada' ? p.parada.fases : [],
          })
          if (p.dia % DIAS_ENTRE_GRAVACOES === 0) void gravarCarreira()
        })
      } catch {
        mudar({ erro: true })
      }
      mudar({ avancando: null })
      if (guardada.current !== atual.current.carreira) await gravarCarreira()
    },
    parar() {
      const { avancando } = atual.current
      if (!avancando) return
      avancador.parar()
      mudar({ avancando: { ...avancando, parando: true } })
    },
    lerNovidades: () => mudar({ novidades: [] }),

    comecarSerie(modos: ModosDaSerie) {
      if (atual.current.serie) return
      const nova = criarMinhaSerie(atual.current.carreira, modos)
      mudar({ serie: nova, jogando: true })
      void gravarSerie(nova)
    },
    continuarSerie: () => mudar({ jogando: true }),
    /** Só vale para a série que está na tela: um segundo toque antes de redesenhar é ignorado. */
    enviar(a: Acao) {
      if (!serie || atual.current.serie !== serie) return
      const nova = agir(serie, a)
      mudar({ serie: nova })
      void gravarSerie(nova)
    },
    pausarSerie: () => mudar({ jogando: false }),
    /** O resultado foi visto: ele entra na carreira, e a série deixa de estar guardada. */
    concluirSerie() {
      const { carreira: c, serie: d } = atual.current
      if (!d || !minhaSerieDeHoje(c)) return
      mudar({ carreira: registrarMinhaSerie(c, d) })
      void gravarCarreira()
    },
    sairDaSerie: () => mudar({ serie: null, jogando: false }),

    virarAno() {
      mudar({ carreira: virarAno(atual.current.carreira), novidades: [] })
      void gravarCarreira()
    },
  }
}

export type CarreiraAberta = ReturnType<typeof useCarreira>
