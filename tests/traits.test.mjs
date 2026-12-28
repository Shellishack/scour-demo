import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../public/taste.mjs'
import { recipeSources, combineItems, surfaceFor } from '../public/preview.mjs'

test('a saved combination keeps independent shape, surface and tint', () => {
  const items = [
    { id: 13, traits: ['Texture'] },
    { id: 15, traits: ['Color'] },
    { id: 2, traits: ['Shape'] },
  ]
  const recipe = recipeSources(items)
  assert.deepEqual(recipe, { Shape: 2, Texture: 13, Color: 15 })
  const remix = combineItems(catalog[2], catalog[13], catalog[15])
  assert.equal(remix.shape, 'cloud')
  assert.equal(remix.textureId, 13)
  assert.equal(remix.color, catalog[15].color)
  assert.deepEqual(remix.sources, recipe)
  assert.equal(recipeSources(items.slice(0, 2), [], recipe).Shape, 13)
})
test('every reference has a valid texture patch', () => {
  for (const item of catalog) {
    const {
      src,
      crop: [x, y, w, h],
    } = surfaceFor(item)
    assert.ok(src.startsWith('/'))
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1)
  }
})
test('one item can supply multiple traits, including item zero', () => {
  assert.deepEqual(recipeSources([{ id: 0 }]), {
    Shape: 0,
    Texture: 0,
    Color: 0,
  })
})
