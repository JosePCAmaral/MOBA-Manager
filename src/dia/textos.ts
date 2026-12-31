import { PARTIDA } from '../motor/constantes'
import { valeNucleo, type Decisao, type Opcao, type Risco, type TipoDecisao } from '../motor/decisoes'
import { outroLado } from '../motor/draft'
import { jogadorDe, rotaLateral, rotaMaisAberta, type EstadoPartida, type Rota } from '../motor/estado'
import { criarRng, sortear } from '../motor/rng'
import type { Lado } from '../tipos'

export interface Apresentacao {
  titulo: string
  fala: { jogadorId: string; texto: string }
}

/** Como um lado vive a jogada. Quem responde a um ataque lê outro texto. */
type Papel = Exclude<TipoDecisao, 'defesa'> | 'mergulhoResposta' | 'pressaoResposta' | 'cercoResposta' | 'aposLutaResposta'

const NA_ROTA: Record<Rota, string> = { topo: 'na rota do topo', meio: 'na rota do meio', baixo: 'na rota de baixo' }

export const emMil = (n: number) => `${(n / 1000).toFixed(1).replace('.', ',')} mil`

function papelDe(d: Decisao, lado: Lado): Papel {
  const responde = lado !== d.iniciativa
  switch (d.tipo) {
    case 'mergulho': return responde ? 'mergulhoResposta' : d.tipo
    case 'pressaoLateral': return responde ? 'pressaoResposta' : d.tipo
    case 'aposLuta': return responde ? 'aposLutaResposta' : d.tipo
    case 'cerco': case 'defesa': return responde ? 'cercoResposta' : 'cerco'
    default: return d.tipo
  }
}

function titulos(papel: Papel, d: Decisao, e: EstadoPartida, lado: Lado): string[] {
  const rival = outroLado(lado)
  const m = d.minuto
  const [meus, deles] = [e.dragoes[lado], e.dragoes[rival]]
  const diferenca = e.ouro[lado] - e.ouro[rival]
  const ouro = Math.abs(diferenca) < 500 ? 'O ouro está parelho.' : `Vocês estão ${emMil(Math.abs(diferenca))} ${diferenca > 0 ? 'à frente' : 'atrás'}.`
  const lateral = NA_ROTA[rotaLateral(e, d.iniciativa)]
  const aberta = rotaMaisAberta(e, d.iniciativa)
  const exposto = e.torres[outroLado(d.iniciativa)][aberta] === 0

  switch (papel) {
    case 'planoInicial':
      return ['O jogo começou. Qual é o plano?', 'Primeiro minuto: como vocês saem da base?', 'Todos em posição. Por onde começar?']
    case 'emboscada':
      return [`${jogadorDe(e, lado, 'cacador').nick} pode agir. Onde?`, `${m} minutos: hora de mexer nas rotas?`, `Hora da emboscada? ${ouro}`]
    case 'dragao':
      return [
        meus + deles === 0 ? 'Primeiro dragão do jogo no mapa.' : deles >= meus ? `Dragão no mapa. Seria o ${deles + 1}º deles.` : `Dragão no mapa. Seria o ${meus + 1}º de vocês.`,
        meus + deles === 0 ? `Dragão no mapa. ${ouro}` : `Dragão no mapa. Vocês têm ${meus}, eles têm ${deles}.`,
      ]
    case 'batedor':
      return ['Batedor no mapa. Ele vale uma torre.', `Batedor no mapa só até os ${PARTIDA.batedor.fim} minutos.`]
    case 'mergulho':
      return [`Dá para mergulhar ${lateral}?`, `Torre na mira ${lateral}. ${ouro}`]
    case 'mergulhoResposta':
      return [`Eles preparam um mergulho ${lateral}.`, `Sua torre está na mira ${lateral}.`]
    case 'colosso':
      return [`Colosso no mapa. ${ouro}`, `${m} minutos, e o Colosso está no mapa.`]
    case 'pressaoLateral':
      return [`Há espaço para pressionar ${lateral}.`, `Pressão ${lateral}? ${ouro}`]
    case 'pressaoResposta':
      return [`Eles pressionam ${lateral}.`, `Eles querem a torre ${lateral}.`]
    case 'cerco':
      return exposto
        ? [`O Núcleo deles está aberto ${NA_ROTA[aberta]}!`, 'Só falta o Núcleo deles!']
        : [`Falta 1 torre ${NA_ROTA[aberta]} deles.`, `A base deles está perto. ${ouro}`]
    case 'cercoResposta':
      return exposto
        ? [`Seu Núcleo está aberto ${NA_ROTA[aberta]}!`, 'Eles estão na base, e o Núcleo está aberto!']
        : [`Eles cercam a base. Resta 1 torre ${NA_ROTA[aberta]}.`, `Cerco à sua base. ${ouro}`]
    case 'lutaDecisiva': {
      const [ataco, sofro] = [valeNucleo(e, 'lutaDecisiva', lado, d.iniciativa), valeNucleo(e, 'lutaDecisiva', rival, d.iniciativa)]
      if (ataco && sofro) return ['Os dois Núcleos estão abertos. É tudo agora.', 'Quem vencer a próxima luta pode acabar o jogo.']
      if (ataco) return ['O Núcleo deles está aberto. É hora de fechar?', 'Uma luta vencida pode acabar o jogo.']
      if (sofro) return ['Seu Núcleo está aberto. Cuidado com a luta.', 'Perder a próxima luta pode ser o fim.']
      return [`${m} minutos. Uma luta agora pesa muito.`, `Os times se encaram. ${ouro}`]
    }
    case 'aposLuta':
      return ['Vocês venceram a luta. E agora?', `Luta vencida, mapa livre. ${ouro}`]
    case 'aposLutaResposta':
      return ['Eles venceram a luta e querem mais.', `Luta perdida. ${ouro}`]
  }
}

