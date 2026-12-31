import type { Carreira, EnderecoFase } from '../../mundo/carreira'
import { colocacao, estadoDaFase, lugarNaFase } from '../../mundo/consultas'
import { Escudo } from '../comum/Escudo'
import { Folha } from '../comum/Folha'
import { nomeDoGrupo } from '../mundo/Tabela'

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
          const naFase = campeao ? null : lugarNaFase(c.mundo, c.temporada, e, c.timeId)
          const lugar = campeao ? colocacao(c.temporada, e.competicaoId, c.timeId) : naFase?.lugar
          const grupo = naFase?.grupo ?? null
          return (
            <li key={`${e.competicaoId} ${e.faseId}`}>
              <Escudo time={c.mundo.times.find((t) => t.id === (campeao ?? c.timeId))!} />
              <div>
                <small>{competicao.nome}, {fase.nome}</small>
                {campeao && <strong>{nome(campeao)} é campeão{campeao === c.timeId && '!'}</strong>}
                {campeao !== c.timeId && lugar && (
                  <p>{nome(c.timeId)} terminou em {lugar}º{grupo !== null && ` no ${nomeDoGrupo(grupo)}`}{passou ? ` e está na próxima fase: ${seguinte.nome}` : ''}.</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Folha>
  )
}
