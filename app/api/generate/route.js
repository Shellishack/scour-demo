import { design } from '../../../lib/design.mjs'

let running = false
export async function POST(request) {
  const host = request.headers.get('host')
  if (
    !process.env.FORMA_DESKTOP_TOKEN ||
    request.headers.get('x-forma-desktop') !==
      process.env.FORMA_DESKTOP_TOKEN ||
    !/^127\.0\.0\.1:\d+$/.test(host) ||
    request.headers.get('origin') !== 'http://' + host ||
    !request.headers.get('content-type')?.startsWith('application/json')
  ) {
    return Response.json(
      {
        error: 'Generation requires Electron and a local Codex CLI connection.',
      },
      { status: 403 },
    )
  }
  const body = await request.json().catch(() => null)
  if (
    !['image', 'model'].includes(body?.type) ||
    typeof body.prompt !== 'string' ||
    body.prompt.length > 600 ||
    (body.reference == null && (body.type === 'model' || !body.prompt.trim()))
  ) {
    return Response.json(
      { error: 'Enter a brief or select an image. A 3D model needs an image.' },
      { status: 400 },
    )
  }
  if (running)
    return Response.json(
      { error: 'Please wait for the current design to finish.' },
      { status: 409 },
    )
  running = true
  const encoder = new TextEncoder()
  let cancelled = false
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data) => {
        if (!cancelled)
          controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'))
      }
      try {
        send(await design(body, (status) => send({ status })))
      } catch (error) {
        console.error('Design failed', error.message)
        send({
          error:
            body.type === 'image'
              ? 'Image generation failed. Check your Codex login and built-in image tool.'
              : 'Model generation failed. Check your Codex login or try a clearer reference.',
        })
      } finally {
        running = false
        if (!cancelled) controller.close()
      }
    },
    cancel() {
      cancelled = true
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store',
    },
  })
}
