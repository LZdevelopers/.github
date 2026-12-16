/**
 * Gerador do README da organização LZdev.
 *
 *   npm run portfolio   (prints e logos dos projetos — ver portfolio.mjs)
 *   npm run images      (prepara prints, logos e fotos do GitHub)
 *   npm run build
 *
 * Lê projetos.json (os projetos), scripts/content.mjs (o resto do texto) e
 * scripts/images/, e escreve:
 *   profile/assets/*.svg   cartões animados (os temáticos em dark e light)
 *   profile/README.md      o README exibido em github.com/LZdevelopers
 *   preview.html           pré-visualização local, com troca de tema
 *
 * Sem dependências npm. Fontes e imagens vão embutidas em cada SVG — um <img>
 * não carrega nada externo. Se o Python com fontTools estiver disponível, as
 * fontes são recortadas só para os caracteres de cada arquivo; sem ele, vão
 * inteiras e o build avisa.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as C from './content.mjs'
import { brandIcons, strokeIcons } from './icons.mjs'
import * as Stella from './stella.mjs'
import { loadProjects } from './projetos.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const ASSETS = path.join(ROOT, 'profile', 'assets')
const IMAGES = path.join(HERE, 'images')
const METRICS = JSON.parse(readFileSync(path.join(HERE, 'metrics.json'), 'utf8'))

/** Erro de conteúdo: explica o que mudar e encerra sem escrever nada. */
function fail(message) {
  console.error(`\nO README não foi gerado.\n\n${message}\n`)
  process.exit(1)
}

let PROJECTS
try {
  PROJECTS = loadProjects()
} catch (error) {
  fail(error.message)
}

/* ========================================================================== */
/*  TOKENS — espelham lzdev-website/src/styles/index.css                      */
/*                                                                            */
/*  dark  · o tema do site: preto, grafite frio, branco como ação.            */
/*  light · a inversão já usada no GlobalTime: tinta quase preta e o azul     */
/*          #1d5bd8 (versão mais escura do azul da LZdev, contraste AA).      */
/*  Hero, projetos e CTA são sempre escuros: são os momentos de marca, e os   */
/*  três sites mostrados nos prints também são escuros.                       */
/* ========================================================================== */
const THEMES = {
  dark: {
    name: 'dark',
    card: '#050608',
    cardTop: '#0b0d11',
    surface: '#0e1014',
    surface2: '#15181e',
    line: 'rgba(255,255,255,0.09)',
    lineStrong: 'rgba(255,255,255,0.16)',
    grid: 'rgba(255,255,255,0.05)',
    ink: '#ffffff',
    soft: '#9aa0ac',
    muted: '#a2a8b4',
    faint: '#767d8b',
    accent: '#d4d8de',
    info: '#60a5fa',
    cat: ['#60a5fa', '#22d3ee', '#a78bfa'],
    onInk: '#000000',
  },
  light: {
    name: 'light',
    card: '#ffffff',
    cardTop: '#f6f7f9',
    surface: '#f6f7f9',
    surface2: '#ffffff',
    line: 'rgba(10,10,11,0.10)',
    lineStrong: 'rgba(10,10,11,0.18)',
    grid: 'rgba(10,10,11,0.055)',
    ink: '#0a0a0b',
    soft: '#6b7180',
    muted: '#4f5562',
    faint: '#7c8290',
    accent: '#2b2f36',
    info: '#1d5bd8',
    cat: ['#1d5bd8', '#0e7490', '#6d28d9'],
    onInk: '#ffffff',
  },
}
const DARK = THEMES.dark

/* ========================================================================== */
/*  TEXTO — medição pela tabela de métricas e registro de glifos por arquivo  */
/* ========================================================================== */
const FAMILY = {
  display: `'LZ Display','Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif`,
  sans: `'LZ Sans','Inter',system-ui,-apple-system,'Segoe UI',sans-serif`,
}
const FONT_FILE = { display: 'plus-jakarta-sans.woff2', sans: 'inter.woff2' }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const r1 = (n) => Math.round(n * 10) / 10

function nearestWeight(fam, w) {
  const ws = Object.keys(METRICS[fam]).map(Number)
  return ws.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a))
}

/** Largura do texto em px, já com letter-spacing. */
function measure(str, { fam = 'sans', w = 400, size = 14, ls = 0 } = {}) {
  const table = METRICS[fam][nearestWeight(fam, w)]
  let em = 0
  for (const ch of str) em += table[ch] ?? 0.56
  return em * size + ls * [...str].length
}

/** Quebra um texto em linhas de até `max` px (sem hifenizar). */
function wrap(text, max, o) {
  const lines = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && measure(next, o) > max) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** Largura e altura de um PNG, lidas do cabeçalho (IHDR). */
