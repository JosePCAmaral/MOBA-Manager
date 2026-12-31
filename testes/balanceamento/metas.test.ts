import { expect, it } from 'vitest'
import { dentro, medir } from '../../scripts/cenarios'

it('todas as metas de balanceamento', () => {
  const fora = medir(4000).filter((x) => !dentro(x))
  expect(fora).toEqual([])
}, 900_000)
