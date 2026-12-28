// Pixel rectangles on the 384 x 341 reference tiles, away from edges and shadows.
const samples = [
  [202, 185, 82, 41],
  [145, 91, 96, 43],
  [155, 195, 60, 49],
  [136, 155, 94, 21],
  [120, 122, 126, 36],
  [132, 105, 100, 22],
  [140, 129, 90, 100],
  [107, 111, 133, 40],
  [156, 100, 70, 116],
  [157, 182, 74, 80],
  [103, 171, 142, 44],
  [111, 169, 132, 24],
  [119, 33, 21, 256],
  [88, 113, 77, 34],
  [126, 100, 77, 38],
  [84, 143, 50, 80],
  [154, 110, 4, 166],
  [119, 105, 4, 34],
  [94, 146, 60, 11],
  [111, 110, 124, 25],
  [178, 90, 55, 109],
  [81, 76, 68, 136],
  [126, 32, 88, 15],
  [151, 103, 52, 6],
  [124, 203, 132, 42],
  [137, 73, 47, 153],
  [105, 122, 83, 11],
  [165, 208, 58, 54],
]
export function surfaceFor(item) {
  const [x, y, w, h] = samples[item.id] ?? [168, 155, 46, 28]
  const sheet = item.id < 12
  const metal = [1, 9, 16, 20].includes(item.id)
  const polished = [5, 6, 14, 15, 23].includes(item.id)
  return {
    src: sheet ? '/studies.png' : item.photo,
    crop: sheet
      ? [
          (x + (item.id % 4) * 384) / 1536,
          (y + Math.floor(item.id / 4) * 341) / 1024,
          w / 1536,
          h / 1024,
        ]
      : [x / 384, y / 341, w / 384, h / 341],
    roughness: metal ? 0.28 : polished ? 0.32 : 0.89,
    metalness: metal ? 0.52 : polished ? 0.12 : 0,
  }
}
export function combineItems(form, surface, tint) {
  return {
    shape: form.shape,
    photo: form.photo,
    scale: form.scale || 1,
    color: tint.color,
    textureId: surface.id,
    name: form.name + ' · Remix',
    material: surface.material,
    sources: { Shape: form.id, Texture: surface.id, Color: tint.id },
  }
}
export function recipeSources(items, ids = [], previous) {
  const selected = ids
    .map((id) => items.find((r) => r.id === id))
    .filter(Boolean)
  const list = selected.length > 1 ? selected : items
  const liked = (role) => list.findLast((r) => r.traits?.includes(role))?.id
  const saved = (role) => items.find((r) => r.id === previous?.[role])?.id
  const base = selected[0]
  const shape =
    saved('Shape') ??
    (base && !base.traits?.length ? base.id : liked('Shape')) ??
    base?.id ??
    items[0].id
  const texture =
    saved('Texture') ??
    liked('Texture') ??
    list.find((r) => r.id !== shape)?.id ??
    shape
  return {
    Shape: shape,
    Texture: texture,
    Color: saved('Color') ?? liked('Color') ?? texture,
  }
}
