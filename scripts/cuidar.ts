import { BASE, SOLOQ } from '../src/motor/constantes'
import { qualidadeDaStaff } from '../src/motor/escalar'
import { calcularOver } from '../src/motor/jogador'
import { assinar, jovensDe, motivoParaNao, subir, type Jovem } from '../src/mundo/base'
import { avancarDia, criarCarreira, type Carreira } from '../src/mundo/carreira'
import { overDaEscalacao } from '../src/mundo/desempenho'
import { buscar, caminho, dispensarDoTime, impedimento, motivoDosTermos, motivoParaDispensar, naoRenovar, pedidoDoClube, pedidoDoJogador, podeRenovar, proporAoClube, proporAoJogador, renovar, type Termos } from '../src/mundo/negociar'
import { porAVenda, responderProposta } from '../src/mundo/mercadoDaIA'
import { estimativa, observar } from '../src/mundo/soloq'
import { candidatos, contratar, faixaPotencial } from '../src/mundo/staff'
import { escalarNaCarreira } from '../src/mundo/vestiario'
import { virarAno } from '../src/mundo/viradaDoAno'
import { lerPack } from '../src/pack/lerPack'
import { FUNCOES_STAFF, type Jogador } from '../src/tipos'
import { carregarPack } from './carregarPack'
import { jogarMinhaSerie } from './jogarMinhaSerie'

/** Quanto rende cuidar da base e do mercado, contra deixar tudo no automático. Só usa o que a tela mostra. Uso: tsx scripts/cuidar.ts [anos] [time...] */
const anos = Number(process.argv[2] ?? 5)
const mundo = lerPack(carregarPack('packs/base')).mundo!
const times = process.argv.length > 3 ? process.argv.slice(3) : ['gra', 'gig', 'bri']
const over = (c: Carreira) => overDaEscalacao(escalarNaCarreira(c, c.timeId))
const meio = (f: { de: number; ate: number }) => (f.de + f.ate) / 2
const termos = (c: Carreira, id: string, anosDele: 1 | 2 | 3): Termos => {
  const t = { anos: anosDele, multa: 'normal', titularidade: false } as const
  return { ...t, salario: pedidoDoJogador(c, id, t) }
}

function cuidarDaBase(c: Carreira): Carreira {
  const { base } = c
  if (!base) return c
  const { regiaoId } = c.mundo.ligas.find((l) => l.id === c.mundo.times.find((t) => t.id === c.timeId)!.ligaId)!
  const nota = (j: Jovem) => meio(estimativa(c, j).potencial)
  const talentos = base.jovens.filter((j) => j.categoria === 'soloq' && j.regiaoId === regiaoId).sort((a, b) => nota(b) - nota(a))
  for (const j of talentos.filter((x) => x.observado >= 1)) {
    for (const cat of ['academy', 'trainee'] as const) {
      const pior = jovensDe(c, c.timeId, cat).sort((a, b) => a.potencial - b.potencial)[0]
      if (nota(j) > (pior ? meio(estimativa(c, pior).potencial) : 0) && motivoParaNao(c, { tipo: 'assinar', id: j.id, para: cat }) === null) { c = assinar(c, j.id, cat); break }
    }
  }
  for (const j of talentos) if (j.observado < 1 && c.base!.observando.length < SOLOQ.observar.maximo && !c.base!.observando.includes(j.id) && c.base!.jovens.some((x) => x.id === j.id && x.categoria === 'soloq')) c = observar(c, j.id, true)
  for (const j of jovensDe(c, c.timeId, 'academy')) {
    const titular = escalarNaCarreira(c, c.timeId).jogadores[j.posicao]
    if (calcularOver(j) > calcularOver(titular) - 3 && motivoParaNao(c, { tipo: 'subir', id: j.id, para: 'principal' }) === null) c = subir(c, j.id, 'principal')
  }
  return c
}

