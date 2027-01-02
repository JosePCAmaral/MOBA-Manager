import { avancarDia, criarCarreira, minhaSerieDeHoje, type Carreira } from '../src/mundo/carreira'
import { ligaTemJogos } from '../src/mundo/consultas'
import { marcarEvento, motivoParaNaoMarcar, previsaoDoEvento, semanasParaMarcar, TIPOS_EVENTO } from '../src/mundo/eventos'
import { comFinancas } from '../src/mundo/financas'
import { assinarPatrocinio, ESPACOS } from '../src/mundo/patrocinios'
import { lancarProduto, limitesDoPreco, motivoParaNaoLancar, previsaoDoLote, TIPOS_PRODUTO, type Pedido } from '../src/mundo/produtos'
import { configDaSerie, registrarSerie } from '../src/mundo/temporada'
import { fasIniciais } from '../src/mundo/torcida'
import { virarAno } from '../src/mundo/viradaDoAno'
import type { ResumoSerie } from '../src/mundo/simularSerie'
import { lerPack } from '../src/pack/lerPack'
import { carregarPack } from './carregarPack'
import { jogarMinhaSerie } from './jogarMinhaSerie'
import { cuidarDaBase, cuidarDoMercado, over } from './robos'

/** As finanças do meu time em vários anos, de várias formas. Uso: npm run financas -- [anos] [semente] [time...] */
const anos = Number(process.argv[2] ?? 5)
const semente = process.argv[3] ?? 'financas'
const { mundo } = lerPack(carregarPack('packs/base'))
if (!mundo) throw new Error('O pack base não abriu.')
/** Do mais pobre ao mais rico, nos dois tiers. */
const espalhados = (tier: number, n: number) => {
  const v = mundo.times.filter((t) => mundo.ligas.find((l) => l.id === t.ligaId)!.tier === tier && (tier > 1 || ligaTemJogos(mundo, t.ligaId))).sort((a, b) => a.orcamento - b.orcamento)
  return Array.from({ length: n }, (_, i) => v[Math.round((i * (v.length - 1)) / (n - 1))]!.id)
}
const times = process.argv.length > 4 ? process.argv.slice(4) : [...espalhados(2, 3), ...espalhados(1, 5)]
const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)

/** Só marca e lança o que não dá prejuízo nem no pior caso. */
function cuidarDasFinancas(c: Carreira): Carreira {
  for (const espaco of ESPACOS) {
    const oferta = c.financas!.ofertas.filter((o) => o.espaco === espaco)[1]
    if (oferta) c = assinarPatrocinio(c, oferta.id)
  }
  const { de, ate } = semanasParaMarcar(c)
  const evento = TIPOS_EVENTO.flatMap((tipo) => [de, ate].map((semana) => ({ tipo, semana, ...previsaoDoEvento(c, tipo, semana) })))
    .filter((x) => x.renda.de > x.custo && motivoParaNaoMarcar(c, x.tipo, x.semana) === null).sort((a, b) => b.renda.de - b.custo - (a.renda.de - a.custo))[0]
  if (evento) c = marcarEvento(c, evento.tipo, evento.semana)
  for (const produto of TIPOS_PRODUTO) {
    const jogadorId = c.financas!.idolos[0] ?? c.mundo.jogadores.find((j) => j.timeId === c.timeId)!.id
    const limites = limitesDoPreco(produto)
    const pedidos: Pedido[] = []
    for (let preco = limites.de; preco <= limites.ate; preco += 5) {
      const p = { produto, preco, quantidade: 1e9, ...(produto === 'colecao' && { jogadorId }) }
      pedidos.push({ ...p, quantidade: previsaoDoLote(c, p).vendidos.de })
    }
    const lucro = (p: Pedido) => { const x = previsaoDoLote(c, p); return x.renda.de - x.custo }
    const melhor = pedidos.filter((p) => motivoParaNaoLancar(c, p) === null).sort((a, b) => lucro(b) - lucro(a))[0]
    if (melhor && lucro(melhor) > 0) c = lancarProduto(c, melhor)
  }
  return c
}

/** Marca e lança tudo que o caixa deixa, sem olhar a previsão, com a torcida brava. */
function descuidar(c: Carreira): Carreira {
  c = comFinancas(c, { aprovacao: Math.min(34, c.financas!.aprovacao) })
  const { de } = semanasParaMarcar(c)
  const tipo = TIPOS_EVENTO[de % 3]!
  if (motivoParaNaoMarcar(c, tipo, de) === null) c = marcarEvento(c, tipo, de)
  for (const produto of TIPOS_PRODUTO) {
    const { ate } = limitesDoPreco(produto)
    const p = { produto, preco: Math.round(ate / 2), quantidade: Math.max(10, Math.round(c.financas!.fas * 0.002)), ...(produto === 'colecao' && { jogadorId: c.mundo.jogadores.find((j) => j.timeId === c.timeId)!.id }) }
    if (motivoParaNaoLancar(c, p) === null) c = lancarProduto(c, p)
  }
  return c
}

