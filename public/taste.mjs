export const catalog = [
  ['Fold lounge', 'Cognac leather', 0x98471d, 'fold', 'Seating'],
  ['Arc chair', 'Steel & canvas', 0x262726, 'arc', 'Seating'],
  ['Cloud chair', 'Ivory bouclé', 0xede2cc, 'cloud', 'Seating'],
  ['Cove chair', 'Walnut', 0x754121, 'cove', 'Seating'],
  ['Mora table', 'Travertine', 0xd1af87, 'mora', 'Tables'],
  ['Frame table', 'Smoked glass', 0x585554, 'frame', 'Tables'],
  ['Petal table', 'Red lacquer', 0xaa2817, 'petal', 'Tables'],
  ['Block table', 'Dark oak', 0x684129, 'block', 'Tables'],
  ['Reed lamp', 'Pleated paper', 0xf5dfa9, 'reed', 'Lighting'],
  ['Dome lamp', 'Brushed steel', 0xbab5a9, 'dome', 'Lighting'],
  ['Moss sofa', 'Olive wool', 0x676734, 'moss', 'Seating'],
  ['Sienne daybed', 'Burgundy velvet', 0x682639, 'sienne', 'Beds'],
  ['Folio bookcase', 'Natural oak', 0xb37d48, 'folio', 'Storage'],
  ['Dusk bed', 'Rust velvet & linen', 0xb45633, 'dusk', 'Beds'],
  ['Lido chest', 'Cobalt steel & brass', 0x23478b, 'lido', 'Storage'],
  ['Reed sideboard', 'Fluted olive lacquer', 0x676a42, 'credenza', 'Storage'],
  ['Orbit floor lamp', 'Brass & opal glass', 0xc4944d, 'orbit', 'Lighting'],
  ['Ridge coat stand', 'Walnut', 0x73442a, 'ridge', 'Storage'],
  ['Cane bench', 'Walnut & woven cane', 0x75492d, 'cane', 'Seating'],
  ['Puff ottoman', 'Burnt orange velvet', 0xb94f23, 'puff', 'Seating'],
  ['Ova mirror', 'Black steel & glass', 0x353231, 'ova', 'Accents'],
  ['Woven screen', 'Rattan & dark wood', 0xb78c57, 'screen', 'Accents'],
  ['Loop dining chair', 'Ash & cane', 0xb78e5a, 'loop', 'Seating'],
  ['Riva trolley', 'Red enamel & chrome', 0xb82e21, 'riva', 'Storage'],
  ['Shore chaise', 'Ivory upholstery', 0xede1ce, 'shore', 'Seating'],
  ['Grove wardrobe', 'Sage lacquer & brass', 0x929b83, 'grove', 'Storage'],
  ['Draft desk', 'Walnut & black steel', 0x71442a, 'draft', 'Tables'],
  ['Amphora vase', 'Ivory ceramic', 0xe1d5be, 'amphora', 'Accents'],
  ['Alba lounge', 'Paprika velvet & walnut', 0xb64d25, 'alba', 'Seating'],
  ['Tambour cabinet', 'Smoked oak & brass', 0x804524, 'tambour', 'Storage'],
  ['Dune chaise', 'Oatmeal bouclé & oak', 0xeee0c6, 'dune', 'Seating'],
  ['Caldera table', 'Veined stone & bronze', 0xe0c9ab, 'caldera', 'Tables'],
  ['Nori armchair', 'Sage tweed & ash', 0x78805a, 'nori', 'Seating'],
  ['Atelier desk', 'Walnut & saddle leather', 0x804424, 'atelier', 'Tables'],
  ['Porto sofa', 'Marine blue linen', 0x365a64, 'porto', 'Seating'],
  ['Bento nightstand', 'Honey oak & cane', 0xba8249, 'bento', 'Storage'],
  ['Como daybed', 'Oxblood leather & brass', 0x782e22, 'como', 'Beds'],
  ['Sol dining table', 'White oak', 0xc49561, 'sol', 'Tables'],
].map(([name, material, color, shape, category], id) => ({
  id,
  name,
  material,
  color,
  shape,
  category,
  ...(id >= 12 ? { photo: '/furniture/' + shape + '.webp' } : {}),
}))

