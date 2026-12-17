import React from 'react'
import { createRoot } from 'react-dom/client'
import { PhonePanel, mountStyles } from './client.js'
import { request } from './request.js'

const root = createRoot(document.getElementById('root'))
const h = React.createElement
mountStyles()
let controller, revision, timer, generation = 0

function pause(text, canClaim) {
  controller?.abort()
  controller = null
  root.render(h('section', { className: 'paused' },
    h('strong', null, '手机投屏'), h('p', null, text),
    canClaim && h('button', { onClick: () => sync(true) }, '在此接管')))
}

async function sync(claim = false) {
  const current = ++generation
  clearTimeout(timer)
  try {
    const response = await request(claim ? '/claim' : '/lease', {
      method: 'POST', signal: AbortSignal.timeout(3500)
    })
    const state = await response.json()
    if (current !== generation) return
    if (!response.ok) return pause(state.error, false)
    document.documentElement.dataset.theme = state.theme
    if (!state.active) return pause('另一页面正在使用投屏', true)
    if (!controller || revision !== state.revision) {
      controller?.abort()
      controller = new AbortController()
      revision = state.revision
    }
    root.render(h(PhonePanel, { key: revision,
      tab: { id: 'phone-mirror', visible: !document.hidden, signal: controller.signal } }))
  } catch {
    if (current === generation) pause('服务已断开，请从 Orca 状态栏重新打开。', false)
  } finally {
    if (current === generation) timer = setTimeout(sync, document.hidden ? 5000 : 700)
  }
}
document.addEventListener('visibilitychange', () => sync())
window.addEventListener('pagehide', () => {
  ++generation
  clearTimeout(timer)
  controller?.abort()
  controller = null
  root.render(null)
})
window.addEventListener('pageshow', () => sync())
sync()
