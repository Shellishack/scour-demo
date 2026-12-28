import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { referenceImage, validateModel } from '../lib/design.mjs'

test('the CLI receives a single cropped reference or an uploaded image', async () => {
  const image = await referenceImage(4)
  const { width, height } = await sharp(image).metadata()
  assert.deepEqual([width, height], [384, 341])
  const jpeg = await sharp(image).jpeg().toBuffer()
  const upload = await referenceImage(
    'data:image/jpeg;base64,' + jpeg.toString('base64'),
  )
  assert.equal((await sharp(upload).metadata()).format, 'png')
  assert.equal(await referenceImage(null), null)
  await assert.rejects(referenceImage('../private.png'))
})

test('model parts accept texture crops but reject invalid geometry and out-of-image samples', () => {
  const part = {
    kind: 'lathe',
    name: 'Tabletop',
    center: [0, 30, 0],
    size: [100, 8, 100],
    rotation: [0, 0, 0],
    roundness: 0,
    roughness: 0.7,
    metalness: 0,
    color: 'caa776',
    crop: [0.22, 0.4, 0.5, 0.08],
    path: [
      [0, -0.5, 0],
      [0.5, -0.5, 0],
      [0.5, 0.5, 0],
      [0, 0.5, 0],
    ],
  }
  assert.deepEqual(validateModel({ parts: [part] }), [part])
  assert.throws(() =>
    validateModel({ parts: [{ ...part, crop: [0.8, 0.2, 0.3, 0.4] }] }),
  )
  assert.throws(() =>
    validateModel({ parts: [{ ...part, path: [[0, 0, 0]] }] }),
  )
  assert.throws(() => validateModel({ parts: [{ ...part, kind: 'script' }] }))
})