export const palettes = [
  ['Clay', '#deb393', '#b35f36', '#78442e', '#483021', '#ede1cb'],
  ['Coast', '#e3e3df', '#b7c6cb', '#657981', '#393f48', '#22262d'],
  ['Garden', '#e5ded1', '#b6af8d', '#808455', '#494c2c', '#825445'],
  ['Wine', '#f2d9c6', '#e6936e', '#af3120', '#681f2a', '#422a26'],
]
export const words = [
  'Warm',
  'Sculptural',
  'Quiet',
  'Graphic',
  'Soft',
  'Natural',
]
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0)
export const unit = (a) => {
  const norm = Math.sqrt(dot(a, a)) || 1
  return a.map((x) => x / norm)
}
export const color = (n) =>
  [n >> 16, (n >> 8) & 255, n & 255].map((x) => x / 255)
export function visual(data) {
  const cells = Array(48).fill(0)
  let edges = 0
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const offset = (y * 32 + x) * 4,
        cell = (Math.floor(y / 8) * 4 + Math.floor(x / 8)) * 3
      for (let c = 0; c < 3; c++)
        cells[cell + c] += data[offset + c] / (64 * 255)
      if (x) edges += Math.abs(data[offset + 1] - data[offset - 3]) / 255
    }
  // Retain the silhouette and texture while reducing the influence of the studio backdrop.
  const mean = cells.slice(0, 3)
  return unit([...cells.map((x, i) => x - mean[i % 3]), edges / 130])
}
export function recommend(
  items,
  history,
  selected = [],
  palette = -1,
  mode = 'hybrid',
) {
  const positives = history.filter((e) => e.weight > 0)
  const seen = new Set(history.map((e) => e.id))
  const features = items.map((item) => item.vector)
  const center = unit(
    features[0].map((_, i) =>
      history.reduce((n, e) => n + e.weight * features[e.id][i], 0),
    ),
  )
  const scores = items
    .map((item, i) => {
      const mean = dot(center, item.vector)
      const nearest = Math.max(
        0,
        ...positives.map(
          (e) => dot(features[e.id], item.vector) * Math.min(1, e.weight),
        ),
      )
      const rgb = color(item.color)
      const form = positives
        .filter((e) => e.model)
        .map((e) => {
          const difference = Math.hypot(
            ...color(e.model.color).map((n, c) => n - rgb[c]),
          )
          return (
            (e.model.shape === item.shape ? 0.6 : 0) + 0.4 * (1 - difference)
          )
        })
      const tone =
        palette < 0
          ? 0
          : Math.max(
              ...palettes[palette]
                .slice(1)
                .map(
                  (hex) =>
                    1 -
                    Math.hypot(
                      ...color(parseInt(hex.slice(1), 16)).map(
                        (n, c) => n - rgb[c],
                      ),
                    ),
                ),
            )
      const [r, g, b] = rgb
      const attributes = [
        r - b,
        item.vector[48],
        1 - item.vector[48],
        Math.max(...rgb) - Math.min(...rgb),
        1 - Math.abs(r - g),
        1 - Math.abs(r - b),
      ]
      const hint =
        selected.reduce((n, x) => n + attributes[x], 0) /
        Math.max(selected.length, 1)
      const fit = mode === 'mean' ? mean : 0.45 * mean + 0.55 * nearest
      const preference = Math.max(
        0,
        ...positives
          .filter((e) => e.traits)
          .map((e) => {
            const source = items[e.id]
            const values = e.traits.map((role) => {
              if (role === 'Shape')
                return source.category === item.category ? 1 : 0
              if (role === 'Color')
                return Math.max(
                  0,
                  1 -
                    Math.hypot(
                      ...color(source.color).map((v, j) => v - rgb[j]),
                    ),
                )
              return Math.max(
                0,
                1 - 4 * Math.abs(source.vector[48] - item.vector[48]),
              )
            })
            return (
              values.reduce((sum, v) => sum + v, 0) / Math.max(values.length, 1)
            )
          }),
      )
      return {
        id: i,
        score:
          fit +
          0.18 * preference +
          0.16 * tone +
          0.1 * hint +
          0.15 * Math.max(0, ...form),
        seen: seen.has(i),
      }
    })
    .sort((a, b) => b.score - a.score || a.id - b.id)
  const unseen = scores.filter((x) => !x.seen)
  const pool = unseen.length >= 2 ? unseen : scores
  const a = pool[0].id
  const explore = history.length % 3 === 0
  const b = pool.slice(1).sort((x, y) => {
    const utility = (v) =>
      explore
        ? -dot(features[a], features[v.id])
        : v.score - 0.45 * dot(features[a], features[v.id])
    return utility(y) - utility(x)
  })[0].id
  return {
    scores,
    pair: history.length || selected.length || palette >= 0 ? [a, b] : [0, 1],
  }
}