function pngSize(file) {
  const b = readFileSync(path.join(IMAGES, file))
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

let doc = null
const warnings = []

/**
 * <text>. `content` é string ou lista de trechos {text, fill, size}. Registra
 * os caracteres usados para o recorte de fonte. `max` só avisa quando estoura
 * — o conteúdo é editável e o aviso diz onde encurtar.
 */
function T(x, y, content, o = {}) {
  const { fam = 'sans', w = 400, size = 14, fill, anchor, ls = 0, upper = false, cls = '', max } = o
  const parts = (Array.isArray(content) ? content : [{ text: content }]).map((p) => ({
    ...p,
    text: upper ? p.text.toLocaleUpperCase('pt-BR') : p.text,
  }))
  const full = parts.map((p) => p.text).join('')
  for (const ch of full) doc.chars[fam].add(ch)
  if (max && measure(full, { fam, w, size, ls }) > max) {
    warnings.push(`${doc.name}: "${full}" passa de ${max}px — encurte em content.mjs`)
  }
  const attrs = [
    `x="${r1(x)}"`,
    `y="${r1(y)}"`,
    `class="${fam === 'display' ? 'd' : 's'}${cls ? ' ' + cls : ''}"`,
    `font-size="${size}"`,
    `font-weight="${w}"`,
    fill && `fill="${fill}"`,
    anchor && `text-anchor="${anchor}"`,
    ls && `letter-spacing="${ls}"`,
  ].filter(Boolean)
  const inner = parts
    .map((p) => {
      const a = [p.fill && `fill="${p.fill}"`, p.size && `font-size="${p.size}"`].filter(Boolean)
      return a.length ? `<tspan ${a.join(' ')}>${esc(p.text)}</tspan>` : esc(p.text)
    })
    .join('')
  return `<text ${attrs.join(' ')}>${inner}</text>`
}

/* ========================================================================== */
/*  ÍCONES E IMAGENS                                                          */
/* ========================================================================== */
/** Ícone de traço do site; `px` é a espessura visual final. */
function SI(name, x, y, size, color, px = 1.7) {
  const k = size / 24
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${k})" fill="none" stroke="${color}" stroke-width="${r1(px / k)}" stroke-linecap="round" stroke-linejoin="round">${strokeIcons[name]}</g>`
}

/** Logo de marca (Simple Icons) na cor oficial — ou na tinta do tema. */
function BI(name, x, y, size, ink) {
  const icon = brandIcons[name]
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${size / 24})"><path d="${icon.path}" fill="${icon.color ?? ink}"/></g>`
}

/** Nome de tecnologia → ícone de marca, quando existe. */
const TECH_ICON = {
  HTML: 'html', CSS: 'css', JavaScript: 'javascript', React: 'react', PHP: 'php',
  Laravel: 'laravel', 'Node.js': 'nodejs', MySQL: 'mysql', Git: 'git', Figma: 'figma', GitHub: 'github',
}

/** Imagem de scripts/images/ como data URI (gerada por `npm run images`). */
function dataUri(file) {
  const p = path.join(IMAGES, file)
  if (!existsSync(p)) throw new Error(`Falta scripts/images/${file} — rode \`npm run images\``)
  const type = file.endsWith('.webp') ? 'image/webp' : 'image/png'
  return `data:${type};base64,${readFileSync(p).toString('base64')}`
}

/**
 * A marca da LZdev — o arquivo original do site, não um redesenho. Vai uma
 * vez no <defs> e é reutilizada com <use> (o brilho é uma cópia desfocada).
 */
const MARK_PX = 480
const markDef = () => `<image id="mark" width="${MARK_PX}" height="${MARK_PX}" href="${dataUri('logo-lzdev.png')}"/>`
function mark(cx, cy, size, { glow = false, cls = '', style = '' } = {}) {
  const k = size / MARK_PX
  const use = `<use href="#mark" transform="translate(${r1(cx - size / 2)} ${r1(cy - size / 2)}) scale(${r1(k * 1000) / 1000})"/>`
  return `<g class="${cls}" style="${style}">${glow ? `<g filter="url(#glow)" class="breathe">${use}</g>` : ''}${use}</g>`
}

/**
 * Entrada da marca: a stella octangula se desenha em vetor (geometria medida
 * no logo, ver stella.mjs) e, ao terminar, dá lugar à imagem original — o
 * vetor existe só para a animação. Sem animação (prefers-reduced-motion), o
 * vetor nem aparece e fica só a imagem.
 */
function markDraw(cx, cy, size, d0 = 0) {
  const k = size / Stella.SIZE
  const paths = Stella.strokes
    .map((s, i) => `<path d="${Stella.toPath(s)}" pathLength="1" class="ln" style="${delay(d0 + s.stage * 0.45 + (i % 3) * 0.06)}"/>`)
    .join('')
  const lines = (extra) =>
    `<g fill="none" stroke="#fff" stroke-width="${Stella.STROKE}" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths}</g>`
  return `<g class="vec" style="${delay(d0)}"><g transform="translate(${r1(cx - size / 2)} ${r1(cy - size / 2)}) scale(${r1(k * 1000) / 1000})">
${lines(`filter="url(#glow-v)" opacity=".8"`)}
${lines('')}
</g></g>
${mark(cx, cy, size, { glow: true, cls: 'after', style: delay(d0 + 2.4) })}`
}

/* ========================================================================== */
/*  PEÇAS COMUNS                                                              */
/* ========================================================================== */
const BASE_CSS = `
.d{font-family:${FAMILY.display}}
.s{font-family:${FAMILY.sans}}
.rise{animation:rise .9s cubic-bezier(.22,1,.36,1) both}
.fade{animation:fade 1.2s ease both}
.reveal{transform-box:fill-box;transform-origin:center;animation:reveal 1.6s cubic-bezier(.22,1,.36,1) both}
.breathe{animation:breathe 4.8s ease-in-out infinite}
.float{animation:float 6s ease-in-out infinite}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 80s linear infinite}
.spin-r{transform-box:fill-box;transform-origin:center;animation:spin 120s linear infinite reverse}
.grow-x{transform-box:fill-box;transform-origin:0 50%;animation:grow-x 2.6s cubic-bezier(.65,0,.35,1) both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .7s cubic-bezier(.22,1,.36,1) both}
.sheen{animation:sheen 4.5s cubic-bezier(.22,1,.36,1) infinite}
.vec{opacity:0;animation:vec 3.6s linear both}
.ln{stroke-dasharray:1 1.1;animation:ln 1.1s cubic-bezier(.65,0,.35,1) both}
.after{animation:fade 1.1s ease both}
@keyframes vec{0%,76%{opacity:1}100%{opacity:0}}
@keyframes ln{from{stroke-dashoffset:1.05}to{stroke-dashoffset:0}}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes reveal{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
@keyframes breathe{0%,100%{opacity:.35}50%{opacity:.85}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes grow-x{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes sheen{0%{transform:translateX(-160px) skewX(-18deg)}45%,100%{transform:translateX(460px) skewX(-18deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`