/** Sempre sobre a opção de disputar. `{onde}` vira a rota da emboscada. */
const FALAS: Record<Papel, Record<Risco, [string, string]>> = {
  planoInicial: {
    baixo: ['Vamos entrar na selva deles. Estamos melhor.', 'Quero esse abate cedo. Confia!'],
    medio: ['Invadir dá, mas todos precisam ir juntos.', 'Pode dar certo. Também dá para começar com calma.'],
    alto: ['Invadir agora? Acho que a gente se complica.', 'Prefiro começar sem arriscar.'],
  },
  emboscada: {
    baixo: ['Vamos {onde}. Eles estão expostos.', 'Boa chance {onde}. É só chegar junto.'],
    medio: ['Dá para tentar {onde}, mas não é certo.', 'Se for {onde}, precisa ser rápido.'],
    alto: ['Não vejo emboscada boa agora.', 'Se a gente forçar, eles viram a jogada.'],
  },
  dragao: {
    baixo: ['Esse dragão é nosso. Vamos juntos.', 'Estamos bem para essa luta. Bora!'],
    medio: ['Dá para lutar, mas vai ser apertado.', 'O dragão vale a briga? Está bem dividido.'],
    alto: ['Eles estão melhor no dragão. Eu não lutaria.', 'Lutar ali agora é pedir para morrer.'],
  },
  batedor: {
    baixo: ['O Batedor está fácil. Vamos pegar.', 'Chegamos melhor nessa. Quero essa torre!'],
    medio: ['Dá para brigar pelo Batedor, com cuidado.', 'Meio a meio. Eu iria se todos forem.'],
    alto: ['Deixa o Batedor. Essa luta é deles.', 'Não gosto dessa briga. Melhor ganhar em outro lugar.'],
  },
  mergulho: {
    baixo: ['Dá para mergulhar. Eles não seguram.', 'Entra que eu vou junto. É nossa!'],
    medio: ['O mergulho sai, mas alguém pode ficar.', 'Dá, se ninguém errar debaixo da torre.'],
    alto: ['Debaixo da torre? A gente morre.', 'Mergulhar assim é entregar abate.'],
  },
  mergulhoResposta: {
    baixo: ['Deixa eles virem. A gente segura.', 'Com a torre do lado, essa é nossa.'],
    medio: ['Dá para segurar, se vier ajuda.', 'Vai ser no limite, mas a torre ajuda.'],
    alto: ['Não seguramos isso. Melhor sair.', 'Se ficar todo mundo, cai todo mundo.'],
  },
  colosso: {
    baixo: ['Vamos para o Colosso. A luta é nossa.', 'É agora! Com o Colosso, a base deles cai.'],
    medio: ['Colosso dividido. Precisa de todo mundo junto.', 'Dá para lutar, mas perder ali custa caro.'],
    alto: ['Eles estão melhor no Colosso. Cuidado.', 'Se lutar aí, a gente entrega a luta e o Colosso.'],
  },
  pressaoLateral: {
    baixo: ['Abre a lateral. Ninguém me segura ali.', 'Vamos pela lateral, eles não aguentam.'],
    medio: ['Dá para pressionar, com um olho no mapa.', 'A lateral é uma opção, mas não é de graça.'],
    alto: ['Se eu avançar ali, não volto.', 'A lateral está perigosa. Prefiro ficar junto.'],
  },
  pressaoResposta: {
    baixo: ['Pode deixar comigo. Eu paro eles.', 'Vamos para cima. Eles se expuseram.'],
    medio: ['Dá para enfrentar, mas é parelho.', 'Eu vou, se alguém vier comigo.'],
    alto: ['Não dá para encarar eles ali.', 'Se eu for, viro abate.'],
  },
  cerco: {
    baixo: ['Vamos entrar. Eles não seguram!', 'É a nossa hora. Todo mundo junto!'],
    medio: ['Dá para entrar, mas eles defendem em casa.', 'A porta está ali. Só não pode errar.'],
    alto: ['Entrar agora é jogar fora o que fizemos.', 'Eles defendem bem. Vamos com calma.'],
  },
  cercoResposta: {
    baixo: ['Deixa entrar. Aqui a luta é nossa.', 'Calma, a gente segura essa.'],
    medio: ['Dá para defender. Ninguém sai da base!', 'Vai ser sofrido, mas dá.'],
    alto: ['Está feio. Eles estão bem mais fortes.', 'Defender de frente vai ser difícil.'],
  },
  lutaDecisiva: {
    baixo: ['Chama a luta. Estamos prontos!', 'É agora! Nessa luta eu confio.'],
    medio: ['Pode ser a última luta. Está dividida.', 'Eu lutaria, mas sem pressa.'],
    alto: ['Essa luta não é boa para nós.', 'Se forçar agora, a gente perde feio.'],
  },
  aposLuta: {
    baixo: ['Não para! Dá para levar mais.', 'Eles estão fracos. Vamos com tudo!'],
    medio: ['Dá para avançar mais um pouco, com cuidado.', 'Podemos seguir, mas sem exagerar.'],
    alto: ['Já ganhamos a luta. Não vamos exagerar.', 'Se seguir assim, eles viram.'],
  },
  aposLutaResposta: {
    baixo: ['Eles vão se empolgar. A gente pega.', 'Dá para segurar, eles vêm abertos.'],
    medio: ['Dá para parar eles, mas é no limite.', 'Se segurar, precisa ser todo mundo.'],
    alto: ['Não dá para segurar agora. Recua!', 'Outra luta dessas e o jogo vai embora.'],
  },
}

