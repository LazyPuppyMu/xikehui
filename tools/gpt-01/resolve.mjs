#!/usr/bin/env node
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { buildCatalog, duplicateIds, isRecord, resolveCourses, validId } from './catalog.mjs'
import { conflict, consensus } from './fields.mjs'

const usage = 'node tools/gpt-01/resolve.mjs --input sample.json --output report.json'

function resolveItem(raw, index, catalog, duplicates) {
  const evidence = [], conflicts = []
  const item = {}
  const id = validId(raw?.id) ? raw.id : null
  if (!isRecord(raw)) {
    conflicts.push(conflict('item', 'invalid_record', [], '记录应为对象'))
  } else {
    if (id == null) conflicts.push(conflict('id', 'invalid_id', ['id'], '需要有效的记录编号'))
    if (duplicates.has(id)) conflicts.push(conflict('id', 'duplicate_id', ['id'], '记录编号重复，已逐条保留'))
    for (const field of ['title', 'header', 'footer', 'code', 'level', 'classType']) {
      if (raw[field] == null) continue
      if (typeof raw[field] === 'string') item[field] = raw[field].trim()
      else conflicts.push(conflict(field, 'invalid_field', [field], '字段需要文本，已跳过该字段'))
    }
  }
  const candidates = resolveCourses(item, catalog, evidence, conflicts)
  const fields = {}
  for (const field of ['yearStart', 'term', 'examType', 'form', 'materialType']) {
    fields[field] = consensus(field, evidence, conflicts)
  }
  const status = conflicts.length ? 'review' : candidates.length ? 'candidate' : 'unknown'
  return { index, id, status, candidates, ...fields, evidence, conflicts }
}

function report(batch) {
  const catalog = buildCatalog(batch.courses)
  const duplicates = duplicateIds(batch.items)
  const items = batch.items.map((item, i) => resolveItem(item, i + 1, catalog, duplicates))
  const counts = { candidate: 0, review: 0, unknown: 0 }
  for (const item of items) counts[item.status]++
  return { format: 'GPT-01/1', counts, catalogIssues: catalog.issues, items }
}

function localPath(path) {
  return path && !/^(?:[/\\]{2}|[a-z]+:\/\/)/iu.test(path)
}

// Every write must create a new file. Reuse only byte-identical reports.
function save(output, inputStat, data) {
  const ext = extname(output)
  const stem = output.slice(0, output.length - ext.length)
  for (let version = 1; ; version++) {
    const file = version === 1 ? output : stem + '.' + version + ext
    const info = lstatSync(file, { throwIfNoEntry: false, bigint: true })
    if (info) {
      if (!info.isFile() || (info.dev === inputStat.dev && info.ino === inputStat.ino)) {
        throw new Error('unsafe_output')
      }
      if (!readFileSync(file).equals(data)) continue
      return { report: basename(file), reused: true, version }
    }
    writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
    return { report: basename(file), reused: false, version }
  }
}

function main() {
  const { values } = parseArgs({ options: {
    input: { type: 'string', multiple: true },
    output: { type: 'string', multiple: true },
    help: { type: 'boolean', short: 'h' },
  } })
  if (values.help) {
    console.log(usage + '\n仅处理本地 UTF-8 JSON。相同报告复用，变化的报告按编号另存。')
    return
  }
  if (values.input?.length !== 1 || values.output?.length !== 1) throw new Error('arguments')
  const [input] = values.input, [output] = values.output
  if (!localPath(input) || !localPath(output) || resolve(input) === resolve(output)) {
    throw new Error('paths')
  }
  const info = lstatSync(input, { bigint: true })
  if (!info.isFile()) throw new Error('input')
  const batch = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(input)))
  if (!Array.isArray(batch?.courses) || !Array.isArray(batch?.items)) throw new Error('batch')
  const result = report(batch)
  const bytes = Buffer.from(JSON.stringify(result, null, 2) + '\n')
  const location = save(output, info, bytes)
  console.log(JSON.stringify({ ...location, counts: result.counts, catalogIssues: result.catalogIssues.length }))
}

try {
  main()
} catch (error) {
  // Parser and OS error messages may contain private input fragments or paths.
  const invalid = error instanceof SyntaxError || error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA'
  const message = invalid ? '需要有效的 UTF-8 JSON。'
    : error.message === 'batch' ? '顶层需要 courses 和 items 两个数组。'
    : error.message === 'arguments' || error.code?.startsWith('ERR_PARSE_ARGS') ? usage
    : '请核对本地输入文件和独立输出位置。父目录须已存在，输入和输出不能指向同一文件。'
  console.error(message)
  process.exitCode = 2
}
