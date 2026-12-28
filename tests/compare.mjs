import { catalog, visual, recommend } from '../public/taste.mjs'
import sharp from 'sharp'
const { data, info } = await sharp('public/studies.png')
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const pieces = await Promise.all(
  catalog.map(async (item, id) => {
    if (item.photo) {
      const pixels = await sharp('public' + item.photo)
        .resize(32, 32, { fit: 'fill' })
        .ensureAlpha()
        .raw()
        .toBuffer()
      return { ...item, vector: visual(pixels) }
    }
    const sample = new Uint8Array(32 * 32 * 4)
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const px = Math.floor((((id % 4) + (x + 0.5) / 32) * info.width) / 4)
        const py = Math.floor(
          ((Math.floor(id / 4) + (y + 0.5) / 32) * info.height) / 3,
        )
        const index = (py * info.width + px) * 4
        sample.set(data.subarray(index, index + 4), (y * 32 + x) * 4)
      }
    return { ...item, vector: visual(sample) }
  }),
)
const profiles = [
  [0, 3, 7, 11],
  [1, 5, 9],
  [2, 4, 8, 10],
  [0, 2, 5, 9],
]
for (const mode of ['mean', 'hybrid']) {
  let hits = 0,
    total = 0
  const start = performance.now()
  for (const profile of profiles) {
    for (const target of profile) {
      const history = profile
        .filter((id) => id !== target)
        .map((id) => ({ id, weight: 1 }))
      const predicted = recommend(pieces, history, [], -1, mode)
        .scores.filter((s) => !s.seen)
        .slice(0, 3)
      if (predicted.some((s) => s.id === target)) hits++
      total++
    }
  }
  console.log(
    mode,
    'held-out top-three hits',
    hits + '/' + total,
    'time',
    Math.round((performance.now() - start) * 100) / 100,
    'ms',
  )
}
