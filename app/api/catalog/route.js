export async function GET() {
  try {
    const res = await fetch(
      'http://127.0.0.1:1337/api/pieces?sort=slot:asc&pagination[pageSize]=50',
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(1200),
      },
    )
    if (res.ok) return Response.json((await res.json()).data)
  } catch {}
  return Response.json([])
}
