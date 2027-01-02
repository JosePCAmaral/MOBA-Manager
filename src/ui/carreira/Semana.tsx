import type { ReactNode } from 'react'
import { ESTADO } from '../../motor/constantes'
import { calcularOver } from '../../motor/jogador'
import { motivoParaNao } from '../../mundo/base'
import type { Carreira } from '../../mundo/carreira'
import { finalDoAno } from '../../mundo/contratos'
import { podeRenovar } from '../../mundo/negociar'
import { ESPACOS } from '../../mundo/patrocinios'
import { abriuAJanelaPrincipal, podeContratar, proximaJanela } from '../../mundo/staff'
import { semanaAbsoluta } from '../../mundo/temporada'
import { escalarNaCarreira } from '../../mundo/vestiario'
import { FUNCOES_STAFF } from '../../tipos'
import { dinheiro, dinheiroComSinal, energiaEmTexto, NOME_ATRIBUTO, NOME_EVENTO, nomeDoLote, quantidade, semanaPorExtenso } from '../nomes'

/** Para onde um aviso leva. */
export type Destino = 'treino' | 'elenco' | 'staff' | 'patch' | 'soloq' | 'academy' | 'trainee' | 'mercado' | 'contratos' | 'propostas' | 'financas' | 'patrocinios' | 'eventos' | 'produtos'
interface Aviso { destino: Destino; titulo: string; texto: string }

const MAXIMO = 3
/** Abaixo desta parte da energia, o jogador está cansado. */
const CANSADO = 0.4

const BROTO = <path d="M10.500 21v-7Q3 14 3 6q7.500 0 9 5.500Q13 4 21 3q.5 10-7.500 10v8Z" fill="currentColor" />
const TROCA = <path d="M3 8h12V4l6 6-6 6v-4H3ZM21 20H9v2.500L4 18l5-4.500V16h12Z" fill="currentColor" />
const MOEDA = <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.200 4h2.400v12h-2.400Z" fill="currentColor" fillRule="evenodd" />
const ICONES: Record<Destino, ReactNode> = {
  mercado: TROCA, propostas: TROCA, financas: MOEDA, patrocinios: MOEDA, eventos: MOEDA, produtos: MOEDA,
  contratos: <path d="M5 2h10l5 5v15H5ZM8 11v2h9v-2Zm0 5v2h6v-2Z" fill="currentColor" fillRule="evenodd" />,
  soloq: <path d="M10 3a7 7 0 1 0 4.300 12.500l5.200 5.200 2-2-5.200-5.200A7 7 0 0 0 10 3Zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" fill="currentColor" />, academy: BROTO, trainee: BROTO,
  treino: <path d="M14 1 4 14h6l-1 9L20 9h-7Z" fill="currentColor" />,
  patch: <path d="M4 12 12 4l8 8M4 20l8-8 8 8" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />,
  staff: <path d="M12 12a5 5 0 1 1 .1 0ZM2.500 22q0-9 9.500-9t9.500 9Z" fill="currentColor" />,
  elenco: <path d="M12 3 21 13H15v8H9v-8H3Z" fill="currentColor" />,
}

/** O espaço de patrocínio vazio, o evento de agora e o que acabou no último domingo. */
function dasFinancas(c: Carreira): Aviso[] {
  const f = c.financas!
  const hoje = semanaAbsoluta(c)
  const vagos = ESPACOS.filter((e) => f.ofertas.some((o) => o.espaco === e))
  const evento = f.eventosFeitos.findLast((e) => e.semana === hoje - 1)
  const lote = f.lotes.findLast((l) => l.fim === hoje - 1)
  return [
    ...(vagos.length > 0 ? [{ destino: 'patrocinios' as const, titulo: 'Patrocínio', texto: vagos.length === 1 ? 'Espaço vazio' : `${vagos.length} espaços vazios` }] : []),
    ...(f.evento?.semana === hoje ? [{ destino: 'eventos' as const, titulo: NOME_EVENTO[f.evento.tipo], texto: 'Neste domingo' }] : []),
    ...(evento ? [{ destino: 'eventos' as const, titulo: NOME_EVENTO[evento.tipo], texto: dinheiroComSinal(evento.renda - evento.custo) }] : []),
    ...(lote ? [{ destino: 'produtos' as const, titulo: nomeDoLote(lote), texto: `Vendeu ${quantidade(lote.vendidos)} de ${quantidade(lote.quantidade)}` }] : []),
  ]
}

