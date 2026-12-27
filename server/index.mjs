import { createServer as httpServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { modelConfig, RequestError } from './model.mjs'
import { rewrite } from './rewrite.mjs'
import { localize } from './localize.mjs'
import { googleAuth } from './auth.mjs'
import { localAccounts } from './local-accounts.mjs'
import { conversation } from './conversation.mjs'
import { amazonListing } from './amazon.mjs'
import { toolService } from './tools.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
}

function send(res, code, value) {
  if (res.destroyed) return
  res.writeHead(code, { 'Content-Type': TYPES['.json'] })
  res.end(JSON.stringify(value))
}

function checkOrigin(req) {
  const port = req.socket.localPort
  const host = req.headers.host
  const allowed = ['127.0.0.1', 'localhost'].map((name) => (port === 80 ? name : name + ':' + port))
  const origin = req.headers.origin
  const site = req.headers['sec-fetch-site']
  if (
    !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
    !allowed.includes(host) ||
    (site && !['same-origin', 'none'].includes(site)) ||
    ((origin !== undefined || req.method === 'POST') && origin !== 'http://' + host)
  ) {
    throw new RequestError(403, 'Local requests only')
  }
}

async function jsonBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    throw new RequestError(415, 'Use application/json')
  }
  const limit = 64 * 1024
  const tooLarge = () => new RequestError(413, 'Request too large')
  if (Number(req.headers['content-length']) > limit) throw tooLarge()
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw tooLarge()
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError(400, 'Invalid JSON')
  }
}

async function serveFile(res, path, dist) {
  try {
    const name = decodeURIComponent(path === '/' ? '/index.html' : path)
    if (
      !name.startsWith('/') ||
      name.includes('\\') ||
      name.split('/').some((s) => s.startsWith('.'))
    )
      throw Error()
    const type = TYPES[extname(name)]
    if (!type) throw Error()
    const dir = await realpath(dist)
    const file = await realpath(resolve(dir, '.' + name))
    if (!file.startsWith(dir + sep)) throw Error()
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length })
    res.end(data)
  } catch {
    throw new RequestError(404, 'File not found')
  }
}

export function createServer({
  env = process.env,
  dist = resolve(ROOT, 'dist'),
  timeoutMs = 30000,
} = {}) {
  const config = modelConfig(env)
  const accountsFile =
    env.PITCHWICK_ACCOUNTS_DB ||
    (env.PITCHWICK_TOOLS_DB === ':memory:' ? ':memory:' : resolve(ROOT, '.pitchwick', 'accounts.sqlite'))
  const local = env.PITCHWICK_LOCAL_ACCOUNTS === '0' ? null : localAccounts(accountsFile)
  const auth = googleAuth(env, local)
  const tools = toolService(env.PITCHWICK_TOOLS_DB || resolve(ROOT, '.pitchwick', 'tools.sqlite'), auth)
  let busy = false
  let importing = false
  const server = httpServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader(
      'Referrer-Policy',
      auth.configured ? 'strict-origin-when-cross-origin' : 'no-referrer',
    )
    if (auth.configured) res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
    try {
      checkOrigin(req)
      const path = req.url.split('?')[0]
      const read = req.method === 'GET' || req.method === 'HEAD'
      if (read && path === '/api/status') return send(res, 200, { ai: Boolean(config) })
      if (read && path === '/api/models')
        return send(res, 200, { textModels: config?.textModels ?? [] })
      if (path.startsWith('/api/auth/')) {
        return send(res, 200, await auth.handle(path, req, res, jsonBody))
      }
      if (path === '/api/tools' || path.startsWith('/api/tools/')) {
        const body = req.method === 'POST' ? await jsonBody(req) : undefined
        return send(res, 200, tools.handle(path, req, res, body))
      }
      if (path === '/api/amazon') {
        if (req.method !== 'POST') throw new RequestError(405, 'Method not allowed')
        const body = await jsonBody(req)
        if (importing) throw new RequestError(429, 'Another import is in progress')
        const abort = new AbortController()
        res.on('close', () => abort.abort())
        importing = true
        try {
          const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(timeoutMs)])
          return send(res, 200, await amazonListing(body, signal))
        } finally {
          importing = false
        }
      }
      const handler =
        path === '/api/conversation'
          ? conversation
          : path === '/api/localize'
            ? localize
            : path === '/api/rewrite'
              ? rewrite
              : null
      if (handler && req.method === 'POST') {
        if (!config) throw new RequestError(503, 'AI is not configured')
        const body = await jsonBody(req)
        if (busy) throw new RequestError(429, 'A model request is in progress')
        const abort = new AbortController()
        res.on('close', () => abort.abort())
        busy = true
        try {
          const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(timeoutMs)])
          return send(res, 200, await handler(config, body, signal))
        } finally {
          busy = false
        }
      }
      if (!read || handler) throw new RequestError(405, 'Method not allowed')
      await serveFile(res, path, dist)
    } catch (error) {
      if (error instanceof RequestError) return send(res, error.status, { error: error.message })
      send(res, 500, { error: 'Request failed' })
    }
  })
  server.on('close', tools.close)
  if (local) server.on('close', local.close)
  return server
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    process.loadEnvFile(resolve(ROOT, '.env'))
  } catch (err) {
    if (err.code !== 'ENOENT') throw new Error('Unable to read .env')
  }
  const port = Number(process.env.PORT || 4173)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
  createServer().listen(port, '127.0.0.1', () => {
    console.log('Pitchwick http://127.0.0.1:' + port + '/')
  })
}
