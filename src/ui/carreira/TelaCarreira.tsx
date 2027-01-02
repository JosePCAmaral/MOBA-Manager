import { useState } from 'react'
import type { Guarda } from '../../dia/save'
import { minhaSerieDeHoje } from '../../mundo/carreira'
import { diasDoAno } from '../../mundo/temporada'
import { empacotar, type Abertura, type Carreiras } from '../../save/carreiras'
import { entregar } from '../baixar'
import type { Avancador } from '../carreiraWorker'
import { TelaBase } from '../base/TelaBase'
import { Folha } from '../comum/Folha'
import type { ModosDaSerie } from '../comum/Modos'
import { nomeDoArquivo } from '../nomes'
import { TelaFinancas } from '../financas/TelaFinancas'
import { Negociacao } from '../mercado/Negociacao'
import { TelaMercado } from '../mercado/TelaMercado'
import { TelaMundo } from '../mundo/Mundo'
import { gravarPreferencias, lerPreferencias } from '../preparo/preferencias'
import { Serie } from '../Serie'
import { FichaTime } from '../time/FichaTime'
import { ContextoTime } from '../time/LinkTime'
import { TelaTime } from '../time/Time'
import { AntesDaPartida } from './AntesDaPartida'
import { AlertaDoSaldo } from './AlertaDoSaldo'
import { Avancando } from './Avancando'
import './carreira.css'
import { FimDoAno } from './FimDoAno'
import { Inicio } from './Inicio'
import { Menu, type AbaDaCarreira } from './Menu'
import { Novidades } from './Novidades'
import type { Destino } from './Semana'
import { useCarreira } from './useCarreira'

const ABA_DO_DESTINO: Record<Destino, AbaDaCarreira> = {
  treino: 'Time', elenco: 'Time', staff: 'Time', soloq: 'Base', academy: 'Base', trainee: 'Base', patch: 'Mundo', mercado: 'Mercado', contratos: 'Mercado', propostas: 'Mercado', financas: 'Finanças', patrocinios: 'Finanças', eventos: 'Finanças', produtos: 'Finanças',
}

