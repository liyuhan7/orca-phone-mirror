import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import {
  runtimeCandidates,
  runtimePlatform
} from '../server/providers/ios/runtime.js'

const platform = runtimePlatform()

test('runtime candidates prefer the configured python, then the bundled copy', () => {
  const previous = process.env.ORCA_MIRROR_IOS_PYTHON
  try {
    delete process.env.ORCA_MIRROR_IOS_PYTHON
    const plain = runtimeCandidates()
    assert.equal(plain[0].source, 'bundled')
    assert.ok(plain[0].python.includes(join('tools', 'ios-runtime', platform)))
    assert.deepEqual(plain.slice(-2).map((entry) => entry.source), ['local-venv', 'user-venv'])
    const pythonParts = platform.startsWith('win32') ? ['Scripts', 'python.exe'] : ['bin', 'python']
    assert.ok(plain.at(-2).python.endsWith(join('.tmp', 'py', ...pythonParts)))
    assert.ok(plain.at(-1).python.endsWith(join('phone-mirror-ios-venv', ...pythonParts)))

    const configuredPath = resolve('/custom/python.exe')
    process.env.ORCA_MIRROR_IOS_PYTHON = configuredPath
    const configured = runtimeCandidates()
    assert.equal(configured[0].source, 'env')
    assert.equal(configured[0].python, configuredPath)
  } finally {
    if (previous === undefined) delete process.env.ORCA_MIRROR_IOS_PYTHON
    else process.env.ORCA_MIRROR_IOS_PYTHON = previous
  }
})

test('user runtime stays inside the configured data home', () => {
  const previous = process.env.ORCA_MIRROR_HOME
  try {
    process.env.ORCA_MIRROR_HOME = resolve('isolated-home')
    assert.equal(runtimeCandidates('win32-x64').at(-1).python,
      resolve('isolated-home','phone-mirror-ios-venv','Scripts','python.exe'))
  } finally {
    if (previous === undefined) delete process.env.ORCA_MIRROR_HOME
    else process.env.ORCA_MIRROR_HOME = previous
  }
})

test('Linux uses the venv bin directory', () => {
  assert.ok(runtimeCandidates('linux-x64').at(-1).python.endsWith(join('bin','python')))
})