const ORDEM_RISCO: Risco[] = ['baixo', 'medio', 'alto']

/** O momento e a opinião de um jogador. Só usa o risco mostrado, nunca a chance real. */
export function apresentar(d: Decisao, e: EstadoPartida, lado: Lado): Apresentacao {
  const papel = papelDe(d, lado)
  const sorteio = (nome: string) => Math.floor(sortear(criarRng(`${e.config.semente}:textos:${nome}`)) * 60)
  // Cada vez que o mesmo tipo volta, usa a versão seguinte.
  const versao = sorteio(d.tipo) + e.decisoes.filter((x) => x.tipo === d.tipo).length
  const um = (lista: string[]) => lista[versao % lista.length]!

  const disputa = d.opcoes[lado]
    .filter((o) => o.postura === 'disputar')
    .reduce((a, b) => (ORDEM_RISCO.indexOf(b.risco) < ORDEM_RISCO.indexOf(a.risco) ? b : a))
  // Quem fala muda a cada decisão.
  const quem = disputa.posicoes[(sorteio('voz') + d.id) % disputa.posicoes.length]!
  return {
    titulo: um(titulos(papel, d, e, lado)),
    fala: { jogadorId: jogadorDe(e, lado, quem).id, texto: um(FALAS[papel][disputa.risco]).replace('{onde}', ondeEmboscar(disputa)) },
  }
}

const ondeEmboscar = (o: Opcao) => (o.posicoes.includes('topo') ? 'no topo' : 'na rota de baixo')

const quantos = (n: number, um: string, varios: string) => (n === 0 ? [] : [`${n} ${n === 1 ? um : varios}`])

/** O que cada lado ganhou em uma decisão já tomada, em poucas palavras. */
export function desfecho(e: EstadoPartida, indice: number): Record<Lado, string> {
  const { minuto, ouro } = e.decisoes[indice]!
  const ultima = e.eventos.findLastIndex((x) => x.tipo === 'decisao' && x.minuto === minuto)
  const depois = e.eventos.slice(ultima + 1).filter((x) => x.minuto === minuto)
  const conta = (l: Lado, tipo: string) => depois.filter((x) => x.lado === l && x.tipo === tipo).length
  const de = (l: Lado) => {
    if (e.vencedor === l && conta(l, 'fim') > 0) return 'Núcleo destruído'
    const itens = [
      ...(conta(l, 'dragao') ? ['dragão'] : []),
      ...(conta(l, 'batedor') ? ['Batedor'] : []),
      ...(conta(l, 'colosso') ? ['Colosso'] : []),
      ...quantos(conta(l, 'torre'), 'torre', 'torres'),
      ...quantos(conta(l, 'abate'), 'abate', 'abates'),
      ...(ouro[l] >= 50 ? [`${emMil(ouro[l])} de ouro`] : []),
    ]
    return itens.length > 0 ? `+ ${itens.join(', ')}` : 'Não ganhou nada'
  }
  return { azul: de('azul'), vermelho: de('vermelho') }
}
