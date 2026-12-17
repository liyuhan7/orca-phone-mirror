import { execFile, fork } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { promisify } from 'node:util'
import { once } from 'node:events'

const run = promisify(execFile)
const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
const win = process.platform === 'win32'
const installed = join(local, 'Programs','orca','resources','bin','orca.exe')
const cli = process.env.ORCA_CLI_COMMAND || (win && existsSync(installed) ? installed : process.platform === 'linux' ? 'orca-ide' : 'orca')
const nodePath = join(process.env.ProgramFiles || 'C:/Program Files','nodejs','node.exe')
const node = win && existsSync(nodePath) ? nodePath : 'node'

async function cliJson(args, label) {
  try {
    const { stdout } = await run(cli, [...args, '--json'], {
      windowsHide: true, timeout: 15000, maxBuffer: 4 * 1024 * 1024
    })
    const output = JSON.parse(stdout)
    if (!output.result) throw Error(output.error?.message)
    return output.result
  } catch (error) {
    // CLI arguments can contain a page credential. Never surface the raw command.
    let reason = error.code || '未知错误'
    try { reason = JSON.parse(error.stdout).error.code } catch {}
    throw Error('Orca 浏览器操作失败 (' + label + ' / ' + reason + ')')
  }
}

export function worktreeSelector(worktreeId) {
  if (!worktreeId) return null
  return worktreeId.startsWith('folder:') ? worktreeId : 'id:' + worktreeId
}

const sameWorktree = (a, b) =>
  Boolean(a && b) && a.replaceAll('\\', '/').toLowerCase() === b.replaceAll('\\', '/').toLowerCase()

async function activeWorktree(invoke = cliJson) {
  try {
    const { worktrees = [] } = await invoke(['worktree', 'ps'], 'worktree')
    const active = worktrees.find(item => item.isActive)
    if (!active?.worktreeId) return null
    return { id: active.worktreeId, selector: worktreeSelector(active.worktreeId) }
  } catch {
    return null
  }
}

export class Service {
  pending = new Map()
  serial = 0
  constructor(invoke = cliJson) {
    this.invoke = invoke
  }
  async start(settings, onExit) {
    const child = this.child = fork(new URL('../server/main.mjs', import.meta.url), [], {
      windowsHide: true, execPath: node, execArgv: [], stdio: ['ignore','ignore','ignore','ipc']
    })
    const dead = error => {
      for (const pending of this.pending.values()) pending.reject(error)
      for (const task of this.pending.values()) clearTimeout(task.timer)
      this.pending.clear()
      onExit?.()
    }
    child.once('error', dead)
    child.once('exit', () => dead(Error('投屏服务已退出')))
    child.on('message', ({ id, result, error }) => {
      const task = this.pending.get(id)
      if (error) task?.reject(Error(error))
      else task?.resolve(result)
    })
    this.origin = await this.call('start', settings)
    return this.origin
  }
  call(action, value) {
    const id = ++this.serial
    return new Promise((resolve, reject) => {
      if (!this.child?.connected) return reject(Error('服务未运行'))
      const timer = setTimeout(() => reject(Error('服务响应超时')), action === 'reconnect' ? 90000 : 10000)
      this.pending.set(id, { resolve, reject, timer })
      this.child.send({ id, action, value }, error => { if (error) reject(error) })
    }).finally(() => {
      clearTimeout(this.pending.get(id)?.timer)
      this.pending.delete(id)
    })
  }
  async open() {
    // Worker 的工作目录不属于用户项目；按当前焦点工作区查询并创建/切换标签页，
    // 避免 tab list 退回全部工作区导致误切到其他工作区的旧标签页。
    const target = await activeWorktree(this.invoke)
    const scope = target ? ['--worktree', target.selector] : []
    const { tabs } = await this.invoke(['tab', 'list', ...scope], 'list')
    for (const item of tabs) {
      if (!item.url?.startsWith(this.origin + '/?page=')) continue
      if (target && item.worktreeId && !sameWorktree(item.worktreeId, target.id)) continue
      const id = new URL(item.url).searchParams.get('page')
      if (!await this.call('grant', id)) continue
      await this.invoke(['tab', 'switch', '--page', item.browserPageId, ...scope, '--focus'], 'switch')
      return '已切换到投屏页面'
    }
    await this.invoke(['tab', 'create', '--url', await this.call('open'), ...scope, '--split', 'right', '--focus'], 'create')
    return '已在右侧打开投屏'
  }
  async stop() {
    if (!this.child?.connected) return
    const exited = once(this.child, 'exit')
    this.child.send({ action: 'stop' }, () => {})
    await exited
  }
}

let shutdown
export async function deactivate() { await shutdown?.() }

export default function activate(orca) {
  let service, timer, chain = Promise.resolve(), last = ''
  const settings = async () => (await orca.host.call('settings.get', {})).settings
  async function update(label = '', tone = 'neutral', tooltip = '在右侧分屏打开手机投屏') {
    const text = label ? '手机投屏 · ' + label : '手机投屏'
    if (last === text) return
    await orca.host.call('statusBar.update', { id: 'mirror', text, tone, tooltip })
    last = text
  }
  async function refresh() {
    const current = service
    if (!current) return update()
    const state = await current.call('status')
    if (current !== service) return
    if (state.state === 'running') return update(state.deviceName || '已连接', 'success')
    return update('待连接')
  }
  async function start() {
    if (service) return
    await update('启动中')
    const next = service = new Service()
    try {
      await next.start(await settings(), () => {
        if (service !== next) return
        service = null
        clearInterval(timer)
        update('服务已退出','warning').catch(() => {})
      })
      timer = setInterval(() => refresh().catch(() => {}), 3000)
      timer.unref?.()
    } catch (error) {
      service = null
      await next.stop().catch(() => {})
      throw error
    }
  }
  async function stop(resetStatus = true) {
    clearInterval(timer)
    const current = service
    service = null
    await current?.stop()
    if (resetStatus) await update().catch(() => {})
    return '投屏服务已停止'
  }
  async function execute(action) {
    if (action === 'stop') return stop()
    if (action === 'settings') return '在 Orca 设置 → 插件 → Orca Phone Mirror 中修改配置，重启投屏服务后生效。'
    if (action === 'diagnose') {
      if (!service) return '投屏服务未启动'
      const state = await service.call('status')
      return '服务运行中 · ' + (state.deviceName || '未连接设备') + ' · ' + service.origin
    }
    if (action === 'restart') await stop()
    if (action === 'open' || action === 'restart') {
      await start()
      const result = await service.open()
      await refresh()
      return result
    }
    if (!service) return '投屏服务未启动'
    await service.call(action)
    await refresh()
    return action === 'disconnect' ? '已断开设备' : '已重新连接'
  }
  function enqueue(action) {
    chain = chain.then(() => execute(action)).catch(async error => {
      await update('操作失败', 'warning', error.message).catch(() => {})
      return '投屏操作失败：' + error.message
    })
    return chain
  }
  for (const action of ['open','stop','disconnect','restart','reconnect','diagnose','settings']) {
    orca.commands.register(action, () => enqueue(action))
  }
  update().catch(() => {})
  shutdown = () => stop(false)
}