export function TelaCarreira({ vaga, aberta, carreiras, avancador, preferencias, sair }: {
  vaga: number; aberta: Extract<Abertura, { ok: true }>; carreiras: Carreiras; avancador: Avancador; preferencias: Guarda; sair: () => void
}) {
  const x = useCarreira({ carreiras, vaga, inicial: aberta, avancador })
  const { carreira: c, serie } = x
  const exportar = () => void entregar(empacotar(c, serie), nomeDoArquivo(c.manager, c.temporada.numero)).catch(() => {})
  const [aba, setAba] = useState<AbaDaCarreira>('Início')
  /** A parte da aba que um aviso pediu. Pelo menu, cada aba abre no começo. */
  const [destino, setDestino] = useState<Destino | null>(null)
  const abrirAba = (a: AbaDaCarreira, d: Destino | null = null) => { setAba(a); setDestino(d) }
  // Ficam aqui para não se perderem ao trocar de aba.
  const [modos, setModos] = useState<ModosDaSerie>(() => {
    const { modoDraft, modoPartida, estilo, relogio } = lerPreferencias(preferencias, c.mundo)
    return { modoDraft, modoPartida, estilo, relogio }
  })
  const [ficha, setFicha] = useState<string | null>(null)
  const [negociando, setNegociando] = useState<string | null>(null)
  const [preparando, setPreparando] = useState(false)
  const comecar = () => {
    setPreparando(false)
    gravarPreferencias(preferencias, { ...lerPreferencias(preferencias, c.mundo), ...modos })
    x.comecarSerie(modos)
  }

  const hoje = preparando && !serie ? minhaSerieDeHoje(c) : null
  const naSerie = serie && x.jogando
  const menu = <Menu aba={aba} mudar={abrirAba} sair={sair} />
  const acabou = c.dia >= diasDoAno(c.mundo)
  return (
    <ContextoTime value={setFicha}>
      {aberta.aviso && <p className="aviso" role="status">{aberta.aviso}</p>}
      {naSerie ? <Serie dia={serie} enviar={x.enviar} concluir={x.concluirSerie} pausar={x.pausarSerie} sair={x.sairDaSerie} textoSair="Voltar à carreira" />
        : x.avancando ? <Avancando carreira={c} avancando={x.avancando} pular={x.pularPlacares} parar={x.parar} />
        : hoje ? <AntesDaPartida carreira={c} hoje={hoje} modos={modos} mudarModos={(m) => setModos((antes) => ({ ...antes, ...m }))} comecar={comecar} voltar={() => setPreparando(false)} />
        : aba === 'Mundo' ? <TelaMundo carreira={c} menu={menu} noPatch={destino === 'patch'} />
        : aba === 'Time' ? <TelaTime carreira={c} menu={menu} serieAberta={serie !== null} mudar={x.mudarTime} inicial={destino === 'treino' ? 'Treino' : destino === 'staff' ? 'Staff' : 'Elenco'} />
        : aba === 'Base' ? <TelaBase carreira={c} menu={menu} serieAberta={serie !== null} mudar={x.mudarTime} inicial={destino === 'academy' ? 'Academy' : destino === 'trainee' ? 'Trainee' : 'SoloQ'} />
        : aba === 'Mercado' ? <TelaMercado key={destino ?? ''} carreira={c} menu={menu} serieAberta={serie !== null} mudar={x.mudarTime} inicial={destino === 'contratos' ? 'Contratos' : destino === 'propostas' ? 'Propostas' : 'Buscar'} />
        : aba === 'Finanças' ? <TelaFinancas key={destino ?? ''} carreira={c} menu={menu} serieAberta={serie !== null} mudar={x.mudarTime} inicial={destino === 'patrocinios' ? 'Patrocínios' : destino === 'eventos' ? 'Eventos' : destino === 'produtos' ? 'Produtos' : 'Resumo'} />
        : acabou ? <FimDoAno carreira={c} menu={menu} exportar={exportar} virar={x.virarAno} />
        : <Inicio carreira={c} serie={serie} erro={x.erro} menu={menu} avancar={() => void x.avancar()} jogar={() => setPreparando(true)} continuar={x.continuarSerie} ir={(d) => abrirAba(ABA_DO_DESTINO[d], d)} />}
      {!naSerie && !x.avancando && x.novidades.length > 0 && <Novidades carreira={c} fases={x.novidades} fechar={x.lerNovidades} />}
      {!naSerie && !x.avancando && x.novidades.length === 0 && x.alerta && <AlertaDoSaldo carreira={c} alerta={x.alerta} fechar={x.lerAlerta} ver={() => { x.lerAlerta(); abrirAba('Finanças') }} />}
      {!naSerie && (x.gravacao === 'cheio' || x.gravacao === 'falha') && (
        <div className="atualizacao sem-espaco" role="alert">
          <span>{x.gravacao === 'cheio' ? 'Sem espaço no aparelho: a carreira não está sendo guardada.' : 'O aparelho não conseguiu guardar a carreira.'}</span>
          <button className="agora" onClick={exportar}>Exportar</button>
        </div>
      )}
      {x.gravacao === 'outraAba' && (
        <Folha titulo="Carreira aberta em outro lugar" botao="Voltar à entrada" fechar={sair}>
          <p>Ela foi aberta e mudou em outra aba ou janela. Para não apagar o que foi feito lá, o que você fez aqui desde então não foi guardado.</p>
        </Folha>
      )}
      {ficha && <FichaTime carreira={c} timeId={ficha} fechar={() => setFicha(null)} negociar={naSerie || x.avancando ? undefined : (id) => { setFicha(null); setNegociando(id) }} />}
      {negociando && !naSerie && !x.avancando && <Negociacao key={negociando} carreira={c} serieAberta={serie !== null} mudar={x.mudarTime} jogadorId={negociando} fechar={() => setNegociando(null)} />}
    </ContextoTime>
  )
}