/** Uma série minha com o resultado escolhido. */
function decidir(c: Carreira, venco: boolean): Carreira {
  const e = minhaSerieDeHoje(c)!
  const n = (configDaSerie(c.mundo, c.temporada, e).melhorDe + 1) / 2
  const vencedor = venco === (e.serie.a === c.timeId) ? 'a' : 'b'
  const jogo = { vencedor, minutos: 30, abates: { a: 0, b: 0 }, campeoes: { a: {} as never, b: {} as never }, bans: [], stats: [] } as ResumoSerie['jogos'][number]
  return { ...c, temporada: registrarSerie(c.mundo, c.temporada, e, { placar: vencedor === 'a' ? { a: n, b: 0 } : { a: 0, b: n }, vencedor, jogos: Array.from({ length: n }, () => jogo) }) }
}

interface Medida { receita: number; lucro: number; negativos: number; metas: [number, number]; aprovacao: number; fas: number; over: number; erros: number }
function jogar(timeId: string, semanal: (c: Carreira) => Carreira, resultado?: boolean): Medida {
  let c = criarCarreira(mundo!, { id: 'financas', manager: 'Financas', timeId, semente })
  const orcamento = mundo!.times.find((t) => t.id === timeId)!.orcamento
  const [receitas, lucros, aprovacoes, overs]: number[][] = [[], [], [], []]
  let [negativos, erros, cumpridas, metas] = [0, 0, 0, 0]
  for (let n = 0; n < anos; n++) {
    for (let semana = -1; ;) {
      const agora = Math.floor(c.dia / 7)
      if (agora !== semana) {
        semana = agora
        c = semanal(c)
        overs!.push(over(c))
      }
      const r = avancarDia(c)
      c = r.parada?.tipo !== 'minhaSerie' ? r.carreira : resultado === undefined ? jogarMinhaSerie(r.carreira) : decidir(r.carreira, resultado)
      if (c.dia % 7 === 0) {
        const f = c.financas!
        aprovacoes!.push(f.aprovacao)
        if (c.mercado.caixa[timeId]! < 0) negativos++
        if (c.mercado.caixa[timeId] !== f.saldoInicial + Object.values(f.extrato).reduce((s, x) => s + x, 0)) erros++
      }
      if (r.parada?.tipo === 'fimDoAno') break
    }
    const { extrato: x, patrocinios } = c.financas!
    receitas!.push((x.cota + x.patrocinios + x.premios) / orcamento)
    lucros!.push((x.eventos + x.produtos) / orcamento)
    metas += patrocinios.length
    cumpridas += patrocinios.filter((p) => p.pagoEm === c.temporada.numero).length
    c = virarAno(c)
  }
  return { receita: media(receitas!), lucro: media(lucros!), negativos, metas: [cumpridas, metas], aprovacao: media(aprovacoes!), fas: c.financas!.fas / fasIniciais(mundo!.times.find((t) => t.id === timeId)!), over: media(overs!.slice(-52)), erros }
}

const mercado = (c: Carreira) => cuidarDoMercado(cuidarDaBase(c))
const formas: [string, (c: Carreira) => Carreira, boolean?][] = [
  ['automático', (c) => c], ['finanças', cuidarDasFinancas], ['descuidado', descuidar],
  ['mercado', mercado], ['as duas', (c) => mercado(cuidarDasFinancas(c))],
  ['ganha tudo', (c) => c, true], ['perde tudo', (c) => c, false],
]
const pct = (x: number) => `${(100 * x).toFixed(1)}%`
for (const timeId of times) {
  for (const [nome, semanal, resultado] of formas) {
    const m = jogar(timeId, semanal, resultado)
    console.log(`${timeId} ${nome.padEnd(10)} receita ${pct(m.receita)} | eventos e produtos ${pct(m.lucro)} | domingos no vermelho ${m.negativos} | metas ${m.metas.join('/')} | aprovação ${m.aprovacao.toFixed(0)} | fãs x${m.fas.toFixed(2)} | over no último ano ${m.over.toFixed(2)}${m.erros > 0 ? ` | O CAIXA NÃO CONFERE ${m.erros}` : ''}`)
  }
}
