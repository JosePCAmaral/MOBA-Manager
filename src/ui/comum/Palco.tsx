import { memo } from 'react'
import type { Lado } from '../../tipos'
import { useTelaNova } from './ToqueSeguro'

/** A arena atrás de todas as telas. `luz` destaca o lado que está agindo; `invertido` põe o vermelho à esquerda. */
export const Palco = memo(function Palco({ luz, invertido = false }: { luz?: Lado | null; invertido?: boolean }) {
  // Toda tela tem a sua arena: ela aparecer quer dizer que a tela trocou.
  useTelaNova('')
  return (
    <div className={`palco${luz ? ` luz-${luz}` : ''}${invertido ? ' invertido' : ''}`} aria-hidden="true">
      <i className="lado-azul" /><i className="lado-vermelho" />
    </div>
  )
})
