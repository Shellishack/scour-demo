import { products, catalogURL, sample } from '../../../lib/scour.mjs'
export async function GET(request) {
  const search = new URL(request.url).searchParams
  const section = search.get('section') || 'tables',
    page = Number(search.get('page') || 1)
  let url
  try {
    url = catalogURL(section, page)
  } catch {
    return new Response(null, { status: 400 })
  }
  let results
  try {
    const response = await fetch(url, {
      headers: { Accept: 'text/html', 'Turbo-Frame': 'products-frame' },
      redirect: 'error',
      signal: AbortSignal.timeout(6500),
      next: { revalidate: 900 },
    })
    if (response.ok) results = products(await response.text(), url)
  } catch {}
  const live = !!results?.items.length
  return Response.json(
    {
      url: url.href,
      live,
      ...(live
        ? results
        : {
            items: section === 'tables' && page === 1 ? sample : [],
            more: false,
          }),
    },
    { headers: { 'Cache-Control': 'private, max-age=' + (live ? 900 : 60) } },
  )
}
