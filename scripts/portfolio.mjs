/**
 * Prints e logos dos projetos do projetos.json.
 *
 *   npm run portfolio                        (ou pelo GitHub: o workflow "Atualizar projetos")
 *   PORTFOLIO_PRINTS=todos npm run portfolio refaz o print de todos
 *   PORTFOLIO_PRINTS=fileosophy npm run portfolio
 *
 * ESCREVE em scripts/images/src/ (os originais; `npm run images` prepara a
 * versão que vai nos cartões):
 *   · screen-<projeto>.png   o print do site, 1920×1080
 *   · logo-<projeto>.png     o logo, rasterizado (SVG também) com fundo transparente
 *   · origens.json           de onde saiu cada logo e cada print enviado
 *
 * PRINT — QUANDO: só quando alguém pede. Com PORTFOLIO_PRINTS=novos (o padrão)
 * só o projeto que ainda não tem print ganha um. `todos` refaz todos; nomes
 * separados por vírgula refazem só esses. Um projeto com "print" (endereço de
 * uma imagem) usa essa imagem, e ela é baixada de novo quando o endereço muda.
 *
 * PRINT — COMO: o site abre numa tela de 1920×1080, em português, tema escuro,
 * fuso de Brasília e movimento reduzido (nenhuma animação de entrada sai pela
 * metade). Depois de 6 s, o print é a tela inteira, já em 16:9 — a janela do
 * cartão.
 *
 * LOGO: baixado quando falta o arquivo ou quando o endereço no projetos.json
 * mudou. O Chrome desenha a imagem (PNG, SVG, WebP ou JPG) num fundo
 * transparente; o images.py recorta, e pinta de branco se "logoBranca": true.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { openBrowser } from './lib/browser.mjs'
import { loadProjects, ROOT } from './projetos.mjs'

const SCREEN = { width: 1920, height: 1080 }
const SETTLE_MS = 6000
const LOGO_BOX = 640

const SRC = path.join(ROOT, 'scripts', 'images', 'src')
const ORIGINS = path.join(SRC, 'origens.json')
const printsWanted = (process.env.PORTFOLIO_PRINTS ?? 'novos').trim().toLowerCase() || 'novos'

let projects
try {
  projects = loadProjects()
} catch (error) {
  console.error(`Nada foi feito.\n\n${error.message}`)
  process.exit(1)
}

mkdirSync(SRC, { recursive: true })
const origins = existsSync(ORIGINS) ? JSON.parse(readFileSync(ORIGINS, 'utf8')) : {}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function wantsPrint(p, file) {
  if (!existsSync(file)) return true
  if (p.print) return origins[p.id]?.print !== p.print
  if (printsWanted === 'todos') return true
  if (printsWanted === 'novos') return false
  const list = printsWanted.split(',').map((item) => item.trim())
  return list.includes(p.id) || list.includes(p.nome.toLowerCase())
}

async function download(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'lzdev-readme-build' } })
  if (!response.ok) throw new Error(`${url} respondeu ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  let mime = response.headers.get('content-type')?.split(';')[0].trim() ?? ''
  // raw.githubusercontent.com serve SVG como text/plain; a extensão decide
  if (/\.svg(\?|$)/i.test(url) || bytes.subarray(0, 512).toString('utf8').includes('<svg')) mime = 'image/svg+xml'
  if (!mime.startsWith('image/')) mime = /\.webp(\?|$)/i.test(url) ? 'image/webp' : /\.jpe?g(\?|$)/i.test(url) ? 'image/jpeg' : 'image/png'
  return { bytes, mime }
}

async function navigate(page, url) {
  const loaded = page.once('Page.loadEventFired')
  const { errorText } = await page.send('Page.navigate', { url })
  if (errorText) throw new Error(`não abriu ${url}: ${errorText}`)
  await loaded
}

async function prepare(page, { width, height }) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await page.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'dark' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  })
  await page.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Sao_Paulo' }).catch(() => {})
  await page.send('Emulation.setLocaleOverride', { locale: 'pt-BR' }).catch(() => {})
  const { userAgent } = await page.send('Browser.getVersion')
  await page.send('Network.setUserAgentOverride', { userAgent: userAgent.replace('HeadlessChrome', 'Chrome'), acceptLanguage: 'pt-BR,pt;q=0.9' })
}

/** Print do site no ar: a tela inteira de 1920×1080. */
async function shootSite(page, url) {
  await prepare(page, SCREEN)
  await page.send('Emulation.setDefaultBackgroundColorOverride', {})
  await navigate(page, url)
  await wait(SETTLE_MS)
  // a página pode ter rolado sozinha (âncora, foco): o print é sempre do topo
  await page.send('Runtime.evaluate', { expression: 'window.scrollTo(0, 0)' })
  await wait(400)
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' })
  return Buffer.from(data, 'base64')
}