const delay = (s) => `animation-delay:${r1(s)}s`

/** Grade com máscara radial — o fundo do Hero do site. */
function gridDefs(t, { w, h, cx = w / 2, cy = h / 2, rx = 0.6, id = 'grid', size = 40 }) {
  return `
<pattern id="${id}-p" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><path d="M${size} 0H0V${size}" stroke="${t.grid}" stroke-width="1"/></pattern>
<radialGradient id="${id}-g" cx="${r1(cx / w)}" cy="${r1(cy / h)}" r="${rx}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="${id}-m"><rect width="${w}" height="${h}" fill="url(#${id}-g)"/></mask>`
}
const gridLayer = (w, h, id = 'grid') => `<rect width="${w}" height="${h}" fill="url(#${id}-p)" mask="url(#${id}-m)"/>`
const glowFilter = (id = 'glow', sd = 7) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`
const radial = (id, color, op) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

/** Fundo de cartão: placa com leve gradiente vertical e borda fina. */
function cardBg(w, h, t, { r = 22, id = 'cardbg' } = {}) {
  return {
    defs: `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.cardTop}"/><stop offset="1" stop-color="${t.card}"/></linearGradient>`,
    body: `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="url(#${id})" stroke="${t.line}"/>`,
  }
}

/** Chips de tecnologia em linha. */
function techChips(x, y, items, t, { gap = 8 } = {}) {
  let cx = x
  return items
    .map((name, i) => {
      const icon = TECH_ICON[name]
      const o = { fam: 'sans', w: 500, size: 12 }
      const w = (icon ? 30 : 12) + measure(name, o) + 12
      const g = `<g class="rise" style="${delay(0.5 + i * 0.08)}">
<rect x="${r1(cx)}" y="${y}" width="${r1(w)}" height="28" rx="9" fill="${t.surface2}" stroke="${t.line}"/>
${icon ? BI(icon, cx + 10, y + 7, 14, t.ink) : ''}
${T(cx + (icon ? 30 : 12), y + 18.5, name, { ...o, fill: t.accent })}
</g>`
      cx += w + gap
      return g
    })
    .join('')
}

/** Cabeçalho de seção: "RÓTULO ─────" + título (+ subtítulo). */
function sectionHead(s, t, { w = 1200, x = 0, y = 0 } = {}) {
  const lab = { fam: 'sans', w: 600, size: 12, ls: 2, upper: true }
  const lineX = x + measure(s.eyebrow.toLocaleUpperCase('pt-BR'), lab) + 18
  return `
<g class="rise">${T(x, y + 22, s.eyebrow, { ...lab, fill: t.faint })}</g>
<linearGradient id="hl" x1="0" x2="1"><stop offset="0" stop-color="${t.ink}" stop-opacity=".22"/><stop offset="1" stop-color="${t.ink}" stop-opacity="0"/></linearGradient>
<rect x="${r1(lineX)}" y="${y + 17.5}" width="${r1(x + w - lineX)}" height="1" fill="url(#hl)" class="grow-x" style="${delay(0.2)}"/>
<g class="rise" style="${delay(0.12)}">${T(x, y + 66, s.title, { fam: 'display', w: 700, size: 32, ls: -0.8, fill: t.ink, max: w })}</g>
${s.subtitle ? `<g class="rise" style="${delay(0.24)}">${T(x, y + 98, s.subtitle, { size: 15.5, fill: t.muted, max: w })}</g>` : ''}`
}

/* ========================================================================== */
/*  CARTÕES                                                                   */
/* ========================================================================== */

/** HERO — sempre escuro, na composição do Hero do site. */
function hero() {
  const t = DARK
  const W = 1200, H = 500
  const bg = cardBg(W, H, t, { r: 28 })
  const sx = 922, sy = 250 // centro da marca
  const titleO = { fam: 'display', w: 700, size: 58, ls: -1.9 }

  const title = C.hero.title
    .map((line, i) =>
      `<g class="rise" style="${delay(0.2 + i * 0.12)}">${T(
        56,
        196 + i * 64,
        line.map((p) => ({ text: p.text, fill: p.accent ? t.ink : t.soft })),
        { ...titleO, max: 660 },
      )}</g>`,
    )
    .join('')

  const subtitle = C.hero.subtitle.map((l, i) => T(56, 370 + i * 27, l, { size: 17, fill: t.muted, max: 620 })).join('')

  const defs = `${bg.defs}${markDef()}${gridDefs(t, { w: W, h: H, cx: sx, cy: sy, rx: 0.55 })}${glowFilter('glow', 10)}${glowFilter('glow-v', 16)}
${radial('halo', '#ffffff', 0.12)}${radial('tint-a', t.cat[0], 0.15)}${radial('tint-b', t.cat[2], 0.12)}
<clipPath id="clip"><rect width="${W}" height="${H}" rx="28"/></clipPath>`

  const body = `${bg.body}
<g clip-path="url(#clip)">
<ellipse cx="160" cy="-40" rx="420" ry="220" fill="url(#tint-a)"/>
<ellipse cx="1180" cy="540" rx="460" ry="240" fill="url(#tint-b)"/>
${gridLayer(W, H)}
<circle cx="${sx}" cy="${sy}" r="250" fill="url(#halo)" class="breathe"/>
<circle cx="${sx}" cy="${sy}" r="212" stroke="${t.line}" stroke-dasharray="2 9" class="spin"/>
<circle cx="${sx}" cy="${sy}" r="166" stroke="rgba(255,255,255,0.06)" stroke-dasharray="60 14" class="spin-r"/>
${markDraw(sx, sy, 320, 0.3)}
</g>
<g class="fade">
${mark(70, 54, 30)}
${T(94, 61, C.org.name, { fam: 'display', w: 700, size: 21, ls: -0.4, fill: t.ink })}
${T(1144, 60, `github.com/${C.org.login}`, { size: 13, fill: t.faint, anchor: 'end' })}
</g>
<rect x="56" y="92" width="1088" height="1" fill="${t.line}" class="grow-x" style="${delay(0.2)}"/>
${title}
<g class="rise" style="${delay(0.7)}">${subtitle}</g>`

  return finalize('hero', { w: W, h: H, defs, body, title: `${C.org.name} — ${C.hero.title.flat().map((p) => p.text).join('')}` })
}

