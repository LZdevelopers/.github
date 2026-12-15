/**
 * Chrome (ou Edge) sem dependência: acha o executável e abre uma sessão do
 * DevTools Protocol pelo WebSocket nativo do Node.
 *
 * Copiado do LZdev-Website (scripts/lib/browser.mjs). Aqui, usado por:
 *   · portfolio.mjs   prints dos sites e logos dos projetos do projetos.json
 *
 * POR QUE NÃO PUPPETEER/PLAYWRIGHT: este repositório não tem nenhuma dependência npm,
 * e o que precisamos (viewport, mídia emulada, navegar,
 * print) são meia dúzia de comandos do protocolo. O runner do GitHub Actions já
 * vem com o Google Chrome instalado; na máquina de vocês, o Chrome ou o Edge.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
].filter(Boolean)

/** Caminho do Chrome/Edge, ou encerra o processo explicando o que falta. */
export function findBrowser() {
  const browser = CANDIDATES.find((path) => existsSync(path))
  if (!browser) {
    console.error('Nenhum Chrome/Edge encontrado. Instale um deles ou defina CHROME_PATH com o caminho do executável.')
    process.exit(1)
  }
  return browser
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Abre um Chrome headless e devolve `{ page, close }`.
 *
 * A porta do DevTools é sorteada pelo próprio Chrome (`--remote-debugging-port=0`)
 * e lida do arquivo DevToolsActivePort do perfil temporário: sem porta fixa,
 * nada colide com outro Chrome aberto na máquina.
 *
 * `page.send(método, parâmetros)` fala o protocolo; `page.once(evento)` espera
 * um evento (ex.: 'Page.loadEventFired').
 */
export async function openBrowser({ lang = 'pt-BR' } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'lzdev-chrome-'))
  const proc = spawn(
    findBrowser(),
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      `--lang=${lang}`,
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  )

  let port = 0
  for (let i = 0; i < 100 && !port; i += 1) {
    await wait(100)
    try {
      port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0])
    } catch {
      /* o Chrome ainda está subindo */
    }
  }
  if (!port) throw new Error('o Chrome não abriu a porta do DevTools em 10 s')

  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const target = targets.find((item) => item.type === 'page')
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })

  let lastId = 0
  const pending = new Map()
  const listeners = new Map()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`))
      else resolve(message.result)
    } else if (message.method && listeners.has(message.method)) {
      for (const listener of listeners.get(message.method).splice(0)) listener(message.params)
    }
  })

  const page = {
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++lastId
        pending.set(id, { resolve, reject })
        socket.send(JSON.stringify({ id, method, params }))
      })
    },
    once(method, timeout = 45000) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${method} não chegou em ${timeout / 1000} s`)), timeout)
        const list = listeners.get(method) ?? []
        list.push((params) => {
          clearTimeout(timer)
          resolve(params)
        })
        listeners.set(method, list)
      })
    },
  }

  const close = () => {
    socket.close()
    proc.kill()
    // O Windows segura os arquivos do perfil por um instante depois do kill.
    setTimeout(() => {
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
      } catch {
        /* o perfil temporário fica para o sistema limpar */
      }
    }, 500).unref?.()
  }

  return { page, close }
}
