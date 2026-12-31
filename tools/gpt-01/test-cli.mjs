// Black-box helpers. The tests do not import the resolver or share its rules.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('./resolve.mjs', import.meta.url))

export function inWorkspace(run) {
  const cwd = mkdtempSync(join(tmpdir(), 'gpt-01-'))
  const path = name => join(cwd, name)
  const read = name => readFileSync(path(name))
  const write = (name, data) => writeFileSync(path(name), data)
  const call = (args = ['--input', 'sample.json', '--output', 'report.json']) =>
    spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8', timeout: 15_000 })
  try {
    return run({ cwd, path, read, write, call })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

export function batch(courses, items) {
  return inWorkspace(({ write, call, read }) => {
    const input = JSON.stringify({ courses, items })
    write('sample.json', input)
    const result = call()
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stderr, '')
    assert.equal(read('sample.json').toString(), input)
    const report = JSON.parse(read('report.json'))
    assert.deepEqual(JSON.parse(result.stdout).counts, report.counts)
    assert.equal(report.items.length, items.length)
    return report
  })
}