/** Botões-pílula de link (site, e-mail, repositórios). */
function linkPill(l, t) {
  const o = { fam: 'sans', w: 600, size: 14 }
  const tw = measure(l.label, o)
  const arrow = l.primary ? 22 : 0
  const W = Math.ceil(20 + 18 + 10 + tw + arrow + 20)
  const H = 44
  const fg = l.primary ? t.onInk : t.ink
  const body = l.primary
    ? `<rect width="${W}" height="${H}" rx="22" fill="${t.ink}"/>`
    : `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="21.5" fill="${t.surface}" stroke="${t.lineStrong}"/>`
  return finalize(`link-${l.id}-${t.name}`, {
    w: W,
    h: H,
    title: l.label,
    body: `${body}
${SI(l.icon, 20, 13, 18, fg, 1.8)}
${T(48, 27, l.label, { ...o, fill: fg })}
${l.primary ? SI('arrowUpRight', W - 36, 15, 14, fg, 2) : ''}`,
  })
}

/** Cabeçalho de seção avulso (projetos, equipe). */
function headSvg(id, s, t) {
  const H = s.subtitle ? 116 : 84
  return finalize(`head-${id}-${t.name}`, { w: 1200, h: H, body: sectionHead(s, t), title: `${s.eyebrow}: ${s.title}` })
}

/**
 * PROJETO — texto de um lado, print do site do outro numa janela de
 * navegador; `flip` alterna o lado para a lista ter ritmo.
 * Sempre escuro: os três sites são escuros e o print precisa da moldura preta.
 */
