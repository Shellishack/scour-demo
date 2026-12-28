import { Parser } from 'htmlparser2'

export const sections = [
  'tables',
  'seating',
  'storage',
  'lighting',
  'decor',
  'outdoor',
]
export function catalogURL(section, page) {
  if (
    !sections.includes(section) ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000
  )
    throw Error('Invalid category or page')
  const url = new URL('/' + section, 'https://scour.design')
  if (section === 'tables')
    url.search =
      'dimensions_unit=in&open%5B%5D=origins&origin_iso_codes%5B%5D=ASI&price_preset=any'
  url.searchParams.set('page', page)
  return url
}

export function products(html, url) {
  const entries = new Map()
  let source = null,
    more = false
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'a') {
        source = null
        if (!attrs.href) return
        let link
        try {
          link = new URL(attrs.href, url)
        } catch {
          return
        }
        if (link.origin !== url.origin || link.username || link.password) return
        if (
          link.pathname === url.pathname &&
          Number(link.searchParams.get('page')) ===
            Number(url.searchParams.get('page')) + 1
        )
          more = true
        if (/^\/products\/[\w%-]+$/.test(link.pathname)) source = link.href
      }
      if (
        tag !== 'img' ||
        !source ||
        entries.has(source) ||
        !attrs.alt?.trim() ||
        !/^https:\/\/files\.scour\.design\/variants\/[\w-]+\/[\w-]+$/.test(
          attrs.src,
        )
      )
        return
      const name = attrs.alt
        .replace(/[<>"&]/g, '')
        .trim()
        .slice(0, 140)
      if (name)
        entries.set(source, { name, image: attrs.src, marketUrl: source })
    },
    onclosetag(tag) {
      if (tag === 'a') source = null
    },
  })
  parser.end(html)
  return { items: [...entries.values()], more }
}

export const sample = [
  [
    'Staffa Console Table',
    'khewvrbkvmgs03gyd7xfak7lo9fm',
    'staffa-console-table-8816d3bd-d002-4e34-8a52-1c09eca49ea2',
  ],
  [
    'Takumi Coffee Table Long',
    'pzt4fbdp551uf91wfds7yule3g9b',
    'takumi-coffee-table-long-studio-osklo-annex-studio-osklo',
  ],
  [
    'Tropique Dining Table',
    'jk29ywf5arzdlc7n4hr3o1wbyr4z',
    'tropique-dining-table-2b6bfb88-af1c-4d6d-8418-a261993ef3c8',
  ],
  [
    'Staffa Coffee Table',
    'sdkaai9g9sblpjf8xxepowqsqt2n',
    'staffa-coffee-table',
  ],
  ['Fragile Side Table', 'hva3by66sprrrejzn5zy9wqspbjf', 'fragile-side-table'],
  [
    'Pylo Console Table',
    'fluw03punmn6qaun7fnjb0gkwa6e',
    'pylo-console-table-a27cd6a5-632e-4ed1-8261-26de00aa64b6',
  ],
  [
    'Rare Ahmedabad Console Desk',
    'pcbomspugpy047q0sbb0q8aa4pjp',
    'rare-ahmedabad-console-desk-by-balkrishna-doshi-le-corbusier',
  ],
  [
    'Fold Side Table III',
    '8zs0do0t96byvkk1f1nt0s8s24bi',
    'fold-side-table-iii',
  ],
].map(([name, key, slug]) => ({
  name,
  image:
    'https://files.scour.design/variants/' +
    key +
    '/f9da0c1690992eb8b87ab0c3d1e34d5d8855c28b3b35e55584cfe47c3a8018a6',
  marketUrl: 'https://scour.design/products/' + slug,
}))
