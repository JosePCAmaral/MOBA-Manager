import type { Dia } from '../dia/dia'
import type { Carreira } from '../mundo/carreira'
import { minhaFase, tabelaDaFase } from '../mundo/consultas'
import { diasDoAno } from '../mundo/temporada'
import type { Time } from '../tipos'
import { criarBanco, semEspaco, type Banco, type Loja } from './banco'
import { lerCarreira, MIGRACOES, refazerSerie, salvarSerie, serieDeHoje, VersaoNova, type Migracoes, type SaveSerie } from './formato'

export const VAGAS = [1, 2, 3] as const

/** A fase em que o time está. Sem `campanha` em uma chave ou antes do primeiro jogo, quando a ordem é só um sorteio. */
export interface Disputa { competicao: string; fase: string; campanha: { lugar: number; vitorias: number; derrotas: number } | null }
export interface ResumoCarreira {
  vaga: number
  manager: string
  time: Time
  temporada: number
  /** O último do ano, se ele já terminou. */
  dia: number
  /** Nula se o time ainda não tem fase. Falta nas carreiras gravadas antes de ela existir, até a próxima gravação. */
  disputa?: Disputa | null
  /** Muda a cada gravação na vaga. */
  revisao: number
}
export type Gravacao = 'ok' | 'cheio' | 'outraAba'
export type Abertura =
  | { ok: true; carreira: Carreira; serie: Dia | null; aviso: string | null }
  | { ok: false; motivo: string }

export interface Carreiras {
  listar(): Promise<ResumoCarreira[]>
  abrir(vaga: number): Promise<Abertura>
  /** Também cria, em uma vaga vazia. `outraAba`: a vaga mudou desde que esta aba a abriu, e nada foi gravado. */
  guardar(vaga: number, c: Carreira): Promise<Gravacao>
  /** Nulo descarta a série. Ela some sozinha quando `guardar` recebe a carreira com o resultado. */
  guardarSerie(vaga: number, d: Dia | null): Promise<Gravacao>
  /** `revisao`: a que a lista mostrou, ou nula em uma vaga vazia. Se a vaga mudou desde então, nada acontece. */
  apagar(vaga: number, revisao: number | null): Promise<'ok' | 'outraAba'>
  /** Troca o nome do manager. Vale a mesma regra de `revisao` de apagar. */
  renomear(vaga: number, revisao: number | null, manager: string): Promise<'ok' | 'outraAba'>
  /** Funciona mesmo com uma carreira que não abre. */
  exportar(vaga: number): Promise<Blob>
  /** Troca o que houver na vaga, se ela ainda é a da lista. Quem chama confirma antes com o jogador. */
  importar(vaga: number, arquivo: Blob, revisao: number | null): Promise<{ ok: true } | { ok: false; motivo: string }>
}

type Lugar = 0 | 1
/**
 * A carreira tem dois lugares, usados em alternância: gravar em um deixa o estado anterior inteiro no outro.
 * `revisao` nunca se repete no aparelho: é por ela que uma aba percebe que outra gravou.
 */
interface Registro extends ResumoCarreira { atual: Lugar }
interface Arquivo { tipo: string; carreira: unknown; serie: SaveSerie | null }

const TIPO = 'moba-manager:carreira'
const MOTIVOS = {
  vazia: 'Não há carreira nesta vaga.',
  nova: 'Esta carreira é de uma versão mais nova do jogo. Atualize o jogo para abrir.',
  estragada: 'Não foi possível abrir esta carreira. Ela continua guardada e pode ser exportada.',
  arquivo: 'Este arquivo não é uma carreira do MOBA Manager, ou está incompleto.',
  cheio: 'Não há espaço no aparelho para esta carreira.',
  mudou: 'Esta vaga mudou em outra aba. Confira as carreiras e tente de novo.',
}
const AVISOS = {
  anterior: 'O último salvamento não abriu. Você voltou ao anterior.',
  serie: 'Não foi possível continuar a série de hoje. Ela recomeça do início, e o resto da carreira segue igual.',
}

const paraArquivo = (a: Arquivo) => new Blob([JSON.stringify(a)], { type: 'application/json' })
/** O arquivo de uma carreira aberta, com o que ainda não foi guardado. */
export const empacotar = (c: Carreira, d: Dia | null) => paraArquivo({ tipo: TIPO, carreira: c, serie: d && salvarSerie(d) })

const outroLugar = (l: Lugar): Lugar => (l === 0 ? 1 : 0)
const lerRegistro = (l: Loja, vaga: number) => l.ler(`${vaga}:resumo`) as Promise<Registro | undefined>

async function novaRevisao(l: Loja): Promise<number> {
  const revisao = (((await l.ler('revisao')) as number | undefined) ?? 0) + 1
  await l.por('revisao', revisao)
  return revisao
}

