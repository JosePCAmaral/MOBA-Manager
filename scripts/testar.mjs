// No Windows, o Vitest falha quando a pasta atual começa com a letra da unidade em minúsculo
// ("c:\..."), como o VS Code costuma abrir. Aqui a letra é corrigida antes de iniciar.
import { spawnSync } from 'node:child_process'

const cwd = process.cwd().replace(/^[a-z]:/, (unidade) => unidade.toUpperCase())
const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
})
process.exit(status ?? 1)
