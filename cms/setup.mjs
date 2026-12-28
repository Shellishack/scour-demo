import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync(new URL('public/uploads', import.meta.url), { recursive: true })
const secret = () => randomBytes(32).toString('hex')
const keys = [
  'ADMIN_JWT_SECRET',
  'API_TOKEN_SALT',
  'TRANSFER_TOKEN_SALT',
  'JWT_SECRET',
  'ENCRYPTION_KEY',
]
const data = [
  'APP_KEYS=' + secret() + ',' + secret(),
  ...keys.map((k) => k + '=' + secret()),
]
writeFileSync(new URL('.env', import.meta.url), data.join('\n') + '\n', {
  flag: 'wx',
  mode: 0o600,
})
