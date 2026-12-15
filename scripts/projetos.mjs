/**
 * Lê e valida o projetos.json (raiz do repositório): a lista de projetos do
 * README. É o único arquivo que se edita para mexer neles — pelo próprio
 * GitHub, sem abrir o projeto. Formato e passo a passo: docs/PROJETOS.md.
 *
 * Usado por:
 *   · portfolio.mjs   tira os prints e baixa os logos
 *   · images.py       (lê o JSON direto) prepara prints e logos
 *   · build.mjs       monta os cartões e o README
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DATA_FILE = 'projetos.json'

/** "LZdev Website" → "lzdev-website": nome dos arquivos de print e logo. */
export const slug = (nome) =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** "https://lzdev.com.br/" → "lzdev.com.br": o texto da barra e do botão. */
export const urlLabel = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

const FIELDS = ['nome', 'descricao', 'tags', 'site', 'repositorio', 'logo', 'logoBranca', 'print']
const isUrl = (v) => typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v)
const isText = (v) => typeof v === 'string' && v.trim() !== ''

/** Lista de problemas do arquivo, em português, um por item. Vazia = tudo certo. */
export function validate(projects) {
  if (!Array.isArray(projects)) return ['o arquivo precisa ser uma lista: [ { ... }, { ... } ]']
  if (!projects.length) return ['a lista está vazia: o README precisa de pelo menos um projeto']
  const problems = []
  const seen = new Set()
  projects.forEach((p, i) => {
    const who = isText(p?.nome) ? `"${p.nome}"` : `projeto ${i + 1}`
    if (!p || typeof p !== 'object' || Array.isArray(p)) return problems.push(`${who}: cada projeto é um bloco { ... }`)
    for (const key of Object.keys(p)) {
      if (!FIELDS.includes(key)) problems.push(`${who}: campo desconhecido "${key}" (os campos são: ${FIELDS.join(', ')})`)
    }
    if (!isText(p.nome)) problems.push(`${who}: falta o "nome"`)
    else if (seen.has(slug(p.nome))) problems.push(`${who}: nome repetido`)
    else seen.add(slug(p.nome))
    if (!isText(p.descricao)) problems.push(`${who}: falta a "descricao"`)
    if (!Array.isArray(p.tags) || !p.tags.length || !p.tags.every(isText)) {
      problems.push(`${who}: "tags" é uma lista de textos, ex.: ["React", "Vite"]`)
    }
    if (!isUrl(p.site)) problems.push(`${who}: "site" precisa ser um endereço começando com https://`)
    if (p.repositorio !== undefined && !/^https:\/\/github\.com\/[^\s/]+\/[^\s/]+\/?$/.test(p.repositorio)) {
      problems.push(`${who}: "repositorio" precisa ser um link https://github.com/dono/repositorio`)
    }
    if (!isUrl(p.logo)) problems.push(`${who}: "logo" precisa ser o endereço (https://) de uma imagem PNG, SVG, WebP ou JPG`)
    if (p.logoBranca !== undefined && typeof p.logoBranca !== 'boolean') {
      problems.push(`${who}: "logoBranca" é true ou false, sem aspas`)
    }
    if (p.print !== undefined && !isUrl(p.print)) problems.push(`${who}: "print" precisa ser o endereço (https://) de uma imagem`)
  })
  return problems
}

/** Projetos do projetos.json, já validados. Lança um erro legível se houver problema. */
export function loadProjects() {
  let projects
  try {
    projects = JSON.parse(readFileSync(path.join(ROOT, DATA_FILE), 'utf8').replace(/^﻿/, ''))
  } catch (error) {
    throw new Error(
      `${DATA_FILE} não é um JSON válido: ${error.message}\n` +
        'Dica: confira as vírgulas entre os campos e entre os projetos, e as aspas duplas em volta dos textos.',
    )
  }
  const problems = validate(projects)
  if (problems.length) {
    throw new Error(`${DATA_FILE} tem problemas:\n${problems.map((p) => `  · ${p}`).join('\n')}`)
  }
  return projects.map((p) => ({
    ...p,
    id: slug(p.nome),
    logoBranca: p.logoBranca ?? false,
    urlLabel: urlLabel(p.site),
    link: p.repositorio ?? p.site,
  }))
}