function projectCard(p, ci, flip) {
  const t = DARK
  const W = 1200, H = 440
  const accent = t.cat[ci % 3]
  const bg = cardBg(W, H, t, { r: 24 })

  // janela do navegador: barra + print 16:9
  const fw = 620, barH = 34, shotH = Math.round((fw * 9) / 16)
  const fh = barH + shotH
  const fx = flip ? 40 : W - 40 - fw
  const fy = Math.round((H - fh) / 2)
  const tx = flip ? fx + fw + 56 : 56 // coluna de texto
  const colW = flip ? W - tx - 48 : fx - 56 - 48

  // o logo cabe em 32×36 pela proporção: um logo alto (o Atlas) ganha altura
  const ls = pngSize(`logo-${p.id}.png`)
  const k = Math.min(32 / ls.w, 36 / ls.h)
  const lw = r1(ls.w * k), lh = r1(ls.h * k)
  const logo = `<rect x="${tx}" y="64" width="48" height="48" rx="13" fill="${t.surface2}" stroke="${t.lineStrong}"/><image x="${r1(tx + 24 - lw / 2)}" y="${r1(88 - lh / 2)}" width="${lw}" height="${lh}" href="${dataUri(`logo-${p.id}.png`)}"/>`

  // o que vem do projetos.json tem de caber no cartão — senão, o erro diz o que encurtar
  const textO = { size: 15.5 }
  const lines = wrap(p.descricao, colW, textO)
  if (lines.length > 4) {
    fail(`projetos.json, "${p.nome}": a "descricao" ocupa ${lines.length} linhas no cartão e cabem 4. Encurte o texto (hoje, ${p.descricao.length} caracteres; uns 190 cabem).`)
  }
  if (measure(p.nome, { fam: 'display', w: 800, size: 38, ls: -1.2 }) > colW) {
    fail(`projetos.json, "${p.nome}": o "nome" não cabe numa linha do cartão. Use um nome mais curto.`)
  }
  const chipsW = p.tags.reduce((sum, name) => sum + (TECH_ICON[name] ? 30 : 12) + measure(name, { w: 500, size: 12 }) + 12 + 8, -8)
  if (chipsW > colW) {
    fail(`projetos.json, "${p.nome}": as "tags" não cabem numa linha do cartão. Tire uma ou use nomes mais curtos.`)
  }

  const urlO = { size: 14, w: 600 }
  const uw = 20 + 16 + 10 + measure(p.urlLabel, urlO) + 10 + 14 + 18
  const shot = dataUri(`screen-${p.id}.webp`)

  const defs = `${bg.defs}
${gridDefs(t, { w: W, h: H, cx: fx + fw / 2, cy: H / 2, rx: 0.5 })}${radial('acc', accent, 0.22)}${glowFilter('glow', 8)}
<clipPath id="clip"><rect width="${W}" height="${H}" rx="24"/></clipPath>
<clipPath id="shot"><path d="M${fx} ${fy + barH}h${fw}v${shotH - 12}a12 12 0 0 1-12 12h-${fw - 24}a12 12 0 0 1-12-12z"/></clipPath>
<linearGradient id="top" x1="0" x2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0"/><stop offset=".5" stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient>
<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#9aa0ac" stop-opacity="0"/><stop offset=".5" stop-color="#9aa0ac" stop-opacity=".35"/><stop offset="1" stop-color="#9aa0ac" stop-opacity="0"/></linearGradient>
<clipPath id="btn"><rect x="${tx}" y="352" width="${r1(uw)}" height="42" rx="21"/></clipPath>`

  const body = `${bg.body}
<g clip-path="url(#clip)">
<ellipse cx="${fx + fw / 2}" cy="${H / 2}" rx="420" ry="230" fill="url(#acc)"/>
${gridLayer(W, H)}
<rect x="0" y="0" width="${W}" height="1.5" fill="url(#top)" class="grow-x"/>
</g>
<g class="rise" style="${delay(0.35)}">
<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="12" fill="#0b0d11" stroke="${t.lineStrong}"/>
${SI('globe', fx + fw / 2 - measure(p.urlLabel, { size: 12 }) / 2 - 20, fy + 11, 12, t.faint, 1.8)}
${T(fx + fw / 2 + 0, fy + 21.5, p.urlLabel, { size: 12, fill: t.faint, anchor: 'middle' })}
<rect x="${fx}" y="${fy + barH}" width="${fw}" height="1" fill="${t.line}"/>
<image x="${fx}" y="${fy + barH}" width="${fw}" height="${shotH}" href="${shot}" preserveAspectRatio="xMidYMin slice" clip-path="url(#shot)"/>
</g>
<g class="rise">${logo}</g>
<g class="rise" style="${delay(0.1)}">${T(tx, 160, p.nome, { fam: 'display', w: 800, size: 38, ls: -1.2, fill: t.ink })}</g>
<g class="rise" style="${delay(0.2)}">${lines.map((l, i) => T(tx, 198 + i * 25, l, { ...textO, fill: t.muted })).join('')}</g>
${techChips(tx, 306, p.tags, t)}
<g class="rise" style="${delay(0.8)}">
<rect x="${tx}" y="352" width="${r1(uw)}" height="42" rx="21" fill="#fff"/>
<g clip-path="url(#btn)"><rect x="${tx}" y="352" width="70" height="42" fill="url(#sh)" class="sheen" style="${delay(1.8 + ci * 0.6)}"/></g>
${SI('globe', tx + 20, 365, 16, '#000', 1.8)}
${T(tx + 46, 378, p.urlLabel, { ...urlO, fill: '#000' })}
${SI('arrowUpRight', tx + uw - 32, 366, 14, '#000', 2)}
</g>`

  return finalize(`project-${p.id}`, { w: W, h: H, defs, body, title: `${p.nome} — ${p.descricao}` })
}

/** STACK — três camadas, com os logos oficiais. */
function stackCard(t) {
  const W = 1200, top = 112, gap = 21
  const colW = (W - gap * 2) / 3
  const tileW = (colW - 48 - 12) / 2, tileH = 52
  const rows = Math.max(...C.stack.groups.map((g) => Math.ceil(g.items.length / 2)))
  const cardH = 86 + rows * tileH + (rows - 1) * 12 + 24
  const H = top + cardH + 2

  const groups = C.stack.groups
    .map((g, gi) => {
      const x = gi * (colW + gap)
      const tiles = g.items
        .map((it, i) => {
          const tx = x + 24 + (i % 2) * (tileW + 12)
          const ty = top + 86 + Math.floor(i / 2) * (tileH + 12)
          return `<g class="rise" style="${delay(0.35 + gi * 0.15 + i * 0.07)}">
<rect x="${r1(tx)}" y="${ty}" width="${r1(tileW)}" height="${tileH}" rx="13" fill="${t.surface2}" stroke="${t.line}"/>
${BI(it.icon, tx + 15, ty + 15, 22, t.ink)}
${T(tx + 50, ty + 31, it.name, { size: 14.5, w: 600, fill: t.ink })}
</g>`
        })
        .join('')
      return `<g class="rise" style="${delay(0.2 + gi * 0.15)}">
<rect x="${r1(x + 0.5)}" y="${top + 0.5}" width="${r1(colW - 1)}" height="${cardH - 1}" rx="20" fill="${t.surface}" stroke="${t.line}"/>
<rect x="${r1(x + 24)}" y="${top + 26}" width="18" height="3" rx="1.5" fill="${t.cat[gi % 3]}"/>
${T(x + 24, top + 54, g.label, { fam: 'display', w: 700, size: 18, ls: -0.3, fill: t.ink })}
${T(x + 24, top + 74, g.caption, { size: 13, fill: t.faint, max: colW - 48 })}
</g>${tiles}`
    })
    .join('')

  return finalize(`stack-${t.name}`, {
    w: W,
    h: H,
    body: sectionHead(C.stack, t) + groups,
    title: `${C.stack.title}: ` + C.stack.groups.map((g) => `${g.label}: ${g.items.map((i) => i.name).join(', ')}`).join('; '),
  })
}

