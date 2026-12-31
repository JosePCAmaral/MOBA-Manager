import { useState } from 'react'

/** Aviso de versão nova. Troca com o toque ou, depois de fechar tudo, na próxima vez que o jogo abrir. */
export function Atualizacao({ nova, atualizar }: { nova: boolean; atualizar: () => void }) {
  const [estado, setEstado] = useState<'aviso' | 'atualizando' | 'fechado'>('aviso')
  if (!nova || estado === 'fechado') return null
  return (
    <div className="atualizacao" role="status">
      <span>Há uma versão nova do jogo.</span>
      <button onClick={() => setEstado('fechado')}>Depois</button>
      <button className="agora" disabled={estado === 'atualizando'} onClick={() => { setEstado('atualizando'); atualizar() }}>Atualizar</button>
    </div>
  )
}
