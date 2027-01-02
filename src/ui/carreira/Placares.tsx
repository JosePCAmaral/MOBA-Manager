import type { Serie } from '../../mundo/formatos/formato'
import type { Mundo } from '../../tipos'
import { Escudo } from '../comum/Escudo'
import { LinkTime } from '../time/LinkTime'

/** Uma série em uma linha: os dois times e o placar, ou o dia dela. */
export function LinhaDeSerie({ mundo, serie, eu, dia, marca = '' }: { mundo: Mundo; serie: Pick<Serie, 'a' | 'b'> & { resultado?: { placar: Record<'a' | 'b', number>; vencedor: 'a' | 'b' } }; eu: string; dia?: string; /** Uma classe a mais na linha. */ marca?: string }) {
  const [a, b] = [serie.a, serie.b].map((id) => mundo.times.find((t) => t.id === id)!) as [Mundo['times'][number], Mundo['times'][number]]
  const { resultado: r } = serie
  return (
    <li className={`serie${eu === serie.a || eu === serie.b ? ' minha' : ''} ${marca}`.trim()}>
      <span className={r?.vencedor === 'b' ? 'perdeu' : ''}><LinkTime time={a}><abbr title={a.nome}>{a.sigla}</abbr><Escudo time={a} /></LinkTime></span>
      <b>{r ? `${r.placar.a} a ${r.placar.b}` : dia}</b>
      <span className={r?.vencedor === 'a' ? 'perdeu' : ''}><LinkTime time={b}><Escudo time={b} /><abbr title={b.nome}>{b.sigla}</abbr></LinkTime></span>
    </li>
  )
}
