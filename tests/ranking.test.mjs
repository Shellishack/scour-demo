import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, visual, recommend, unit } from '../public/taste.mjs'
const items = catalog.map((o, i) => ({
  ...o,
  vector: unit([Math.cos(i), Math.sin(i), ...Array(47).fill(0)]),
}))
test('Different choices change the next match and avoid the first pair', () => {
  const pick = (id) =>
    recommend(items, [
      { id, weight: 1 },
      { id: 1 - id, weight: -0.75 },
    ]).pair
  assert.notDeepEqual(pick(0), pick(1))
  assert.ok(pick(0).every((i) => i > 1))
})
test('Image features respond to contrast', () => {
  const pixels = new Uint8Array(4096)
  const blank = visual(pixels)
  pixels.fill(200, 512, 1024)
  assert.notDeepEqual(blank, visual(pixels))
})
test('Conflicting preferences retain both directions in the hybrid model', () => {
  const actions = [
    { id: 0, weight: 1 },
    { id: 3, weight: 1 },
  ]
  const hybrid = recommend(items, actions).scores
  const mean = recommend(items, actions, [], -1, 'mean').scores
  assert.ok(
    hybrid.find((x) => x.id === 0).score > mean.find((x) => x.id === 0).score,
  )
  assert.ok(
    hybrid.find((x) => x.id === 3).score > mean.find((x) => x.id === 3).score,
  )
})
test('A saved 3D finish influences the ranking', () => {
  const signal = { id: 1, weight: 1.4 }
  const base = recommend(items, [signal]).scores
  const custom = recommend(items, [{ ...signal, model: catalog[6] }]).scores
  assert.ok(
    custom.find((x) => x.id === 6).score > base.find((x) => x.id === 6).score,
  )
})
