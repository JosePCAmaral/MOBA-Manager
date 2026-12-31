import type { Carreira, EnderecoFase } from '../../mundo/carreira'
import { colocacao, estadoDaFase } from '../../mundo/consultas'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'

/** O que acabou no último dia: quem venceu e como o meu time terminou. */
export function Novidades({ carreira: c, fases, fechar }: { carreira: Carreira; fases: EnderecoFase[]; fechar: () => void }) {
  const nome = (id: string) => c.mundo.times.find((t) => t.id === id)!.nome
  return (
    <Folha titulo="Fase encerrada" botao="Continuar" fechar={fechar}>
      <ul className="novidades">
        {fases.map((e) => {
          const competicao = c.mundo.competicoes.find((x) => x.id === e.competicaoId)!
          const estado = c.temporada.competicoes[e.competicaoId]!
          const fase = competicao.fases.find((f) => f.id === e.faseId)!
          const campeao = estado.classificacao?.[0]
          const seguinte = competicao.fases.find((f) => f.recebe === e.faseId)
          const passou = seguinte && estadoDaFase(c.temporada, { competicaoId: e.competicaoId, faseId: seguinte.id })?.times.includes(c.timeId)
          // Com a competição encerrada, vale o lugar nela, mesmo para quem caiu em uma fase anterior.
          const lugar = campeao ? colocacao(c.temporada, e.competicaoId, c.timeId) : estadoDaFase(c.temporada, e)!.classificacao!.indexOf(c.timeId) + 1
          return (
            <li key={`${e.competicaoId} ${e.faseId}`}>
              <Escudo time={c.mundo.times.find((t) => t.id === (campeao ?? c.timeId))!} />
              <div>
                <small>{competicao.nome}, {fase.nome}</small>
                {campeao && <strong>{nome(campeao)} é campeão{campeao === c.timeId && '!'}</strong>}
                {campeao !== c.timeId && lugar && (
                  <p>{nome(c.timeId)} terminou em {lugar}º{passou ? ` e está na próxima fase: ${seguinte.nome}` : ''}.</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Folha>
  )
}
