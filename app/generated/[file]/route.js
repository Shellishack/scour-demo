import { readFile } from 'node:fs/promises'
export async function GET(_, { params }) {
  const { file } = await params
  if (/^[a-f0-9-]{36}\.png$/.test(file)) {
    const image = await readFile('.local/' + file).catch(() => null)
    if (image)
      return new Response(image, { headers: { 'Content-Type': 'image/png' } })
  }
  return new Response(null, { status: 404 })
}
