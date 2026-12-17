import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { Service, worktreeSelector } from '../worker/main.mjs'
import { listen } from '../server/main.mjs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.ORCA_MIRROR_HOME = mkdtempSync(join(tmpdir(), 'mirror-test-'))
const testHome = process.env.ORCA_MIRROR_HOME
after(() => rmSync(testHome, { recursive: true, force: true }))
const settings = { adbPath: 'missing-test-adb', autoConnect: false }
function open(url) {
  const { origin, hash, searchParams } = new URL(url)
  const headers = { authorization: 'Bearer ' + hash.slice(1) }
  return {
    id: searchParams.get('page'),
    get: (path, init = {}) => fetch(origin + path, { headers, ...init }),
    claim: () => fetch(origin + '/claim', { method: 'POST', headers }).then(r => r.json())
  }
}
test('separate worker service starts, serves bundled resources and releases its port', async t => {
  const svc = new Service()
  t.after(() => svc.stop())
  const origin = await svc.start(settings)
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/)
  for (const path of ['/', '/app.js', '/style.css', '/orca-phone-mirror/audio-worklet.js', '/orca-phone-mirror/engine-worker.js']) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200)
    assert.ok((await response.text()).length > 70)
  }
  assert.equal((await svc.call('status')).state, 'idle')
  await svc.call('disconnect')
  await svc.stop()
  await assert.rejects(fetch(origin))
})
test('unauthorized and cross-origin requests cannot control the device', async t => {
  const app = await listen(settings)
  t.after(() => app.close())
  const path = '/orca-phone-mirror/api/disconnect'
  const page = open(app.open())
  assert.equal((await fetch(app.origin + path, {method:'POST'})).status, 401)
  assert.equal((await fetch(app.origin + path, {method:'POST', headers:{origin:'https://example.org'}})).status, 403)
  assert.equal((await page.get('/server/index.js')).status, 404)
  assert.equal((await page.get(path, {method:'POST', body:'{}'})).status, 200)
})
test('another page takes control, prior page can reclaim, session remains shared', async t => {
  const app = await listen(settings)
  t.after(() => app.close())
  const first = open(app.open()), second = open(app.open())
  const path = '/orca-phone-mirror/api/disconnect'
  assert.equal((await first.get(path, {method:'POST'})).status, 409)
  assert.equal((await first.claim()).active, true)
  assert.equal((await second.get('/lease').then(r => r.json())).active, false)
  assert.equal(app.grant(second.id), true)
  assert.equal(app.grant('unknown'), false)
  assert.equal((await second.get('/lease').then(r => r.json())).active, true)
})
test('open scopes tab lookup and creation to the active workspace', async t => {
  assert.equal(worktreeSelector('repo::D:/a'), 'id:repo::D:/a')
  assert.equal(worktreeSelector('folder:abc-123'), 'folder:abc-123')

  const calls = []
  let activeId = 'repoA::D:/ws-a'
  const tabsByWorkspace = new Map()
  const invoke = async (args) => {
    calls.push(args)
    if (args[0] === 'worktree' && args[1] === 'ps') {
      return {
        worktrees: [
          { worktreeId: 'repoA::D:/ws-a', isActive: activeId === 'repoA::D:/ws-a' },
          { worktreeId: 'folder:ws-b', isActive: activeId === 'folder:ws-b' }
        ]
      }
    }
    const wtIndex = args.indexOf('--worktree')
    const selector = wtIndex >= 0 ? args[wtIndex + 1] : null
    if (args[0] === 'tab' && args[1] === 'list') {
      return { tabs: tabsByWorkspace.get(selector) ?? [] }
    }
    if (args[0] === 'tab' && args[1] === 'create') {
      const url = args[args.indexOf('--url') + 1]
      const cleanUrl = url.split('#')[0]
      const pageId = 'bp-' + (tabsByWorkspace.size + 1)
      const list = tabsByWorkspace.get(selector) ?? []
      list.push({ browserPageId: pageId, url: cleanUrl, worktreeId: activeId })
      tabsByWorkspace.set(selector, list)
      return { browserPageId: pageId }
    }
    if (args[0] === 'tab' && args[1] === 'switch') {
      return { ok: true }
    }
    throw Error('unexpected cli call: ' + args.join(' '))
  }

  const svc = new Service(invoke)
  t.after(() => svc.stop())
  await svc.start(settings)

  // 1. Open in workspace A -> creates a tab scoped to workspace A
  assert.equal(await svc.open(), '已在右侧打开投屏')
  assert.ok(calls.some(a => a[0] === 'tab' && a[1] === 'create' && a.includes('id:repoA::D:/ws-a')))

  // 2. Switch to folder workspace B -> must NOT switch to A's tab, must create in B
  activeId = 'folder:ws-b'
  calls.length = 0
  assert.equal(await svc.open(), '已在右侧打开投屏')
  assert.ok(calls.some(a => a[0] === 'tab' && a[1] === 'list' && a.includes('folder:ws-b')))
  assert.ok(calls.some(a => a[0] === 'tab' && a[1] === 'create' && a.includes('folder:ws-b')))
  assert.ok(!calls.some(a => a[0] === 'tab' && a[1] === 'switch'))

  // 3. Switch back to workspace A -> reuses A's existing tab and grants it
  activeId = 'repoA::D:/ws-a'
  calls.length = 0
  assert.equal(await svc.open(), '已切换到投屏页面')
  assert.ok(calls.some(a => a[0] === 'tab' && a[1] === 'switch' && a.includes('id:repoA::D:/ws-a')))
  assert.ok(!calls.some(a => a[0] === 'tab' && a[1] === 'create'))
})
