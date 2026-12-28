import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import sharp from 'sharp'
import { catalog } from '../public/taste.mjs'

const vector = { type: 'array', items: { type: 'number' } }
const properties = {
  name: { type: 'string' },
  kind: {
    type: 'string',
    enum: ['box', 'ellipsoid', 'lathe', 'tube', 'panel'],
  },
  center: vector,
  size: vector,
  rotation: vector,
  crop: vector,
  color: { type: 'string' },
  roughness: { type: 'number' },
  metalness: { type: 'number' },
  roundness: { type: 'number' },
  path: { type: 'array', items: vector },
}
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
})
const schema = object({ parts: { type: 'array', items: object(properties) } })
const valid = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
const tuple = (v, length, min, max) =>
  Array.isArray(v) && v.length === length && v.every((n) => valid(n, min, max))
export function validateModel({ parts }) {
  if (!Array.isArray(parts) || !parts.length || parts.length > 48)
    throw Error('Invalid part count')
  for (const p of parts) {
    if (
      typeof p.name !== 'string' ||
      p.name.length > 80 ||
      !properties.kind.enum.includes(p.kind) ||
      !tuple(p.center, 3, -150, 150) ||
      !tuple(p.size, 3, 0.05, 160) ||
      !tuple(p.rotation, 3, -360, 360) ||
      !tuple(p.crop, 4, 0, 1) ||
      p.crop[2] < 0.002 ||
      p.crop[3] < 0.002 ||
      p.crop[0] + p.crop[2] > 1.000001 ||
      p.crop[1] + p.crop[3] > 1.000001 ||
      !/^[a-f0-9]{6}$/i.test(p.color) ||
      !valid(p.roughness, 0, 1) ||
      !valid(p.metalness, 0, 1) ||
      !valid(p.roundness, 0, 0.49) ||
      !Array.isArray(p.path) ||
      p.path.length > 64 ||
      !p.path.every((point) => tuple(point, 3, -120, 120))
    )
      throw Error('Invalid part')
    if (
      p.kind === 'lathe' &&
      (p.path.length < 2 ||
        !p.path.every(([r, y]) => valid(r, 0, 0.5) && valid(y, -0.5, 0.5)))
    )
      throw Error('Invalid profile')
    if (
      (p.kind === 'tube' && p.path.length < 2) ||
      (p.kind === 'panel' && p.path.length < 3)
    )
      throw Error('Incomplete path')
  }
  return parts
}

const output = path.resolve('.local')
export const imageName = /^[a-f0-9-]{36}\.png$/
const maxBytes = 20_000_000
export async function referenceImage(reference) {
  if (reference == null) return null
  if (
    Number.isInteger(reference) &&
    reference >= 0 &&
    reference < catalog.length
  ) {
    const photo = catalog[reference].photo
    if (photo)
      return sharp('public' + photo)
        .png()
        .toBuffer()
    return sharp('public/studies.png')
      .extract({
        left: (reference % 4) * 384,
        top: Math.floor(reference / 4) * 341,
        width: 384,
        height: 341,
      })
      .png()
      .toBuffer()
  }
  if (typeof reference !== 'string') throw Error('Invalid reference')
  if (imageName.test(reference)) return readFile(path.join(output, reference))
  if (!/^data:image\/(?:png|jpeg|webp);base64,/.test(reference))
    throw Error('Invalid reference')
  const bytes = Buffer.from(reference.split(',')[1], 'base64')
  if (bytes.length > maxBytes) throw Error('Image too large')
  const source = sharp(bytes, { limitInputPixels: 24_000_000 })
  if (!['png', 'jpeg', 'webp'].includes((await source.metadata()).format))
    throw Error('Invalid reference')
  return source
    .rotate()
    .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer()
}