/**
 * Desenha uma imagem (logo ou print enviado) no Chrome e devolve o PNG.
 * `box`: o logo cabe inteiro num quadrado, em fundo transparente; o print
 * cobre a tela de 1920×1080 alinhado pelo topo e pelo centro.
 */
async function drawImage(page, { bytes, mime }, mode) {
  const size = mode === 'logo' ? { width: LOGO_BOX, height: LOGO_BOX } : SCREEN
  await prepare(page, size)
  await navigate(page, 'about:blank')
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  const fit = mode === 'logo' ? 'contain' : 'cover'
  const { exceptionDetails } = await page.send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      document.documentElement.style.cssText = 'margin:0;background:transparent'
      document.body.style.cssText = 'margin:0;background:transparent'
      const img = new Image()
      img.style.cssText = 'display:block;width:${size.width}px;height:${size.height}px;object-fit:${fit};object-position:center top'
      img.src = 'data:${mime};base64,${bytes.toString('base64')}'
      document.body.append(img)
      await img.decode()
    })()`,
  })
  if (exceptionDetails) throw new Error('a imagem não abriu no navegador (o arquivo é mesmo uma imagem?)')
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, ...size, scale: 1 } })
  return Buffer.from(data, 'base64')
}

const { page, close } = await openBrowser()
const failures = []
try {
  await page.send('Page.enable')
  for (const p of projects) {
    const label = p.nome.padEnd(22)
    origins[p.id] ??= {}

    const logoFile = path.join(SRC, `logo-${p.id}.png`)
    if (!existsSync(logoFile) || origins[p.id].logo !== p.logo) {
      try {
        writeFileSync(logoFile, await drawImage(page, await download(p.logo), 'logo'))
        origins[p.id].logo = p.logo
        console.log(`${label} logo baixado de ${p.logo}`)
      } catch (error) {
        failures.push(`${p.nome}: o logo não veio (${error.message})`)
      }
    } else {
      console.log(`${label} logo mantido`)
    }

    const shotFile = path.join(SRC, `screen-${p.id}.png`)
    if (wantsPrint(p, shotFile)) {
      try {
        if (p.print) {
          writeFileSync(shotFile, await drawImage(page, await download(p.print), 'print'))
          console.log(`${label} print a partir da imagem ${p.print}`)
        } else {
          writeFileSync(shotFile, await shootSite(page, p.site))
          console.log(`${label} print novo de ${p.site}`)
        }
        origins[p.id].print = p.print ?? null
      } catch (error) {
        failures.push(`${p.nome}: o print não saiu (${error.message})`)
      }
    } else {
      console.log(`${label} print mantido`)
    }
  }
} finally {
  close()
}

// projetos que saíram do projetos.json: os arquivos deles saem junto
const keep = new Set(projects.map((p) => p.id))
for (const id of Object.keys(origins)) if (!keep.has(id)) delete origins[id]
for (const file of readdirSync(SRC)) {
  const m = file.match(/^(?:logo|screen)-(.+)\.png$/)
  if (m && m[1] !== 'lzdev' && !keep.has(m[1])) {
    rmSync(path.join(SRC, file))
    console.log(`removido scripts/images/src/${file} (o projeto saiu do projetos.json)`)
  }
}
writeFileSync(ORIGINS, JSON.stringify(origins, null, 2) + '\n')

if (failures.length) {
  console.error(`\n${failures.map((f) => `  · ${f}`).join('\n')}`)
  process.exit(1)
}
console.log(`\nportfolio · ${projects.length} projeto(s) no projetos.json`)
