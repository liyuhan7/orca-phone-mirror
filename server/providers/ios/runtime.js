import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const here = dirname(fileURLToPath(import.meta.url))
const pluginRoot = join(here, '..', '..', '..')
const runFile = promisify(execFile)

const packages = readFileSync(join(pluginRoot, 'bridge', 'requirements.txt'), 'utf8')
  .split(/\r?\n/).filter(line => line.includes('==')).map(line => line.split('=='))
const verifiedPython = new Set()

/** 面板据此显示首次下载进度，避免长时间停在「正在连接…」。 */
export const runtimeState = { preparing: false, message: '' }

export function runtimePlatform() {
  return `${process.platform}-${process.arch}`
}

/** 运行时的 python 可执行文件路径。 */
export function pythonPath(runtimeDir, platform = runtimePlatform()) {
  const rel = platform.startsWith('win32')
    ? ['python', 'python.exe']
    : ['python', 'bin', 'python3']
  return join(runtimeDir, ...rel)
}

function mirrorHome() {
  return process.env.ORCA_MIRROR_HOME ?? join(process.env.LOCALAPPDATA || homedir(), 'OrcaPhoneMirror')
}

/** 按优先级列出可用的运行时 python，不一定存在。 */
export function runtimeCandidates(platform = runtimePlatform()) {
  const list = []
  const configured = String(process.env.ORCA_MIRROR_IOS_PYTHON ?? '').trim()
  if (configured) {
    list.push({ source: 'env', python: isAbsolute(configured) ? configured : join(pluginRoot, configured) })
  }
  list.push({ source: 'bundled', python: pythonPath(join(pluginRoot, 'tools', 'ios-runtime', platform), platform) })
  const rel = platform.startsWith('win32') ? ['Scripts', 'python.exe'] : ['bin', 'python']
  list.push({ source: 'local-venv', python: join(pluginRoot, '.tmp', 'py', ...rel) })
  list.push({ source: 'user-venv', python: join(mirrorHome(), 'phone-mirror-ios-venv', ...rel) })
  return list
}

/** 确认这个 python 能导入投屏依赖。 */
export async function verifyPython(pythonBin) {
  if (!pythonBin || !existsSync(pythonBin)) return false
  if (verifiedPython.has(pythonBin)) return true
  try {
    const probe = 'import pymobiledevice3, av, sys, json; from importlib.metadata import version; sys.exit(int(any(version(k) != v for k,v in json.loads(sys.argv[1]))))'
    await runFile(pythonBin, ['-c', probe, JSON.stringify(packages)], { timeout: 20000, windowsHide: true })
    verifiedPython.add(pythonBin)
    return true
  } catch {
    return false
  }
}

export async function resolveIosPython() {
  for (const candidate of runtimeCandidates()) {
    if (await verifyPython(candidate.python)) return candidate.python
  }
  return ''
}
