import { createServer } from 'node:http'
import next from 'next'
const hostname = '127.0.0.1',
  port = Number(process.env.FORMA_PORT || 3037)
const app = next({
  dev: !process.argv.includes('--production'),
  hostname,
  port,
})
await app.prepare()
const handler = app.getRequestHandler()
createServer((req, res) => {
  if (req.headers.host !== hostname + ':' + port) {
    res.writeHead(403)
    res.end()
    return
  }
  handler(req, res)
}).listen(port, hostname, () =>
  console.log('Forma at http://' + hostname + ':' + port),
)
