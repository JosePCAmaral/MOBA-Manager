// Fotografa as telas do build nos tamanhos de celular e acusa o que não cabe.
// Sem pasta, usa telas/ e apaga as fotos antigas dela antes.
// Uso: npm run telas [pasta]. Precisa do Chrome instalado (ou CHROME=caminho).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { preview } from 'vite'
import { criarCarreirasDeFotos } from './carreirasDeFotos.ts'

const TAMANHOS = [['celular', 844, 390], ['pequeno', 740, 330], ['pc', 1280, 800]]
const CANDIDATOS = [
  process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
]
const caminho = CANDIDATOS.find((c) => c && existsSync(c))
if (!caminho) throw new Error('Chrome não encontrado. Informe o caminho em CHROME.')
const pasta = resolve(process.argv[2] ?? 'telas')
mkdirSync(pasta, { recursive: true })
// As antigas enganam: uma tela que mudou de nome continuaria aqui.
if (!process.argv[2]) for (const f of readdirSync(pasta)) if (f.endsWith('.png')) rmSync(join(pasta, f))
const arquivos = await criarCarreirasDeFotos()
const sw = resolve('dist/sw.js')
const swOriginal = readFileSync(sw)

const servidor = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'error' })
const perfil = mkdtempSync(join(tmpdir(), 'moba-telas-'))
const chrome = spawn(caminho, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${perfil}`, 'about:blank'], { stdio: 'ignore' })
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
let problemas = 0
const reclamar = (texto) => { problemas++; console.log(`PROBLEMA  ${texto}`) }

try {
  let alvo
  for (let i = 0; i < 60 && !alvo; i++) {
    await dormir(250)
    alvo = await fetch('http://127.0.0.1:9333/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => undefined)
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let n = 0
  const esperas = new Map()
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) esperas.get(m.id)?.(m.result ?? m.error)
    else if (m.method === 'Runtime.exceptionThrown') reclamar(`erro na página: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`)
  }
  const cmd = (method, params = {}) => new Promise((r) => { esperas.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })) })
  const js = async (expression) => (await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value
  const esperar = async (cond) => {
    for (let i = 0; i < 200; i++) { if (await js(`!!(${cond})`)) return; await dormir(50) }
    throw new Error(`Não aconteceu: ${cond}\nNa tela: ${await js('document.body.innerText.slice(0, 600)')}`)
  }
  const achar = (texto) => `[...document.querySelectorAll('button')].find(b => b.textContent.startsWith(${JSON.stringify(texto)}))`
  // Botões recém-aparecidos ignoram toques por 400 ms.
  const clicar = async (expressao) => { await dormir(450); await js(expressao) }
  const tocar = async (texto) => { await esperar(achar(texto)); await clicar(`${achar(texto)}.click()`) }

  await cmd('Runtime.enable')
  await cmd('Page.enable')
  // Mesma série em todas as fotos.
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647' })

  const BANCO = `indexedDB.open('moba-manager')`
  /** Muda o que está guardado no aparelho. `l` é a loja. */
  const noBanco = (mexer) => js(`new Promise((ok) => { const p = ${BANCO}; p.onsuccess = () => {
    const t = p.result.transaction(p.result.objectStoreNames[0], 'readwrite')
    const l = t.objectStore(p.result.objectStoreNames[0])
    ${mexer}
    t.oncomplete = () => { p.result.close(); ok() }
  } })`)
  const abrirCarreira = async (vaga) => {
    await cmd('Page.reload')
    await dormir(300)
    await esperar(`document.querySelectorAll('.credenciais li').length === 3`)
    await clicar(`document.querySelectorAll('.credenciais li')[${vaga - 1}].querySelector('.cartao').click()`)
    await esperar(`document.querySelector('.menu')`)
  }
  const escolherArquivo = (texto) => js(`(() => { const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(texto)}], 'carreira.json')); const i = document.querySelector('input[type=file]'); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)

  /** As janelas da entrada, a fase encerrada, o fim do ano e os avisos de quando algo falha. */
  async function situacoes(foto) {
    const importar = (vaga) => clicar(`document.querySelectorAll('.credenciais li')[${vaga - 1}].querySelector('.importar').click()`)
    const ocupada = (vaga) => esperar(`document.querySelectorAll('.credenciais li')[${vaga - 1}].className === 'ocupada'`)
    await importar(2)
    await escolherArquivo('isto não é uma carreira')
    await esperar(`document.querySelector('.folha')`)
    await dormir(250)
    await foto('entrada-arquivo-errado')
    await tocar('Fechar')
    await importar(2)
    await escolherArquivo(arquivos.vespera)
    await ocupada(2)
    await importar(3)
    await escolherArquivo(arquivos.fimDoAno)
    await ocupada(3)
    await dormir(800)
    await foto('entrada-cheia')
    await clicar(`document.querySelectorAll('.credenciais li')[1].querySelector('.mais').click()`)
    await tocar('Renomear')
    await dormir(250)
    await foto('entrada-renomear')
    await tocar('Cancelar')
    await clicar(`document.querySelector('.mais').click()`)
    await tocar('Excluir')
    await dormir(250)
    await foto('entrada-excluir')
    await tocar('Cancelar')

    await abrirCarreira(3)
    await esperar(`document.querySelector('.fim-do-ano')`)
    await foto('fim-do-ano')
    await tocar('Mundo')
    await esperar(`document.querySelector('.classificacao, .lugares')`)
    await tocar('Chave')
    await foto('mundo-chave-final')
    await clicar(`[...document.querySelectorAll('.lugares button')].find(b => b.textContent.includes('Campeões')).click()`)
    await foto('mundo-historico-final')

    await abrirCarreira(2)
    await tocar('Avançar')
    await tocar('Continuar')
    await esperar(`document.querySelector('.novidades')`)
    await dormir(250)
    await foto('fase-encerrada')
    await tocar('Continuar')
    await foto('inicio-playoffs')
    await abrirCarreira(2)
    await js(`Worker.prototype.postMessage = () => { throw new Error('foto') }`)
    await tocar('Avançar')
    await esperar(`document.querySelector('.aviso[role=alert]')`)
    await foto('inicio-falha')
    const mexerNoTime = async () => {
      await tocar('Time')
      await clicar(`[...document.querySelectorAll('.clube [role=tab]')][1].click()`)
      await clicar(`document.querySelectorAll('.treino-clube > .grupo input')[1].click()`)
      await clicar(`document.querySelector('.em-equipe .grupo input').click()`)
      await clicar(`document.querySelectorAll('.em-equipe .grupo input')[2].click()`)
    }
    await abrirCarreira(2)
    await js(`IDBObjectStore.prototype.put = () => { throw new DOMException('foto', 'QuotaExceededError') }`)
    await mexerNoTime()
    await esperar(`document.querySelector('.sem-espaco')`)
    await foto('sem-espaco')
    await abrirCarreira(2)
    await noBanco(`const r = l.get('2:resumo'); r.onsuccess = () => l.put({ ...r.result, revisao: -1 }, '2:resumo')`)
    await mexerNoTime()
    await esperar(`document.querySelector('.folha')`)
    await dormir(250)
    await foto('outra-aba')
    const { identifier } = await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `IDBFactory.prototype.open = () => { throw new Error('foto') }` })
    await cmd('Page.reload')
    await dormir(300)
    await esperar(`document.querySelector('.sem-guarda')`)
    await foto('entrada-sem-guarda')
    await cmd('Page.removeScriptToEvaluateOnNewDocument', { identifier })
    await cmd('Page.reload')
    await dormir(300)
    await esperar(`document.querySelector('.cartao')`)
  }

  /** Cria uma carreira e fotografa cada tela, até o fim da primeira série. */
  async function carreira(foto) {
    const escrever = (texto) => js(`(() => { const i = document.querySelector('.contrato input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(texto)}); i.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    const cartoes = `document.querySelectorAll('.cartao')`
    await esperar(`${cartoes}.length === 3`)
    await clicar(`${cartoes}[0].click()`)
    await esperar(`document.querySelector('.contrato')`)
    await foto('nova-carreira-vazia')
    await escrever('Wanderley Mendonça')
    await clicar(`document.querySelectorAll('.mural input')[4].click()`)
    await clicar(`document.querySelector('.times button').click()`)
    await foto('nova-carreira')
    await tocar('Começar carreira')
    await esperar(achar('Avançar'))
    await foto('inicio-comeco')
    await tocar('Avançar')
    await esperar(`document.querySelectorAll('.avancando .serie').length > 3`)
    await foto('avancando')
    // O primeiro treino contra outro time é na quarta.
    for (let i = 0; i < 3 && !(await js(`!!document.querySelector('[aria-label="Treino"]')`)); i++) {
      await tocar('Continuar')
      await tocar('Avançar')
      await esperar(achar('Continuar'))
    }
    await esperar(`document.querySelector('[aria-label="Treino"]')`)
    await foto('avancando-treino')
    await tocar('Pular placares')
    await esperar(achar('Jogar'))
    await foto('inicio-jogo')
    await tocar('Jogar')
    await esperar(achar('Começar'))
    await dormir(600)
    await foto('antes-da-partida')
    await clicar(`document.querySelector('.resumo').click()`)
    await esperar(`document.querySelector('.opcoes')`)
    await dormir(250)
    await foto('antes-da-partida-opcoes')
    await tocar('Pronto')
    await clicar(`document.querySelector('.voltar').click()`)
    const parte = (nome) => clicar(`[...document.querySelectorAll('.clube [role=tab]')].find(b => b.textContent === ${JSON.stringify(nome)}).click()`)
    await tocar('Time')
    await esperar(`document.querySelector('.figurinhas')`)
    await foto('time-elenco')
    await clicar(`document.querySelector('.banco button').click()`)
    await dormir(250)
    await foto('time-jogador')
    await tocar('Escalar')
    await dormir(100)
    await foto('time-jogador-escalado')
    await tocar('Deixar com o técnico')
    await tocar('Fechar')
    await parte('Treino')
    await foto('time-treino')
    await clicar(`document.querySelector('.plano-individual button').click()`)
    await dormir(250)
    await foto('time-treino-tecnico')
    await clicar(`document.querySelectorAll('.folha input')[3].click()`)
    await foto('time-treino-descanso')
    await clicar(`document.querySelectorAll('.folha input')[1].click()`)
    await clicar(`document.querySelector('.focos button').click()`)
    await foto('time-treino-atributo')
    await clicar(`document.querySelectorAll('.folha input')[2].click()`)
    await clicar(`document.querySelector('.focos button').click()`)
    await foto('time-treino-campeao')
    await clicar(`document.querySelectorAll('.folha input')[0].click()`)
    await tocar('Pronto')
    await clicar(`document.querySelectorAll('.treino-clube > .grupo input')[1].click()`)
    await foto('time-treino-equipe')
    await clicar(`document.querySelector('.contra-quem').click()`)
    await dormir(250)
    await foto('time-rivais')
    await tocar('Fechar')
    await parte('Staff')
    await foto('time-staff')
    // Janela, patch e cansaço só vêm semanas depois: as fotos usam a mesma carreira com isso já acontecendo.
    await js(`new Promise((ok) => { const p = indexedDB.open('moba-manager'); p.onsuccess = () => {
      const l = p.result.transaction(p.result.objectStoreNames[0], 'readwrite').objectStore(p.result.objectStoreNames[0])
      for (const k of ['1:0', '1:1']) { const r = l.get(k); r.onsuccess = () => { if (r.result) {
        const { mundo: m, vestiario: v, timeId } = r.result
        m.calendario.forEach((x) => { x.janela = true })
        const meus = m.jogadores.filter((x) => x.timeId === timeId)
        v.jogadores[meus[0].id].energia = -0.045
        v.relatorio = [{ jogadorId: meus[1].id, atributo: 'mecanica', de: 70, para: 71 }]
        const forca = (i) => ((i % 5) + 1) * (i % 2 ? 0.01 : -0.01)
        v.patch = { numero: 2, semana: 1, efeitos: Object.fromEntries(m.campeoes.filter((_, i) => i % 3 === 0).map((x, i) => [x.id, forca(i)])), proximo: { semana: 2, mudancas: Object.fromEntries(m.campeoes.filter((_, i) => i % 7 === 1).map((x, i) => [x.id, ((i % 3) + 1) * (i % 2 ? 0.01 : -0.01)])) } }
        l.put(r.result, k)
      } } }
      l.transaction.oncomplete = () => { p.result.close(); ok() }
    } })`)
    await cmd('Page.reload')
    await dormir(300)
    await esperar(`document.querySelector('.cartao')`)
    await clicar(`document.querySelector('.cartao').click()`)
    await esperar(`document.querySelector('.avisos-da-semana')`)
    await foto('inicio-avisos')
    // A data e o período mais longos do calendário, ao lado de três avisos.
    await js(`(() => { const d = document.querySelector('.inicio > header > div'); window.antes = d.innerHTML; d.innerHTML = '<h1>Semana 33, segunda</h1><p>Temporada 10, Preparação para o Mundial</p>' })()`)
    await foto('inicio-avisos-longo')
    await js(`document.querySelector('.inicio > header > div').innerHTML = window.antes`)
    await clicar(`[...document.querySelectorAll('.avisos-da-semana button')].find(b => b.textContent.toLowerCase().includes('patch')).click()`)
    await esperar(`document.querySelector('.patches')`)
    await foto('mundo-patch')
    await tocar('Início')
    await tocar('Jogar')
    await tocar('Começar')
    await esperar(`document.querySelector('.escolhas button')`)
    await clicar(`document.querySelector('.escolhas button').click()`)
    await esperar(achar('Simular o resto'))
    await foto('draft-patch')
    await clicar(`document.querySelector('.time.meu h2 button').click()`)
    await esperar(achar('Continuar série'))
    await dormir(500)
    await foto('inicio-serie-aberta')
    await tocar('Time')
    await clicar(`document.querySelector('.banco button').click()`)
    await dormir(250)
    await foto('time-jogador-serie-aberta')
    await noBanco(`const r = l.get('1:serie'); r.onsuccess = () => l.put({ ...r.result, versao: 0 }, '1:serie')`)
    await abrirCarreira(1)
    await foto('inicio-serie-perdida')
    await noBanco(`l.delete('1:serie')`)
    await abrirCarreira(1)
    await tocar('Time')
    await parte('Staff')
    await tocar('Ver candidatos')
    await dormir(250)
    await foto('time-candidatos')
    await tocar('Contratar')
    await foto('time-confirmar')
    await tocar('Fechar')
    await tocar('Mundo')
    await esperar(`document.querySelector('.classificacao')`)
    await foto('mundo-tabela')
    const lugar = (nome) => clicar(`[...document.querySelectorAll('.lugares button')].find(b => b.textContent.includes(${JSON.stringify(nome)})).click()`)
    await lugar('Liga Chinesa')
    await foto('mundo-grupos')
    await tocar('Chave')
    await foto('mundo-chave')
    await tocar('Jogos')
    await foto('mundo-jogos')
    await clicar(`document.querySelector('.passador button').click()`)
    await esperar(`document.querySelector('.jogos button')`)
    await clicar(`document.querySelector('.jogos button').click()`)
    await dormir(250)
    await foto('mundo-serie')
    await tocar('Fechar')
    await tocar('Estatísticas')
    await foto('mundo-estatisticas')
    await clicar(`document.querySelectorAll('.numeros input')[1].click()`)
    await foto('mundo-campeoes')
    await lugar('Mundial')
    await foto('mundo-torneio')
    await lugar('Rankings')
    await foto('mundo-rankings')
    await clicar(`document.querySelector('.classificacao .do-time').click()`)
    await dormir(250)
    await foto('ficha-time')
    await tocar('Fechar')
    await lugar('Campeões')
    await foto('mundo-historico')
    const partes = async (tela) => {
      for (let i = 0; i < await js(`document.querySelectorAll('.clube > header [role=tab]').length`); i++) {
        await clicar(`document.querySelectorAll('.clube > header [role=tab]')[${i}].click()`)
        await dormir(150)
        await foto(`${tela}-${i + 1}`)
      }
    }
    await tocar('Base')
    await esperar(`document.querySelector('.clube')`)
    await partes('base')
    await tocar('Mercado')
    await esperar(`document.querySelector('.mercado')`)
    await partes('mercado')
    await clicar(`document.querySelector('.clube > header [role=tab]').click()`)
    await clicar(`document.querySelector('.jogadores-do-mercado tbody button').click()`)
    await dormir(250)
    await foto('mercado-jogador')
    await tocar('Fechar')
    await tocar('Finanças')
    const financas = (nome) => clicar(`[...document.querySelectorAll('.financas [role=tab]')].find(b => b.textContent === ${JSON.stringify(nome)}).click()`)
    await foto('financas-resumo')
    await financas('Patrocínios')
    await foto('financas-patrocinios')
    await financas('Eventos')
    await foto('financas-eventos')
    await financas('Produtos')
    await foto('financas-produtos')
    await tocar('Início')
    await tocar('Opções')
    await dormir(250)
    await foto('opcoes-da-carreira')
    await tocar('Sair')
    await esperar(`${cartoes}.length === 3`)
    await dormir(800)
    await foto('entrada')
    await tocar('Som')
    await dormir(250)
    await foto('som')
    await tocar('Pronto')
    await clicar(`document.querySelector('.mais').click()`)
    await dormir(250)
    await foto('entrada-opcoes')
    await clicar(`document.querySelector('.fora-do-menu').click()`)
    await situacoes(foto)
  }

  for (const [nome, width, height] of TAMANHOS) {
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const foto = async (tela) => {
      await dormir(150)
      const { data } = await cmd('Page.captureScreenshot')
      writeFileSync(join(pasta, `${tela}-${nome}.png`), Buffer.from(data, 'base64'))
      const onde = `${tela} em ${width}x${height}`
      if (await js('document.documentElement.scrollWidth > innerWidth')) reclamar(`${onde}: rolagem lateral`)
      const fora = await js(`[...document.querySelectorAll('.principal, .tela > *:not(.palco), .centro > *, .inicio footer > *, .contrato > *, .credenciais button')].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < 0 }).map(b => b.className + ' ' + b.textContent.slice(0, 20)).join(', ')`)
      if (fora) reclamar(`${onde}: botão fora da tela: ${fora}`)
      const baixos = await js(`[...new Set([...document.querySelectorAll('button, select')].filter(b => b.offsetParent && b.getBoundingClientRect().height < (b.matches('.do-time') ? 20 : 43.5)).map(b => b.textContent.slice(0, 24)))].join(', ')`)
      if (baixos) reclamar(`${onde}: toque menor que 44 px: ${baixos}`)
      const letras = await js(`[...new Set([...document.querySelectorAll('body *')].filter(x => [...x.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !(x instanceof SVGElement) && parseFloat(getComputedStyle(x).fontSize) < 13).map(x => x.textContent.slice(0, 24)))].join(', ')`)
      const cortado = await js(`(() => { const t = document.querySelector('.opcoes, .grade ~ .painel .detalhe'); return !!t && t.scrollHeight > t.clientHeight + 1 })()`)
      if (cortado) reclamar(`${onde}: opções escondidas abaixo da dobra`)
      const cortadas = await js(`[...new Set([...document.querySelectorAll('.narracao li span, .escolhas-jogo li, .fala blockquote, .decisao h1, .time-jogo ul, .sigla, .decisao button, .controles button, .desfecho strong, .porque li, .porque p, .resumo-jogo header p, .resumo-jogo h1, .destaque strong, .jogadores td, .jogadores th, .fim-serie h1, .fim-serie li span, .conteudo > *, .nomes strong, .detalhe, .detalhe h2, .opinioes button > span, .equipe h2 b, .time h2 > span, .vez h1, .vez p, .cartao strong, .cartao span, .contrato > *, .metade strong, .evento b, .quando, .semana li, .painel-resumo, .painel-resumo h2, .inicio header p, .inicio h1, .serie, .fim-do-ano strong, .classificacao th > span:not(.oculto), .classificacao .do-time, .painel-resumo .do-time, .historico td, .elenco strong, .elenco small, .ficha-time header p, .casa i, .jogos span, .lugares b, .lugar h1, .lugar > header p, .detalhe-serie strong, .quem-troca strong, .abrir-trocas, .abas button, .painel > p, .planos, .clube h1, .condicao > span, .placa strong, .banco strong, .plano-individual strong, .plano-individual small, .ficha-jogador dd, .focos button, .de-campeao strong, .em-equipe .grupo, .contra-quem, .cracha-lista > section, .candidatos strong, .novidades li > div, .campanha span, .aviso, .sem-espaco span, .sem-guarda, .avisos-da-semana, .avisos-da-semana strong, .avisos-da-semana small, .mudancas strong, .ficha-time small, .financas .painel-fin, .financas dd, .financas li, .ofertas article')].filter(x => x.scrollWidth > x.clientWidth + 2 || x.scrollHeight > x.clientHeight + parseFloat(getComputedStyle(x).fontSize) * .4 || (x.className === 'detalhe' && x.offsetHeight > x.parentElement.offsetHeight)).filter(x => !x.matches('.rolar, .clube-da-vaga, .clube-da-vaga *')).map(x => x.textContent.slice(0, 40)))].join(' | ')`)
      const empilhados = await js(`[...document.querySelectorAll('.serie .do-time')].filter(x => { const [e, s] = [x.querySelector('svg, img'), x.querySelector('abbr')].map(y => y.getBoundingClientRect()); return e.bottom <= s.top + 2 || s.bottom <= e.top + 2 }).length`)
      if (empilhados) reclamar(`${onde}: escudo fora da linha da sigla`)
      if (cortadas) reclamar(`${onde}: texto cortado: ${cortadas}`)
      if (letras) reclamar(`${onde}: letra menor que 13 px: ${letras}`)
    }

    await cmd('Page.navigate', { url: 'http://localhost:4199/' })
    await esperar(`document.querySelector('main')`)
    // Apagar o banco espera a conexão da página fechar: a página vazia não tem nenhuma.
    await js('localStorage.clear()')
    await cmd('Storage.clearDataForOrigin', { origin: 'http://localhost:4199', storageTypes: 'indexeddb' })
    await cmd('Page.reload')
    await dormir(300)
    await carreira(foto)
    await tocar('Amistoso')
    await esperar(achar('Jogar'))
    await dormir(600)
    await foto('preparo')
    await clicar(`document.querySelector('.equipe h2 button').click()`)
    await dormir(250)
    await foto('escolher-time')
    await tocar('Fechar')
    await clicar(`document.querySelector('.resumo').click()`)
    await esperar(`document.querySelector('.opcoes')`)
    await clicar(`document.querySelectorAll('.opcoes input[type=radio]')[3].click()`)
    await dormir(250)
    await foto('opcoes')
    await clicar(`document.querySelectorAll('.opcoes input[type=radio]')[2].click()`)
    await tocar('Pronto')
    await tocar('Jogar')
    await foto('lados')
    await esperar(`document.querySelector('.escolhas button')`)
    await clicar(`document.querySelector('.escolhas button').click()`)
    for (let i = 0; i < 10; i++) {
      await esperar(achar('Simular o resto'))
      if (i === 5) {
        await foto('draft')
        await clicar(`document.querySelector('[role=tab]').click()`)
        await foto('draft-todos')
        await clicar(`document.querySelector('.lupa').click()`)
        await foto('draft-busca')
        await clicar(`document.querySelector('.lupa').click()`)
        await clicar(`document.querySelectorAll('[role=tab]')[1].click()`)
      }
      await clicar(`document.querySelector('.opinioes button')?.click()`)
      await dormir(50)
      if (!(await js(`!!document.querySelector('.painel .principal')`))) await clicar(`document.querySelector('.grade button:not(.fora)').click()`)
      await esperar(`document.querySelector('.painel .principal')`)
      if (i === 5) await foto('draft-selecao')
      if (i === 5) {
        const estouram = await js(`(async () => {
          const nomes = new Set()
          for (let t = 1; t < 6; t++) {
            document.querySelectorAll('[role=tab]')[t].click(); await new Promise(r => setTimeout(r, 30))
            for (let k = 0; k < document.querySelectorAll('.grade button').length; k++) {
              const b = document.querySelectorAll('.grade button')[k]
              if (b.classList.contains('fora')) continue
              if (b.getAttribute('aria-selected') !== 'true') { b.click(); await new Promise(r => setTimeout(r, 8)) }
              const d = document.querySelector('.detalhe')
              if ([...d.children].some(x => x.scrollWidth > x.clientWidth + 1) || d.offsetHeight > d.parentElement.offsetHeight) nomes.add(b.textContent)
            }
          }
          return [...nomes].join(', ')
        })()`)
        if (estouram) reclamar(`draft em ${width}x${height}: detalhe do campeão não cabe: ${estouram}`)
      }
      if (i === 5 && (await js(`(() => { const g = document.querySelector('.grade').getBoundingClientRect(); return g.bottom <= innerHeight && g.height >= 121 })()`)) !== true) reclamar(`draft em ${width}x${height}: menos de duas linhas da grade visíveis`)
      await clicar(`document.querySelector('.painel .principal').click()`)
      await dormir(100)
    }
    await esperar(achar('Começar partida'))
    await foto('posicoes')
    await cmd('Page.reload')
    await tocar('Amistoso')
    await esperar(achar('Continuar série'))
    await foto('retomada')
    await tocar('Continuar série')
    await tocar('Começar partida')
    const opcoes = `document.querySelectorAll('.decisao button')`
    let viuQuatro = false
    for (let i = 0; i < 6; i++) {
      await tocar('Pular até')
      await esperar(`${opcoes}.length || document.querySelector('.desfecho')`)
      if (!(await js(`${opcoes}.length`))) break
      if (i === 4) await foto('decisao')
      if (await js(`${opcoes}.length`) === 4) { viuQuatro = true; await foto('decisao-4-opcoes') }
      if (await js(`(() => { const d = document.querySelector('.decisao > div'); return d.scrollHeight > d.clientHeight + 1 })()`)) reclamar(`decisão ${i + 1} em ${width}x${height}: as opções precisam rolar`)
      await clicar(`${opcoes}[0].click()`)
      if (i === 4) { await dormir(700); await foto('partida') }
      await dormir(80)
    }
    if (!viuQuatro) console.log(`Em ${width}x${height}, nenhuma decisão com quatro opções apareceu.`)
    if (nome !== 'pc') {
      // Celular modesto: processador 4x mais lento.
      await cmd('Emulation.setCPUThrottlingRate', { rate: 4 })
      const quadros = await js(`new Promise(r => { let n = 0; const t0 = performance.now(); requestAnimationFrame(function q(t) { n++; if (t - t0 < 2000) requestAnimationFrame(q); else r(Math.round(n / (t - t0) * 1000)) }) })`)
      await cmd('Emulation.setCPUThrottlingRate', { rate: 1 })
      console.log(`Partida em ${width}x${height}, processador 4x mais lento: ${quadros} quadros por segundo`)
      if (quadros < 30) reclamar(`partida em ${width}x${height}: ${quadros} quadros por segundo`)
    }
    if (!(await js(`!!document.querySelector('.desfecho')`))) {
      if (await js(`${opcoes}.length`)) await clicar(`${opcoes}[0].click()`)
      await tocar('Ir para o resultado')
      await foto('confirmar-resultado')
      await tocar('Simular o resto?')
    } else await tocar('Ver resultado')
    await esperar(`document.querySelector('.pos-jogo')`)
    await dormir(500)
    await foto('resultado')
    await tocar('Trocar jogador')
    await dormir(300)
    await foto('trocar-jogador')
    await clicar(`document.querySelector('.trocas li > button').click()`)
    await dormir(150)
    await tocar('Pronto')
    for (const [i, x] of [[1, 'ouro'], [2, 'jogadores']]) {
      await clicar(`document.querySelectorAll('[role=tab]')[${i}].click()`)
      await dormir(150)
      await foto(`resultado-${x}`)
    }
    await js(`localStorage.clear(); localStorage.setItem('moba:preferencias', JSON.stringify({ modoPartida: 'direta', modoDraft: 'simulado' }))`)
    await cmd('Page.reload')
    await dormir(300)
    await tocar('Amistoso')
    await tocar('Jogar')
    for (let i = 0; i < 5; i++) {
      await esperar(`document.querySelector('.escolhas button')`)
      await clicar(`document.querySelector('.escolhas button').click()`)
      await esperar(`document.querySelector('.pos-jogo footer .principal')`)
      if (await js(`!!${achar('Ver a série')}`)) break
      await tocar('Próximo jogo')
    }
    await tocar('Ver a série')
    await dormir(600)
    await foto('fim-da-serie')
    // Depois da minha série, o dia termina com os outros jogos da minha liga.
    await cmd('Page.reload')
    await esperar(`document.querySelector('.cartao')`)
    await clicar(`document.querySelector('.cartao').click()`)
    await tocar('Jogar')
    await tocar('Começar')
    for (let i = 0; i < 5; i++) {
      await esperar(`document.querySelector('.escolhas button')`)
      await clicar(`document.querySelector('.escolhas button').click()`)
      await esperar(`document.querySelector('.pos-jogo footer .principal')`)
      if (await js(`!!${achar('Ver a série')}`)) break
      await tocar('Próximo jogo')
    }
    await tocar('Ver a série')
    await tocar('Voltar à carreira')
    await tocar('Avançar')
    await esperar(`document.querySelector('.placares-minha')`)
    await foto('avancando-minha-liga')
    await tocar('Continuar')
    await esperar(`document.querySelector('.inicio')`)
    await js(`localStorage.clear(); localStorage.setItem('moba:preferencias', JSON.stringify({ modoPartida: 'assistida', modoDraft: 'simulado' }))`)
    await cmd('Page.reload')
    await dormir(300)
    await tocar('Amistoso')
    await tocar('Jogar')
    await esperar(`document.querySelector('.escolhas button')`)
    await clicar(`document.querySelector('.escolhas button').click()`)
    await esperar(`document.querySelector('.controles')`)
    await clicar(`document.querySelectorAll('.controles input')[5].click()`)
    await dormir(nome === 'celular' ? 14000 : 4000)
    await clicar(`document.querySelector('.pausa').click()`)
    await foto('assistida')
  }
  await cmd('Page.navigate', { url: 'http://localhost:4199/#confronto' })
  await dormir(500)
  await cmd('Page.reload')
  await esperar(achar('Simular jogo'))
  await tocar('Simular jogo')
  await esperar(`document.querySelector('.resultado')`)
  await dormir(500)
  writeFileSync(join(pasta, 'confronto.png'), Buffer.from((await cmd('Page.captureScreenshot')).data, 'base64'))
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
  await cmd('Page.navigate', { url: 'http://localhost:4199/?em-pe' })
  await esperar(`getComputedStyle(document.querySelector('.vire')).display !== 'none'`)
  await dormir(300)
  const guardar = async (nome) => writeFileSync(join(pasta, `${nome}.png`), Buffer.from((await cmd('Page.captureScreenshot')).data, 'base64'))
  await guardar('vire-o-celular')
  // Um service worker diferente do instalado é uma versão nova. Por último: o aviso ficaria em todas as fotos.
  await js('navigator.serviceWorker.ready.then(() => true)')
  writeFileSync(sw, `${swOriginal}\n// versão nova para a foto\n`)
  for (const [nome, width, height] of TAMANHOS) {
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await cmd('Page.navigate', { url: `http://localhost:4199/?${nome}` })
    await esperar(`document.querySelector('.atualizacao')`)
    await dormir(800)
    await guardar(`versao-nova-${nome}`)
  }
  ws.close()
} finally {
  writeFileSync(sw, swOriginal)
  chrome.kill()
  await servidor.close()
  await dormir(500)
  try { rmSync(perfil, { recursive: true, force: true }) } catch { /* o Chrome ainda pode segurar arquivos */ }
}
console.log(problemas ? `${problemas} problema(s). Fotos em ${pasta}` : `Tudo cabe. Fotos em ${pasta}`)
process.exit(problemas ? 1 : 0)
