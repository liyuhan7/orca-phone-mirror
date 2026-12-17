import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { createService } from './index.js'
import { json, isLocalSameOrigin } from './core/http.js'

const token = () => randomBytes(32).toString('hex')
const assets = new Map([['/', 'index.html'], ['/app.js', 'app.js'], ['/style.css', 'style.css']]
  .map(([path, file], i) => [path, {
    type: ['text/html', 'text/javascript', 'text/css'][i],
    body: readFileSync(new URL('../web/' + file, import.meta.url))
  }]))

export async function listen(settings = {}) {
  const pages = new Map()
  let active = null, lastSeen = Date.now(), revision = 0
  let service, origin, closing
  const server = createServer((req, res) => {
    handle(req, res).catch(error => {
      if (res.headersSent) return res.destroy()
      json(res, 500, { error: error.message })
    })
  })
  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' http://127.0.0.1:*; media-src 'self' blob:; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    if (!origin || !isLocalSameOrigin(req) || 'http://' + req.headers.host !== origin ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && !['none','same-origin'].includes(req.headers['sec-fetch-site']))) {
      return json(res, 403, { error: '请求来源无效' })
    }
    const path = new URL(req.url, origin).pathname
    const asset = assets.get(path)
    if (asset && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8' })
      return res.end(asset.body)
    }
    const route = service.routes.get(path)
    if (route && path.endsWith('.js')) return route(req, res)
    const auth = req.headers.authorization
    const page = auth?.startsWith('Bearer ') && pages.get(auth.slice(7))
    if (!page) return json(res, 401, { error: '请从 Orca 状态栏重新打开投屏' })
    page.seen = Date.now()
    if (path === '/claim' && req.method === 'POST') active = page
    if (active === page) lastSeen = Date.now()
    if (path === '/lease' || path === '/claim') {
      return json(res, 200, { active: active === page, revision, theme: settings.theme || 'system' })
    }
    if (active !== page) return json(res, 409, { error: '投屏已由其他页面接管' })
    if (!route) return json(res, 404, { error: '找不到接口' })
    await route(req, res)
  }
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  origin = 'http://127.0.0.1:' + server.address().port
  process.env.ORCA_MIRROR_ORIGIN = origin
  const dir = join(process.env.ORCA_MIRROR_HOME || join(process.env.LOCALAPPDATA || homedir(), 'OrcaPhoneMirror'), 'state')
  const file = join(dir, 'last-device.json')
  const preferences = {
    allowAuto: settings.autoConnect === true,
    save(value) {
      this.current = value
      this.allowAuto = false
      try {
        mkdirSync(dir, { recursive: true })
        writeFileSync(file, JSON.stringify(value), { mode: 0o600 })
      } catch (error) { console.warn('无法记住设备', error.message) }
    }
  }
  try { preferences.current = JSON.parse(readFileSync(file, 'utf8')) } catch {}
  service = createService(settings, console, preferences)
  const timer = setInterval(() => {
    const now = Date.now()
    for (const [key, page] of pages) if (now - page.seen > 3600000) pages.delete(key)
    if (active && now - lastSeen > 60000) {
      active = null
      service.disconnect().catch(console.warn)
    }
  }, 5000)
  return {
    origin,
    grant(id) {
      for (const page of pages.values()) {
        if (page.id === id) {
          active = page
          lastSeen = Date.now()
          return true
        }
      }
      return false
    },
    open() {
      const key = token()
      const page = { id: token().slice(0, 24), seen: Date.now() }
      pages.set(key, page)
      active = page
      lastSeen = page.seen
      return origin + '/?page=' + page.id + '#' + key
    },
    status() {
      const { state, deviceName, platform } = service.current()
      return { state, deviceName, platform, pages: pages.size }
    },
    async command(action) {
      if (action === 'disconnect') await service.disconnect()
      else if (action === 'reconnect') await service.reconnect()
      else throw Error('未知服务操作')
      revision++
    },
    close() {
      if (!closing) {
        clearInterval(timer)
        server.close()
        server.closeAllConnections()
        closing = service.close()
      }
      return closing
    }
  }
}

if (process.send) {
  let app, stopping = false
  async function stop() {
    if (stopping) return
    stopping = true
    setTimeout(() => process.exit(1), 8000).unref()
    try { await app?.close() } finally { process.exit(0) }
  }
  process.on('disconnect', stop)
  process.on('SIGTERM', stop)
  process.on('message', async ({ id, action, value }) => {
    try {
      let result
      if (action === 'start') {
        app = await listen(value)
        result = app.origin
      } else if (action === 'stop') return stop()
      else if (action === 'open') result = app.open()
      else if (action === 'grant') result = app.grant(value)
      else if (action === 'status') result = app.status()
      else await app.command(action)
      if (process.connected) process.send({ id, result })
    } catch (error) {
      if (process.connected) process.send({ id, error: error.message })
    }
  })
}