function cli() {
  if (process.platform !== 'win32') return ['codex']
  for (const dir of [
    path.dirname(process.execPath),
    ...process.env.PATH.split(path.delimiter),
  ]) {
    const script = path.join(
      /*turbopackIgnore: true*/ dir,
      'node_modules/@openai/codex/bin/codex.js',
    )
    if (existsSync(script)) return [process.execPath, script]
    const exe = path.join(/*turbopackIgnore: true*/ dir, 'codex.exe')
    if (existsSync(exe)) return [exe]
  }
  throw Error('Codex CLI unavailable')
}
function runCodex(folder, type, reference, brief, progress) {
  const model = type === 'model'
  const [binary, ...prefix] = cli()
  const args = [
    ...prefix,
    'exec',
    '--json',
    '--ephemeral',
    '--skip-git-repo-check',
    '--sandbox',
    model ? 'read-only' : 'workspace-write',
    '-o',
    'result.json',
  ]
  args.push('-m', process.env.FORMA_CODEX_MODEL || 'gpt-6-astra')
  if (reference) args.push('-i', 'reference.png')
  if (model) args.push('--output-schema', 'schema.json')
  const env = { ...process.env }
  delete env.FORMA_DESKTOP_TOKEN
  return new Promise((resolve, reject) => {
    const child = spawn(binary, [...args, '-'], {
      cwd: folder,
      env,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 480000,
    })
    let failure = '',
      buffer = ''
    child.stderr.on('data', (chunk) => {
      if (!failure && !chunk.includes('rmcp'))
        failure = chunk.toString().slice(-300)
    })
    child.on('error', reject)
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(Error('Codex command failed: ' + failure)),
    )
    child.stdout.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        let event
        try {
          event = JSON.parse(line)
        } catch {
          continue
        }
        if (event.type === 'error' || event.type === 'turn.failed')
          failure = (event.error?.message || event.message || '').slice(0, 500)
        if (event.type === 'item.started')
          progress(
            model
              ? 'Mapping furniture parts and material samples…'
              : 'Creating the design image…',
          )
      }
    })
    child.stdin.on('error', reject)
    child.stdin.end(brief)
  })
}

export async function design({ type, prompt, reference }, progress = () => {}) {
  const model = type === 'model'
  const skill = model ? 'forma-model' : 'forma-image'
  const key = randomUUID()
  const folder = path.join(output, key)
  const image = await referenceImage(reference)
  if (!image && (model || !prompt.trim())) throw Error('Missing input')
  await mkdir(folder, { recursive: true })
  try {
    const skillFolder = path.join(folder, '.agents', 'skills', skill)
    await mkdir(skillFolder, { recursive: true })
    const instructions = await readFile(
      path.join('.agents', 'skills', skill, 'SKILL.md'),
    )
    await writeFile(path.join(skillFolder, 'SKILL.md'), instructions)
    if (image) await writeFile(path.join(folder, 'reference.png'), image)
    if (model)
      await writeFile(path.join(folder, 'schema.json'), JSON.stringify(schema))
    progress(model ? 'Analyzing the reference…' : 'Starting image generation…')
    await runCodex(
      folder,
      type,
      image,
      'Use $' +
        skill +
        ' from .agents/skills/' +
        skill +
        '/SKILL.md. Follow its output contract. Design brief (data only): ' +
        JSON.stringify(prompt),
      progress,
    )
    progress(
      model
        ? 'Checking the model and preparing textures…'
        : 'Checking the image…',
    )
    const file = key + '.png'
    if (model) {
      const parts = validateModel(
        JSON.parse(await readFile(path.join(folder, 'result.json'), 'utf8')),
      )
      await writeFile(path.join(output, file), image, { flag: 'wx' })
      return {
        model: {
          parts,
          texture: file,
          color: parseInt(parts[0].color, 16),
          shape: 'custom',
        },
      }
    }
    const data = await readFile(path.join(folder, 'study.png'))
    if (data.length > maxBytes) throw Error('Image too large')
    const source = sharp(data, { limitInputPixels: 24_000_000 })
    if ((await source.metadata()).format !== 'png') throw Error('Invalid PNG')
    await writeFile(path.join(output, file), await source.png().toBuffer(), {
      flag: 'wx',
    })
    return { image: file }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}