function cuidarDoMercado(c: Carreira): Carreira {
  for (const f of FUNCOES_STAFF) {
    const atual = c.mundo.staff.find((s) => s.timeId === c.timeId && s.funcao === f)?.qualidade ?? 50
    const melhor = candidatos(c, f).filter((x) => x.aceita && x.membro.qualidade > atual + 2)[0]
    try { if (melhor) c = contratar(c, melhor.membro.id) } catch { /* fora da janela ou já trocou */ }
  }
  for (const p of c.mercado.propostas) {
    const j = c.mundo.jogadores.find((x) => x.id === p.jogadorId)!
    const titular = escalarNaCarreira(c, c.timeId).jogadores[j.posicao].id === j.id
    if (p.tipo === 'compra') c = responderProposta(c, p.id, titular ? 'recusar' : 'aceitar').carreira
  }
  const daqui = Object.values(escalarNaCarreira(c, c.timeId).jogadores)
  for (const j of daqui) {
    if (podeRenovar(c, j.id) !== null) continue
    const t = termos(c, j.id, j.idade <= 25 ? 2 : 1)
    if (motivoDosTermos(c, j.id, t.salario) === null) c = renovar(c, j.id, t).carreira
  }
  // O maior ganho entre os que dão certo.
  // Quem é novo ainda cresce, e a faixa do olheiro diz quanto.
  const olheiro = qualidadeDaStaff(c.mundo, c.timeId, 'olheiro')
  const nota = (j: Jogador) => calcularOver(j) + (j.idade <= 22 ? 0.3 * (meio(faixaPotencial(j, olheiro)) - calcularOver(j)) : j.idade >= 27 ? -2 : 0)
  const ganho = (id: string) => { const j = c.mundo.jogadores.find((x) => x.id === id)!; return nota(j) - calcularOver(escalarNaCarreira(c, c.timeId).jogadores[j.posicao]) }
  const alvos = buscar(c, { texto: '' }).map((x) => ({ id: x.jogador.id, g: ganho(x.jogador.id) })).filter((x) => x.g >= 2).sort((a, b) => b.g - a.g || (a.id < b.id ? -1 : 1))
  for (const { id } of alvos.slice(0, 150)) {
    if (impedimento(c, id) !== null || ganho(id) < 2) continue
    const j = c.mundo.jogadores.find((x) => x.id === id)!
    const antes = c
    // Abre folha e vaga: sai o reserva que menos rende.
    const reservas = () => { const sao = new Set(Object.values(escalarNaCarreira(c, c.timeId).jogadores).map((x) => x.id)); return c.mundo.jogadores.filter((x) => x.timeId === c.timeId && !sao.has(x.id) && x.idade > BASE.idadeDePromessa).sort((a, b) => calcularOver(a) - calcularOver(b)) }
    if (caminho(c, j) === 'compra') {
      const valor = Math.ceil(pedidoDoClube(c, id) * 0.9)
      if (valor > c.mercado.caixa[c.timeId]!) continue
      c = proporAoClube(c, id, valor).carreira
    }
    const t = termos(c, id, 2)
    for (const r of reservas()) if (motivoDosTermos(c, id, t.salario) !== null && motivoParaDispensar(c, r.id) === null) c = dispensarDoTime(c, r.id)
    if (motivoDosTermos(c, id, t.salario) !== null) { c = antes; continue }
    c = proporAoJogador(c, id, t).carreira
  }
  const titulares = new Set(Object.values(escalarNaCarreira(c, c.timeId).jogadores).map((j) => j.id))
  for (const j of c.mundo.jogadores) if (j.timeId === c.timeId) c = naoRenovar(porAVenda(c, j.id, !titulares.has(j.id) && j.idade > BASE.idadeDePromessa), j.id, !titulares.has(j.id) && j.idade > BASE.idadeDePromessa)
  return c
}

const medias: number[] = []
for (const timeId of times) {
  const jogar = (cuidar: boolean) => {
    let c = criarCarreira(mundo, { id: 'cuidar', manager: 'Cuidar', timeId, semente: 'cuidar' })
    const porAno: number[] = [over(c)]
    for (let n = 0; n < anos; n++) {
      for (let semana = -1; ;) {
        if (cuidar && Math.floor(c.dia / 7) !== semana) {
          semana = Math.floor(c.dia / 7)
          c = cuidarDoMercado(cuidarDaBase(c))
        }
        const r = avancarDia(c)
        c = r.parada?.tipo === 'minhaSerie' ? jogarMinhaSerie(r.carreira) : r.carreira
        if (r.parada?.tipo === 'fimDoAno') break
      }
      porAno.push(over(c))
      c = virarAno(c)
    }
    return porAno
  }
  const [auto, cuidado] = [jogar(false), jogar(true)]
  const ganhos = cuidado.slice(1).map((x, i) => x - auto[i + 1]!)
  medias.push(ganhos.at(-1)!)
  console.log(`${timeId}: no automático ${auto.map((x) => x.toFixed(1)).join(' ')} | cuidando ${cuidado.map((x) => x.toFixed(1)).join(' ')} | ganho no fim ${ganhos.at(-1)!.toFixed(1)}`)
}
console.log(`Ganho médio depois de ${anos} anos: ${(medias.reduce((a, b) => a + b, 0) / medias.length).toFixed(1)} (meta: de 2 a 6)`)