function disputaDe(c: Carreira): Disputa | null {
  const minha = minhaFase(c)
  if (!minha) return null
  const competicao = c.mundo.competicoes.find((x) => x.id === minha.competicaoId)!
  const grupo = tabelaDaFase(c.mundo, c.temporada, minha)?.find((g) => g.some((l) => l.timeId === c.timeId))
  const indice = grupo?.findIndex((l) => l.timeId === c.timeId) ?? -1
  const linha = grupo?.[indice]
  return {
    competicao: competicao.nome, fase: competicao.fases.find((f) => f.id === minha.faseId)!.nome,
    campanha: linha && grupo.some((l) => l.vitorias + l.derrotas > 0) ? { lugar: indice + 1, vitorias: linha.vitorias, derrotas: linha.derrotas } : null,
  }
}

const resumir = (vaga: number, c: Carreira): Omit<ResumoCarreira, 'revisao'> =>
  ({ vaga, manager: c.manager, time: c.mundo.times.find((t) => t.id === c.timeId)!, temporada: c.temporada.numero, dia: Math.min(c.dia, diasDoAno(c.mundo) - 1), disputa: disputaDe(c) })

export function criarCarreiras({ banco = criarBanco(), migracoes = MIGRACOES }: { banco?: Banco; migracoes?: Migracoes } = {}): Carreiras {
  /** O que esta aba abriu ou gravou por último em cada vaga. */
  const abertas = new Map<number, { revisao: number; atual: Lugar }>()
  let fila: Promise<unknown> = Promise.resolve()
  /** Um pedido por vez, na ordem em que chegaram. */
  const naVez = <T,>(fazer: () => Promise<T>): Promise<T> => {
    const vez = fila.then(fazer)
    fila = vez.catch(() => {})
    return vez
  }

  /** Grava só se a vaga ainda está como esta aba a conhece. */
  const gravar = (vaga: number, fazer: (l: Loja, r: Registro | undefined, revisao: number) => Promise<Registro>) => naVez(async (): Promise<Gravacao> => {
    try {
      const novo = await banco.transacao('readwrite', async (l) => {
        const r = await lerRegistro(l, vaga)
        if (r?.revisao !== abertas.get(vaga)?.revisao) return null
        const registro = await fazer(l, r, await novaRevisao(l))
        await l.por(`${vaga}:resumo`, registro)
        return registro
      })
      if (!novo) return 'outraAba'
      abertas.set(vaga, { revisao: novo.revisao, atual: novo.atual })
      return 'ok'
    } catch (e) {
      if (semEspaco(e)) return 'cheio'
      throw e
    }
  })

  /** Uma carreira de versão mais nova também vale: ela abre depois de atualizar o jogo. */
  const abre = (dados: unknown) => {
    try {
      lerCarreira(dados, migracoes)
      return true
    } catch (e) {
      return e instanceof VersaoNova
    }
  }

  return {
    listar: () => naVez(() => banco.transacao('readonly', async (l) => {
      const registros: (Registro | undefined)[] = []
      for (const vaga of VAGAS) registros.push(await lerRegistro(l, vaga))
      return registros.flatMap((r) => (r ? [{ vaga: r.vaga, manager: r.manager, time: r.time, temporada: r.temporada, dia: r.dia, disputa: r.disputa, revisao: r.revisao }] : []))
    })),

    abrir: (vaga) => naVez(async (): Promise<Abertura> => {
      const lido = await banco.transacao('readonly', async (l) => {
        const r = await lerRegistro(l, vaga)
        return r && {
          r, estados: [await l.ler(`${vaga}:0`), await l.ler(`${vaga}:1`)] as const,
          temSerie: (await l.chaves()).includes(`${vaga}:serie`), serie: (await l.ler(`${vaga}:serie`)) as SaveSerie | null,
        }
      })
      if (!lido) return { ok: false, motivo: MOTIVOS.vazia }
      const { r, estados } = lido
      for (const lugar of [r.atual, outroLugar(r.atual)]) {
        try {
          const carreira = lerCarreira(estados[lugar], migracoes)
          const serie = lido.temSerie ? refazerSerie(carreira, lido.serie) : null
          // A próxima gravação vai no outro lugar: se este é o anterior, ela cobre o estragado.
          abertas.set(vaga, { revisao: r.revisao, atual: lugar })
          const avisos = [lugar !== r.atual && AVISOS.anterior, lido.temSerie && !serie && AVISOS.serie].filter(Boolean)
          return { ok: true, carreira, serie, aviso: avisos.join(' ') || null }
        } catch (e) {
          if (e instanceof VersaoNova) return { ok: false, motivo: MOTIVOS.nova }
        }
      }
      return { ok: false, motivo: MOTIVOS.estragada }
    }),

    guardar: async (vaga, c) => {
      let criou = false
      const resultado = await gravar(vaga, async (l, r, revisao) => {
        criou = !r
        const atual = r ? outroLugar(abertas.get(vaga)!.atual) : 0
        await l.por(`${vaga}:${atual}`, c)
        if (!serieDeHoje(c, (await l.ler(`${vaga}:serie`)) as SaveSerie | undefined)) await l.tirar(`${vaga}:serie`)
        return { ...resumir(vaga, c), revisao, atual }
      })
      // Sem isso, o navegador pode limpar as carreiras quando faltar espaço. Se ele recusar, o jogo segue igual.
      if (criou && resultado === 'ok') void globalThis.navigator?.storage?.persist?.().catch(() => {})
      return resultado
    },

    guardarSerie: (vaga, d) => gravar(vaga, async (l, r, revisao) => {
      if (!r) throw new Error(MOTIVOS.vazia)
      if (d) await l.por(`${vaga}:serie`, salvarSerie(d))
      else await l.tirar(`${vaga}:serie`)
      return { ...r, revisao, atual: abertas.get(vaga)!.atual }
    }),

    apagar: (vaga, revisao) => naVez(async () => {
      const apagou = await banco.transacao('readwrite', async (l) => {
        if (((await lerRegistro(l, vaga))?.revisao ?? null) !== revisao) return false
        for (const parte of ['resumo', '0', '1', 'serie']) await l.tirar(`${vaga}:${parte}`)
        return true
      })
      if (!apagou) return 'outraAba'
      abertas.delete(vaga)
      return 'ok'
    }),

    renomear: (vaga, revisao, manager) => naVez(async () => {
      const renomeou = await banco.transacao('readwrite', async (l) => {
        const r = await lerRegistro(l, vaga)
        if (!r || r.revisao !== revisao) return false
        // Nos dois lugares: se o atual estragar, o anterior abre com o nome novo. Um estado estragado fica como está.
        for (const lugar of [0, 1]) {
          const estado = (await l.ler(`${vaga}:${lugar}`)) as Partial<Carreira> | null | undefined
          if (typeof estado?.manager === 'string') await l.por(`${vaga}:${lugar}`, { ...estado, manager })
        }
        await l.por(`${vaga}:resumo`, { ...r, manager, revisao: await novaRevisao(l) } satisfies Registro)
        return true
      })
      if (!renomeou) return 'outraAba'
      abertas.delete(vaga)
      return 'ok'
    }),

    exportar: (vaga) => naVez(async () => {
      const arquivo = await banco.transacao('readonly', async (l): Promise<Arquivo | null> => {
        const r = await lerRegistro(l, vaga)
        if (!r) return null
        const atual = await l.ler(`${vaga}:${r.atual}`)
        const anterior = await l.ler(`${vaga}:${outroLugar(r.atual)}`)
        // Só troca o último estado pelo anterior se isso der um arquivo que abre.
        return { tipo: TIPO, carreira: !abre(atual) && abre(anterior) ? anterior : atual, serie: ((await l.ler(`${vaga}:serie`)) as SaveSerie | undefined) ?? null }
      })
      if (!arquivo) throw new Error(MOTIVOS.vazia)
      return paraArquivo(arquivo)
    }),

    importar: async (vaga, arquivo, vista) => {
      let carreira: Carreira
      let serie: SaveSerie | null
      try {
        const lido = JSON.parse(await arquivo.text()) as Arquivo
        if (lido.tipo !== TIPO) throw new Error('Outro tipo de arquivo.')
        carreira = lerCarreira(lido.carreira, migracoes)
        serie = serieDeHoje(carreira, lido.serie) ? lido.serie : null
      } catch (e) {
        return { ok: false, motivo: e instanceof VersaoNova ? MOTIVOS.nova : MOTIVOS.arquivo }
      }
      return naVez(async () => {
        try {
          const revisao = await banco.transacao('readwrite', async (l) => {
            if (((await lerRegistro(l, vaga))?.revisao ?? null) !== vista) return null
            const n = await novaRevisao(l)
            await l.por(`${vaga}:0`, carreira)
            await l.tirar(`${vaga}:1`)
            if (serie) await l.por(`${vaga}:serie`, serie)
            else await l.tirar(`${vaga}:serie`)
            await l.por(`${vaga}:resumo`, { ...resumir(vaga, carreira), revisao: n, atual: 0 } satisfies Registro)
            return n
          })
          if (revisao === null) return { ok: false, motivo: MOTIVOS.mudou }
          abertas.set(vaga, { revisao, atual: 0 })
          return { ok: true }
        } catch (e) {
          if (semEspaco(e)) return { ok: false, motivo: MOTIVOS.cheio }
          throw e
        }
      })
    },
  }
}