/** PROCESSO — linha do tempo que se preenche. */
function processCard(t) {
  const W = 1200, H = 330
  const n = C.process.steps.length
  const cw = W / n
  const lineY = 160
  const steps = C.process.steps
    .map((s, i) => {
      const cx = cw * i + cw / 2
      const d = 0.4 + i * 0.36
      return `<g class="pop" style="${delay(d)}">
<circle cx="${r1(cx)}" cy="${lineY}" r="29" fill="${t.surface}" stroke="${t.lineStrong}"/>
${SI(s.icon, cx - 11, lineY - 11, 22, t.ink, 1.7)}
</g>
<g class="rise" style="${delay(d + 0.1)}">
${T(cx, 222, s.title, { fam: 'display', w: 700, size: 16.5, ls: -0.2, fill: t.ink, anchor: 'middle', max: cw - 8 })}
${T(cx, 245, s.deliverable, { size: 13, fill: t.muted, anchor: 'middle', max: cw - 8 })}
</g>`
    })
    .join('')

  const defs = `<linearGradient id="prog" x1="0" x2="1"><stop offset="0" stop-color="${t.cat[0]}"/><stop offset=".5" stop-color="${t.cat[1]}"/><stop offset="1" stop-color="${t.cat[2]}"/></linearGradient>`
  const body = `${sectionHead(C.process, t)}
<rect x="${cw / 2}" y="${lineY - 1}" width="${W - cw}" height="2" rx="1" fill="${t.line}"/>
<rect x="${cw / 2}" y="${lineY - 1}" width="${W - cw}" height="2" rx="1" fill="url(#prog)" class="grow-x" style="${delay(0.4)};animation-duration:${r1(n * 0.36 + 0.4)}s"/>
${steps}
<g class="rise" style="${delay(0.4 + n * 0.36)}">${T(W / 2, 304, C.process.highlight, { fam: 'display', w: 600, size: 17, fill: t.ink, anchor: 'middle' })}</g>`
  return finalize(`process-${t.name}`, {
    w: W,
    h: H,
    defs,
    body,
    title: `${C.process.title}: ` + C.process.steps.map((s) => `${s.title} (${s.deliverable})`).join(', '),
  })
}

/** EQUIPE — um cartão por dev, com a foto do GitHub. */
function memberCard(m, t, ci) {
  const W = 590, H = 196
  const bg = cardBg(W, H, t, { r: 22 })
  const accent = t.cat[ci % 3]
  const ax = 92, ay = 98, ar = 46
  const handleO = { size: 13, w: 500 }
  const hw = measure(`@${m.github}`, handleO)
  const focusO = { size: 13, w: 500 }
  const fw = 38 + measure(m.focus, focusO) + 14

  const defs = `${bg.defs}
<linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.cat[0]}"/><stop offset=".5" stop-color="${t.cat[1]}"/><stop offset="1" stop-color="${t.cat[2]}"/></linearGradient>
${radial('acc', accent, t.name === 'dark' ? 0.16 : 0.1)}
<clipPath id="clip"><rect width="${W}" height="${H}" rx="22"/></clipPath>
<clipPath id="av"><circle cx="${ax}" cy="${ay}" r="${ar}"/></clipPath>`

  const body = `${bg.body}
<g clip-path="url(#clip)"><ellipse cx="${ax}" cy="${ay}" rx="170" ry="130" fill="url(#acc)"/></g>
<g class="pop">
<circle cx="${ax}" cy="${ay}" r="${ar + 10}" stroke="url(#ringg)" stroke-width="1.5" stroke-dasharray="3 7" class="spin"/>
<circle cx="${ax}" cy="${ay}" r="${ar}" fill="${t.surface2}"/>
<image x="${ax - ar}" y="${ay - ar}" width="${ar * 2}" height="${ar * 2}" href="${dataUri(`avatar-${m.github}.webp`)}" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>
<circle cx="${ax}" cy="${ay}" r="${ar}" stroke="${t.lineStrong}"/>
</g>
<g class="rise" style="${delay(0.15)}">
${T(176, 80, m.name, { fam: 'display', w: 700, size: 21, ls: -0.4, fill: t.ink, max: 380 })}
${T(176, 104, m.role, { size: 14, fill: t.muted })}
</g>
<g class="rise" style="${delay(0.3)}">
<rect x="176" y="122" width="${r1(fw)}" height="32" rx="10" fill="${t.surface2}" stroke="${t.line}"/>
${SI('code', 188, 130, 16, accent, 1.8)}
${T(214, 142.5, m.focus, { ...focusO, fill: t.accent })}
</g>
<g class="fade" style="${delay(0.4)}">
${BI('github', 560 - hw - 22, 26, 15, t.faint)}
${T(560, 38, `@${m.github}`, { ...handleO, fill: t.faint, anchor: 'end' })}
</g>`
  return finalize(`member-${m.id}-${t.name}`, { w: W, h: H, defs, body, title: `${m.name} — ${m.role}. ${m.focus}. GitHub: @${m.github}` })
}