/** O que merece atenção hoje, do mais importante ao menos. */
function avisosDaSemana(c: Carreira): Aviso[] {
  const { jogadores, patch, relatorio } = c.vestiario
  const avisos: Aviso[] = []
  const jogador = (id: string) => c.mundo.jogadores.find((j) => j.id === id)!

  const { propostas, movimentos, contratos, naoRenovar } = c.mercado
  const caixa = c.mercado.caixa[c.timeId]!
  if (caixa < 0) avisos.push({ destino: 'financas', titulo: 'Saldo negativo', texto: dinheiro(caixa) })
  if (propostas.length > 0) {
    avisos.push({ destino: 'propostas', titulo: propostas.length === 1 ? jogador(propostas[0]!.jogadorId).nick : `${propostas.length} propostas`, texto: propostas.length === 1 ? 'Recebeu proposta' : 'Esperam resposta' })
  }
  const levado = movimentos.findLast((m) => m.pelaMulta && m.de === c.timeId && m.semana === semanaAbsoluta(c))
  if (levado) avisos.push({ destino: 'mercado', titulo: levado.nick, texto: `Multa paga, ${dinheiro(levado.valor)}` })

  const vendido = movimentos.findLast((m) => m.pelaDirecao && m.semana === semanaAbsoluta(c))
  if (vendido) avisos.push({ destino: 'mercado', titulo: vendido.nick, texto: `Vendido pela direção, ${dinheiro(vendido.valor)}` })

  const chegou = c.mercado.cuido ? undefined : movimentos.findLast((m) => m.para === c.timeId && m.semana === semanaAbsoluta(c))
  if (chegou) avisos.push({ destino: 'elenco', titulo: chegou.nick, texto: 'Chegou pela direção' })

  const acabando = finalDoAno(c) ? Object.values(escalarNaCarreira(c, c.timeId).jogadores).filter((j) => (contratos[j.id]?.fim ?? Infinity) <= c.temporada.numero && !naoRenovar.includes(j.id) && podeRenovar(c, j.id) === null) : []
  if (acabando.length > 0) avisos.push({ destino: 'contratos', titulo: acabando.length === 1 ? acabando[0]!.nick : `${acabando.length} titulares`, texto: 'Contrato no fim' })

  const janela = proximaJanela(c)
  const daJanela: Aviso[] = janela?.aberta ? [{ destino: 'mercado', titulo: 'Janela aberta', texto: `Até a semana ${janela.semana}` }] : []
  // No dia em que a janela principal abre, é por ela que os dias pararam.
  const abriu = abriuAJanelaPrincipal(c)
  if (abriu) avisos.push(...daJanela)

  const cansados = c.mundo.jogadores.filter((j) => j.timeId === c.timeId && 1 - jogadores[j.id]!.energia / ESTADO.energiaMinima < CANSADO)
    .sort((a, b) => jogadores[a.id]!.energia - jogadores[b.id]!.energia)
  if (cansados.length > 0) {
    avisos.push({ destino: 'treino', titulo: cansados.length === 1 ? cansados[0]!.nick : `${cansados.length} cansados`, texto: cansados.length === 1 ? `Energia ${energiaEmTexto(jogadores[cansados[0]!.id]!.energia)}` : 'Energia baixa' })
  }

  avisos.push(...dasFinancas(c))

  const jovens = c.base?.jovens ?? []
  const completos = jovens.filter((j) => c.base!.completos.includes(j.id))
  if (completos.length > 0) avisos.push({ destino: 'soloq', titulo: completos.length === 1 ? completos[0]!.nick : `${completos.length} talentos`, texto: 'Observação completa' })

  if (!abriu) avisos.push(...daJanela)

  // Só quem pode subir hoje.
  const pronto = jovens.filter((j) => j.timeId === c.timeId).find((j) => {
    const reserva = c.mundo.jogadores.filter((x) => x.timeId === c.timeId && x.posicao === j.posicao).map((x) => calcularOver(x)).sort((a, b) => b - a)[1]
    return reserva !== undefined && calcularOver(j) > reserva && motivoParaNao(c, { tipo: 'subir', id: j.id, para: 'principal' }) === null
  })
  if (pronto) avisos.push({ destino: pronto.categoria === 'trainee' ? 'trainee' : 'academy', titulo: pronto.nick, texto: 'Supera o reserva' })

  if (patch.proximo) avisos.push({ destino: 'patch', titulo: 'Novo patch', texto: semanaPorExtenso(c, patch.proximo.semana, true) })
  else if (patch.numero > 0 && patch.semana === semanaAbsoluta(c)) avisos.push({ destino: 'patch', titulo: `Patch ${patch.numero}`, texto: 'Já está valendo' })

  const podeTrocar = FUNCOES_STAFF.some((f) => podeContratar(c, f) === 'sim' && c.mundo.staff.some((s) => s.timeId === '' && s.funcao === f))
  if (janela?.aberta && podeTrocar) avisos.push({ destino: 'staff', titulo: 'Staff', texto: 'Dá para trocar' })

  const subiram = relatorio.filter((x) => x.para > x.de)
  const quem = [...new Set(subiram.map((x) => x.jogadorId))]
  if (subiram.length > 0) {
    const nick = c.mundo.jogadores.find((j) => j.id === quem[0])!.nick
    avisos.push({ destino: 'elenco', titulo: quem.length === 1 ? nick : `${quem.length} evoluíram`, texto: subiram.length === 1 ? `Subiu ${NOME_ATRIBUTO[subiram[0]!.atributo]}` : `Subiram ${subiram.length} atributos` })
  }
  // Um aviso por destino: a multa paga fica no lugar da janela.
  return avisos.filter((a, i) => avisos.findIndex((x) => x.destino === a.destino) === i).slice(0, MAXIMO)
}

export function Avisos({ carreira, ir }: { carreira: Carreira; ir: (d: Destino) => void }) {
  const avisos = avisosDaSemana(carreira)
  if (avisos.length === 0) return null
  return (
    <ul className="avisos-da-semana" aria-label="Avisos">
      {avisos.map((a) => (
        <li key={a.destino}>
          <button onClick={() => ir(a.destino)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONES[a.destino]}</svg>
            <span><strong>{a.titulo}</strong> <small>{a.texto}</small></span>
          </button>
        </li>
      ))}
    </ul>
  )
}
