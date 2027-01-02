import { useEffect, useReducer, useRef } from 'react'
import { agir, type Acao, type Dia } from '../../dia/dia'
import { criarMinhaSerie, minhaSerieDeHoje, registrarMinhaSerie, type Carreira, type EnderecoFase, type Parada } from '../../mundo/carreira'
import { virarAno } from '../../mundo/viradaDoAno'
import type { Carreiras, Gravacao } from '../../save/carreiras'
import type { Avancador } from '../carreiraWorker'
import type { ModosDaSerie } from '../comum/Modos'
import { aplicarPasso, temPlacares } from './avancarDias'

const DIAS_ENTRE_GRAVACOES = 7

/** `dia` é o último concluído. `lendo`: os placares dele esperam o jogador. */
export interface Avanco { dia: number | null; lendo: boolean; pulando: boolean; parando: boolean }

export type Alerta = Extract<Parada, { tipo: 'saldoNegativo' | 'vendaDaDirecao' }>

interface Estado {
  carreira: Carreira
  /** A minha série de hoje, em andamento ou com o resultado ainda na tela. */
  serie: Dia | null
  /** Se as telas da série estão abertas. */
  jogando: boolean
  /** Nulo se os dias não estão passando. */
  avancando: Avanco | null
  /** As fases que acabaram no último dia, até o jogador ler. */
  novidades: EnderecoFase[]
  /** O que aconteceu com o caixa no último domingo, até o jogador ler. */
  alerta: Alerta | null
  gravacao: Gravacao | 'falha'
  /** O que falhou por um erro inesperado: o avanço dos dias ou a entrada do resultado da minha série. */
  erro: 'avanco' | 'resultado' | null
}

/** Uma carreira aberta: o que está na tela, o que muda e o que fica guardado. */
export function useCarreira({ carreiras, vaga, inicial, avancador }: {
  carreiras: Carreiras; vaga: number; inicial: { carreira: Carreira; serie: Dia | null }; avancador: Avancador
}) {
  // O estado vive em uma referência: os dias chegam mais rápido do que a tela redesenha.
  const atual = useRef<Estado>({ ...inicial, jogando: false, avancando: null, novidades: [], alerta: null, gravacao: 'ok', erro: null })
  const [, redesenhar] = useReducer((n: number) => n + 1, 0)
  const mudar = (parte: Partial<Estado>) => {
    atual.current = { ...atual.current, ...parte }
    redesenhar()
  }
  const saiu = useRef(false)
  useEffect(() => {
    saiu.current = false
    return () => {
      saiu.current = true
      avancador.parar()
    }
  }, [avancador])
  /** Esta tela já não manda na vaga. Gravar cobriria o que foi feito depois. */
  const perdeuAVaga = () => saiu.current || atual.current.gravacao === 'outraAba'

  const guardada = useRef(inicial.carreira)
  const anotar = (r: Estado['gravacao']) => {
    // Depois de outra aba assumir, nada mais daqui é guardado.
    if (atual.current.gravacao !== 'outraAba') mudar({ gravacao: r })
  }
  async function gravarCarreira(): Promise<boolean> {
    if (perdeuAVaga()) return false
    const { carreira } = atual.current
    const r = await carreiras.guardar(vaga, carreira).catch(() => 'falha' as const)
    if (r === 'ok') guardada.current = carreira
    // Uma gravação mais nova pode já ter falhado ou estar a caminho: ela é que diz como estamos.
    if (r !== 'ok' || atual.current.carreira === carreira) anotar(r)
    return r === 'ok'
  }
  // Ao minimizar ou fechar no meio do avanço, guarda o último dia concluído sem esperar a próxima gravação.
  const aoSair = useRef(() => {})
  aoSair.current = () => {
    if (document.visibilityState === 'hidden' && atual.current.avancando && guardada.current !== atual.current.carreira) void gravarCarreira()
  }
  useEffect(() => {
    const ouvir = () => aoSair.current()
    document.addEventListener('visibilitychange', ouvir)
    return () => document.removeEventListener('visibilitychange', ouvir)
  }, [])
  async function gravarSerie(d: Dia) {
    if (perdeuAVaga()) return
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
      mudar({ avancando: { dia: null, lendo: false, pulando: false, parando: false }, novidades: [], alerta: null, erro: null })
      try {
        await avancador.avancar(inicio, (p) => {
          const { pulando, parando } = atual.current.avancando!
          mudar({
            carreira: aplicarPasso(atual.current.carreira, p),
            avancando: { dia: p.dia - 1, lendo: temPlacares(p) && !pulando && !parando, pulando, parando },
            novidades: p.parada?.tipo === 'faseEncerrada' ? p.parada.fases : [],
            alerta: p.parada?.tipo === 'saldoNegativo' || p.parada?.tipo === 'vendaDaDirecao' ? p.parada : null,
          })
          if (p.dia % DIAS_ENTRE_GRAVACOES === 0) void gravarCarreira()
        })
      } catch {
        mudar({ erro: 'avanco' })
      }
      mudar({ avancando: null })
      if (guardada.current !== atual.current.carreira) await gravarCarreira()
    },
    pularPlacares() {
      const { avancando } = atual.current
      if (!avancando) return
      mudar({ avancando: { ...avancando, lendo: false, pulando: true } })
      avancador.pular()
    },
    /** O dia em andamento termina, ou os placares dele foram lidos: volta ao Início. */
    parar() {
      const { avancando } = atual.current
      if (!avancando) return
      mudar({ avancando: { ...avancando, lendo: false, parando: true } })
      avancador.parar()
    },
    /** Uma escolha do jogador sobre o time. Com a minha série em andamento, só vale o que não muda quem joga nem a staff. */
    mudarTime(f: (c: Carreira) => Carreira, mexeNaSerie: boolean) {
      if (atual.current.avancando || (mexeNaSerie && atual.current.serie)) return
      mudar({ carreira: f(atual.current.carreira) })
      void gravarCarreira()
    },
    lerNovidades: () => mudar({ novidades: [] }),
    lerAlerta: () => mudar({ alerta: null }),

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
      try {
        mudar({ carreira: registrarMinhaSerie(c, d), erro: null })
      } catch {
        // A série continua guardada, com o resultado.
        return mudar({ erro: 'resultado' })
      }
      void gravarCarreira()
    },
    sairDaSerie: () => mudar({ serie: atual.current.erro === 'resultado' ? atual.current.serie : null, jogando: false }),

    virarAno() {
      mudar({ carreira: virarAno(atual.current.carreira), novidades: [] })
      void gravarCarreira()
    },
  }
}

export type CarreiraAberta = ReturnType<typeof useCarreira>