/** CTA — sempre escuro, fecha a página como o site fecha. */
function ctaCard() {
  const t = DARK
  const W = 1200, H = 300
  const bg = cardBg(W, H, t, { r: 28 })
  const sx = 1000, sy = 150
  const bO = { fam: 'display', w: 700, size: 15.5 }
  const bw = 26 + measure(C.cta.button, bO) + 12 + 16 + 22
  const by = 214

  const defs = `${bg.defs}${markDef()}${gridDefs(t, { w: W, h: H, cx: sx, cy: sy, rx: 0.6 })}${glowFilter('glow', 9)}${glowFilter('glow-v', 16)}${radial('halo', '#ffffff', 0.12)}${radial('tint', t.cat[0], 0.14)}
<clipPath id="clip"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="btn"><rect x="56" y="${by}" width="${r1(bw)}" height="48" rx="24"/></clipPath>
<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#9aa0ac" stop-opacity="0"/><stop offset=".5" stop-color="#9aa0ac" stop-opacity=".35"/><stop offset="1" stop-color="#9aa0ac" stop-opacity="0"/></linearGradient>`

  const title = C.cta.title
    .map((line, i) =>
      T(56, 100 + i * 52, line.map((p) => ({ text: p.text, fill: p.accent ? t.ink : t.soft })), { fam: 'display', w: 700, size: 44, ls: -1.3, max: 700 }),
    )
    .join('')

  const body = `${bg.body}
<g clip-path="url(#clip)">
<ellipse cx="120" cy="320" rx="420" ry="200" fill="url(#tint)"/>
${gridLayer(W, H)}
<circle cx="${sx}" cy="${sy}" r="220" fill="url(#halo)" class="breathe"/>
<circle cx="${sx}" cy="${sy}" r="180" stroke="${t.line}" stroke-dasharray="2 9" class="spin"/>
${markDraw(sx, sy, 236, 0.2)}
</g>
<g class="rise" style="${delay(0.1)}">${title}</g>
<g class="rise" style="${delay(0.25)}">${T(56, 186, C.cta.text, { size: 15, fill: t.muted })}</g>
<g class="rise" style="${delay(0.4)}">
<rect x="56" y="${by}" width="${r1(bw)}" height="48" rx="24" fill="#fff"/>
<g clip-path="url(#btn)"><rect x="56" y="${by}" width="70" height="48" fill="url(#sh)" class="sheen" style="${delay(1.6)}"/></g>
${T(82, by + 29.5, C.cta.button, { ...bO, fill: '#000' })}
${SI('arrowUpRight', 82 + measure(C.cta.button, bO) + 12, by + 16, 16, '#000', 2)}
</g>`
  return finalize('cta', { w: W, h: H, defs, body, title: `${C.cta.title.flat().map((p) => p.text).join('')} ${C.cta.text}` })
}

/* ========================================================================== */
/*  FONTES — recorte por arquivo                                              */
/* ========================================================================== */
const FONT_CACHE = path.join(tmpdir(), 'lzdev-readme-fonts')
mkdirSync(FONT_CACHE, { recursive: true })
let PYTHON
function findPython() {
  if (PYTHON !== undefined) return PYTHON
  for (const cmd of ['python', 'python3', 'py']) {
    try {
      execFileSync(cmd, ['-c', 'import fontTools.subset, brotli'], { stdio: 'pipe' })
      return (PYTHON = cmd)
    } catch {}
  }
  warnings.push('Python com fontTools+brotli não encontrado: fontes embutidas inteiras (SVGs maiores). `pip install fonttools brotli`')
  return (PYTHON = null)
}

function fontData(fam, chars) {
  const src = path.join(HERE, 'fonts', FONT_FILE[fam])
  const py = findPython()
  if (!py) return readFileSync(src)
  const text = [...chars].sort().join('')
  const key = createHash('sha1').update(fam + '\0' + text + '\0' + readFileSync(src).length).digest('hex').slice(0, 20)
  const out = path.join(FONT_CACHE, `${key}.woff2`)
  if (!existsSync(out)) {
    const tf = path.join(FONT_CACHE, `${key}.txt`)
    writeFileSync(tf, text, 'utf8')
    execFileSync(
      py,
      ['-m', 'fontTools.subset', src, `--text-file=${tf}`, '--flavor=woff2', `--output-file=${out}`, '--layout-features=kern,liga,calt,tnum', '--no-hinting', '--desubroutinize', '--name-IDs=', '--notdef-outline'],
      { stdio: 'pipe' },
    )
  }
  return readFileSync(out)
}

/* ========================================================================== */
/*  MONTAGEM                                                                  */
/* ========================================================================== */
const written = []
/**
 * Versão de cada SVG (hash do conteúdo), posta no endereço da imagem no
 * README: `…/hero.svg?v=1a2b3c4d5e`. O GitHub passa as imagens do README pelo
 * proxy dele (camo), que guarda em cache pelo ENDEREÇO — sem a versão, um
 * cartão refeito continuava aparecendo antigo na página da organização. Mudou
 * o conteúdo, muda o endereço, e o GitHub e o navegador buscam de novo.
 */
const VERSION = {}

function finalize(name, { w, h, defs = '', body, title }) {
  const fonts = ['display', 'sans']
    .filter((f) => doc.chars[f].size)
    .map((f) => `@font-face{font-family:'LZ ${f === 'display' ? 'Display' : 'Sans'}';src:url(data:font/woff2;base64,${fontData(f, doc.chars[f]).toString('base64')}) format('woff2');font-weight:100 900}`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fonts}${BASE_CSS}</style>
<defs>${defs}</defs>
${body}
</svg>
`.replace(/\n\s*\n/g, '\n')
  writeFileSync(path.join(ASSETS, `${name}.svg`), svg)
  written.push({ name, bytes: Buffer.byteLength(svg) })
  VERSION[name] = createHash('sha1').update(svg).digest('hex').slice(0, 10)
  return { name, w, h }
}

/** Gera um cartão chamando `fn` com um documento novo. */
function make(name, fn) {
  doc = { name, chars: { display: new Set(), sans: new Set() } }
  return fn()
}

rmSync(ASSETS, { recursive: true, force: true })
mkdirSync(ASSETS, { recursive: true })

make('hero', hero)
make('cta', ctaCard)
PROJECTS.forEach((p, i) => make(`project-${p.id}`, () => projectCard(p, i, i % 2 === 1)))

for (const t of Object.values(THEMES)) {
  for (const l of C.links) make(`link-${l.id}-${t.name}`, () => linkPill(l, t))
  make(`head-projects-${t.name}`, () => headSvg('projects', C.projects, t))
  make(`head-team-${t.name}`, () => headSvg('team', C.team, t))
  make(`stack-${t.name}`, () => stackCard(t))
  make(`process-${t.name}`, () => processCard(t))
  C.team.members.forEach((m, i) => make(`member-${m.id}-${t.name}`, () => memberCard(m, t, i)))
}

/* ========================================================================== */
/*  README                                                                    */
/* ========================================================================== */

/**
 * <picture> com uma fonte por tema. O GitHub escolhe pela preferência de
 * cor do visitante; o <img> é a reserva (escuro, o tema da marca).
 */
function pic(base, name, alt, width, { themed = true } = {}) {
  const src = (th) => {
    const file = `${name}${themed ? `-${th}` : ''}`
    return `${base}/${file}.svg?v=${VERSION[file]}`
  }
  const img = `<img alt="${esc(alt)}" src="${src('dark')}"${width ? ` width="${width}"` : ''}>`
  if (!themed) return img
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${src('dark')}"><source media="(prefers-color-scheme: light)" srcset="${src('light')}">${img}</picture>`
}
const md = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
const flat = (line) => line.map((p) => p.text).join('')

/**
 * Cada bloco é HTML contínuo, sem linha em branco dentro: assim o GitHub o
 * trata como HTML puro e não injeta <p> com margem entre as imagens — o
 * espaçamento é só o dos <br>, igual no GitHub e no preview.
 */
function readme(base) {
  const block = (...lines) => lines.flat().join('\n')
  const space = (n = 1) => '<br>'.repeat(n)
  const projects = PROJECTS.map((p) =>
    `<a href="${p.link}">${pic(base, `project-${p.id}`, `${p.nome} — ${p.descricao}`, '100%', { themed: false })}</a>`,
  )
  const principles = []
  for (let i = 0; i < C.principles.length; i += 3) {
    principles.push('<tr>')
    for (const [h, txt] of C.principles.slice(i, i + 3)) principles.push(`<td width="33%" valign="top"><b>${h}</b><br><sub>${txt}</sub></td>`)
    principles.push('</tr>')
  }

  return [
    `<!--
  README da organização LZdev — gerado por scripts/build.mjs.
  Não edite à mão: os projetos ficam em projetos.json (o workflow
  "Atualizar projetos" gera tudo de novo); o resto, em scripts/content.mjs.
-->`,
    block(
      '<div align="center">',
      `<a href="${C.org.site}">${pic(base, 'hero', `${C.org.name} — ${C.hero.title.map(flat).join(' ')}`, '100%', { themed: false })}</a>`,
      `<p><br>${md(C.intro)}</p>`,
      C.links.map((l) => `<a href="${l.href}">${pic(base, `link-${l.id}`, l.label)}</a>`).join('&nbsp;\n'),
      space(3),
      pic(base, 'head-projects', C.projects.title, '100%'),
      space(),
      projects.join(`\n${space(2)}\n`),
      space(3),
      pic(base, 'stack', C.stack.title, '100%'),
      space(3),
      pic(base, 'process', C.process.title, '100%'),
      '</div>',
    ),
    block(
      '<details>',
      '<summary><b>Por que a LZdev</b> — os princípios por trás de cada entrega</summary>',
      '<br>',
      '<table>',
      principles,
      '</table>',
      '</details>',
    ),
    block(
      '<div align="center">',
      space(2),
      pic(base, 'head-team', C.team.title, '100%'),
      space(),
      C.team.members.map((m) => `<a href="https://github.com/${m.github}">${pic(base, `member-${m.id}`, `${m.name} — ${m.role}`, '49%')}</a>`).join('\n'),
      space(3),
      `<a href="${C.cta.href}">${pic(base, 'cta', `${C.cta.title.map(flat).join('')} ${C.cta.button}`, '100%', { themed: false })}</a>`,
      space(),
      `<sub>${C.org.name} · ${C.org.tagline} · ${C.org.location} · <a href="${C.org.site}">${C.org.siteLabel}</a></sub>`,
      '</div>',
    ),
  ].join('\n\n') + '\n'
}

writeFileSync(path.join(ROOT, 'profile', 'README.md'), readme(C.assetsBase))

/* ========================================================================== */
/*  PREVIEW LOCAL                                                             */
/* ========================================================================== */
const previewBody = readme('profile/assets').replace(/^<!--[\s\S]*?-->\n/, '')
const preview = readFileSync(path.join(HERE, 'preview.template.html'), 'utf8').replace('<!--README-->', previewBody)
writeFileSync(path.join(ROOT, 'preview.html'), preview)

/* ========================================================================== */
const total = written.reduce((a, f) => a + f.bytes, 0)
const big = [...written].sort((a, b) => b.bytes - a.bytes)[0]
console.log(`✓ ${written.length} SVGs em profile/assets (${(total / 1024).toFixed(0)} kB no total, maior: ${big.name} ${(big.bytes / 1024).toFixed(0)} kB)`)
console.log('✓ profile/README.md')
console.log('✓ preview.html')
if (warnings.length) {
  console.log('\n⚠ avisos:')
  for (const w of [...new Set(warnings)]) console.log('  · ' + w)
}
